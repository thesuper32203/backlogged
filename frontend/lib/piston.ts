import "server-only";
import type { TestCase, TestResult } from "@/lib/challenges";

// Lightweight grader: runs the user's single file plus a generated test harness on the
// Piston code-execution API (https://github.com/engineer-man/piston). No Docker.
// The harness invokes `entryFunction` with each case's args and prints a JSON results
// array on a sentinel line we parse out of stdout.

const PISTON = (process.env.PISTON_URL ?? "https://emkc.org/api/v2/piston").replace(/\/$/, "");
const RESULTS_MARKER = "__BL_RESULTS__";
const STDOUT_MARKER = "__BL_STDOUT__";

// Wall-clock ceiling on each Piston HTTP call. Piston's own run_timeout caps
// execution, but a hung/slow instance (DNS, network, /runtimes) could still tie
// up the route — AbortController kills the fetch itself.
const PISTON_FETCH_TIMEOUT_MS = 10_000;

async function pistonFetch(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PISTON_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

type PistonLang = "python" | "javascript" | "typescript";

const LANG_MAP: Record<string, PistonLang> = {
  python: "python",
  py: "python",
  javascript: "javascript",
  js: "javascript",
  node: "javascript",
  typescript: "typescript",
  ts: "typescript",
};

const FILE_EXT: Record<PistonLang, string> = {
  python: "main.py",
  javascript: "main.js",
  typescript: "main.ts",
};

interface PistonRuntime {
  language: string;
  version: string;
  aliases: string[];
}

// Piston requires an explicit version; resolve+cache the latest the instance offers.
let runtimeCache: PistonRuntime[] | null = null;

async function resolveRuntime(lang: PistonLang): Promise<{ language: string; version: string }> {
  if (!runtimeCache) {
    const res = await pistonFetch(`${PISTON}/runtimes`, { cache: "no-store" });
    if (!res.ok) throw new Error(`piston /runtimes ${res.status}`);
    runtimeCache = (await res.json()) as PistonRuntime[];
  }
  const match = runtimeCache.find(
    (r) => r.language === lang || r.aliases?.includes(lang)
  );
  if (!match) throw new Error(`piston has no runtime for ${lang}`);
  return { language: match.language, version: match.version };
}

function buildHarness(lang: PistonLang, userCode: string, entry: string, cases: TestCase[]): string {
  const b64 = Buffer.from(JSON.stringify(cases)).toString("base64");

  if (lang === "python") {
    return `import sys as __sys, io as __io, json as __json, base64 as __b64
__bl_real_stdout = __sys.stdout
__sys.stdout = __io.StringIO()
${userCode}
def __bl_equal(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) < 1e-9
    return a == b
__bl_cases = __json.loads(__b64.b64decode("${b64}").decode())
__bl_fn = globals().get(${JSON.stringify(entry)})
__bl_results = []
for __c in __bl_cases:
    try:
        if not callable(__bl_fn):
            raise NameError(${JSON.stringify(entry)} + " is not defined")
        __got = __bl_fn(*__c["args"])
        __bl_results.append({"name": __c["name"], "passed": bool(__bl_equal(__got, __c["expected"])), "got": repr(__got), "expected": repr(__c["expected"]), "args": [repr(a) for a in __c["args"]]})
    except Exception as __e:
        __bl_results.append({"name": __c["name"], "passed": False, "error": str(__e), "expected": repr(__c["expected"]), "args": [repr(a) for a in __c["args"]]})
__bl_captured = __sys.stdout.getvalue()
__sys.stdout = __bl_real_stdout
print("${STDOUT_MARKER}" + __json.dumps(__bl_captured))
print("${RESULTS_MARKER}" + __json.dumps(__bl_results))
`;
  }

  // javascript / typescript (both run under Node on Piston; Buffer is available)
  return `const __bl_real_log = console.log;
const __bl_stdout_lines = [];
console.log = (...args) => __bl_stdout_lines.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
${userCode}
console.log = __bl_real_log;
const __bl_cases = JSON.parse(Buffer.from("${b64}", "base64").toString("utf8"));
function __bl_equal(a, b) {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 1e-9;
  return JSON.stringify(a) === JSON.stringify(b);
}
let __bl_fn;
try { __bl_fn = eval(${JSON.stringify(entry)}); } catch (_e) { __bl_fn = undefined; }
const __bl_results = __bl_cases.map((c) => {
  try {
    if (typeof __bl_fn !== "function") throw new Error(${JSON.stringify(entry)} + " is not defined");
    const got = __bl_fn(...c.args);
    return { name: c.name, passed: __bl_equal(got, c.expected), got: JSON.stringify(got) ?? String(got), expected: JSON.stringify(c.expected), args: c.args.map(a => JSON.stringify(a)) };
  } catch (e) {
    return { name: c.name, passed: false, error: String((e && e.message) || e), expected: JSON.stringify(c.expected), args: c.args.map(a => JSON.stringify(a)) };
  }
});
console.log("${STDOUT_MARKER}" + JSON.stringify(__bl_stdout_lines.join('\\n')));
console.log("${RESULTS_MARKER}" + JSON.stringify(__bl_results));
`;
}

export interface RunOutcome {
  results: TestResult[];
  allPassed: boolean;
  raw: string;
  stdout?: string;
  stderr?: string;
  error?: string;
}

export async function runChallenge(opts: {
  language: string;
  userCode: string;
  entryFunction: string;
  testCases: TestCase[];
}): Promise<RunOutcome> {
  const lang = LANG_MAP[opts.language.toLowerCase()];
  if (!lang) {
    return { results: [], allPassed: false, raw: "", error: `unsupported language: ${opts.language}` };
  }
  if (opts.testCases.length === 0) {
    return { results: [], allPassed: false, raw: "", error: "challenge has no test cases" };
  }

  let runtime: { language: string; version: string };
  try {
    runtime = await resolveRuntime(lang);
  } catch (e) {
    return { results: [], allPassed: false, raw: "", error: e instanceof Error ? e.message : "piston unreachable" };
  }

  const harness = buildHarness(lang, opts.userCode, opts.entryFunction, opts.testCases);

  let res: Response;
  try {
    res = await pistonFetch(`${PISTON}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: runtime.language,
        version: runtime.version,
        files: [{ name: FILE_EXT[lang], content: harness }],
        compile_timeout: 3000,
        run_timeout: 3000,
      }),
      cache: "no-store",
    });
  } catch (e) {
    return { results: [], allPassed: false, raw: "", error: e instanceof Error ? e.message : "piston unreachable" };
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { results: [], allPassed: false, raw: text, error: `piston /execute ${res.status}` };
  }

  const body = (await res.json()) as {
    run?: { stdout?: string; stderr?: string; code?: number };
    compile?: { stderr?: string; code?: number };
    message?: string;
  };

  const stdout = body.run?.stdout ?? "";
  const stderr = [body.compile?.stderr, body.run?.stderr].filter(Boolean).join("\n").trim();


  const lines = stdout.split("\n");
  const resultsLine = lines.find((l) => l.startsWith(RESULTS_MARKER));
  const stdoutLine = lines.find((l) => l.startsWith(STDOUT_MARKER));

  let capturedStdout: string | undefined;
  if (stdoutLine) {
    try { capturedStdout = JSON.parse(stdoutLine.slice(STDOUT_MARKER.length)) as string; } catch { /* ignore */ }
  }

  if (!resultsLine) {
    // Harness never printed results — almost always a syntax/compile error in the user code.
    const raw = stderr || stdout || body.message || "no output";
    return {
      results: [],
      allPassed: false,
      raw,
      stdout: capturedStdout,
      stderr: raw,
      error: stderr ? "code did not run" : "no test output",
    };
  }

  let results: TestResult[];
  try {
    results = JSON.parse(resultsLine.slice(RESULTS_MARKER.length)) as TestResult[];
  } catch {
    return { results: [], allPassed: false, raw: stdout, stdout: capturedStdout, stderr, error: "could not parse test output" };
  }

  return {
    results,
    allPassed: results.length > 0 && results.every((r) => r.passed),
    raw: stderr,
    stdout: capturedStdout,
    stderr: stderr || undefined,
  };
}
