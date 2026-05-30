"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  File,
  Folder,
  FolderOpen,
  X,
  Check,
  Loader2,
} from "lucide-react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { EditorView } from "@codemirror/view";
import AppHeader from "@/components/dashboard/AppHeader";
import { fetchBrokenFile, runTests, submitSolution, type GradeResponse } from "@/lib/grader";
import type { Difficulty } from "@/lib/challenges";

const difficultyDots: Record<Difficulty, string> = {
  easy: "●○○",
  medium: "●●○",
  hard: "●●●",
};

function getLanguage(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return javascript({ jsx: true });
    case "ts":
    case "tsx":
      return javascript({ jsx: true, typescript: true });
    case "py":
      return python();
    case "css":
      return css();
    case "html":
      return html();
    case "json":
      return json();
    default:
      return null;
  }
}

interface FileEntry {
  path: string;
  editable: boolean;
}

interface Props {
  challengeId: string;
  title: string;
  description: string;
  proofTests: string[];
  difficulty: Difficulty;
  language?: string;
  repoFullName?: string;
  files: FileEntry[];
  username: string;
}

// --- File tree ---

type TreeFile = { kind: "file"; name: string; path: string };
type TreeFolder = { kind: "folder"; name: string; children: TreeNode[] };
type TreeNode = TreeFile | TreeFolder;

function buildFileTree(files: FileEntry[]): TreeNode[] {
  const root: Record<string, any> = {};
  for (const { path } of files) {
    const clean = path.replace(/^\//, "");
    const parts = clean.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!node[parts[i]]) node[parts[i]] = { __folder: true, children: {} };
      node = node[parts[i]].children;
    }
    node[parts[parts.length - 1]] = { __file: true, path: clean };
  }

  function toTree(node: Record<string, any>): TreeNode[] {
    return Object.entries(node)
      .map(([name, value]) => {
        if (value.__file) return { kind: "file" as const, name, path: value.path };
        return { kind: "folder" as const, name, children: toTree(value.children) };
      })
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }

  return toTree(root);
}

function FileTreeNode({
  node,
  depth,
  activeFilePath,
  onOpen,
}: {
  node: TreeNode;
  depth: number;
  activeFilePath: string | null;
  onOpen: (path: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const indent = 8 + depth * 12;

  if (node.kind === "file") {
    const isActive = node.path.replace(/^\//, "") === activeFilePath?.replace(/^\//, "");
    return (
      <button
        onClick={() => onOpen(node.path)}
        className={`flex w-full items-center gap-1.5 py-[3px] font-mono text-[11px] transition-colors ${
          isActive ? "bg-white/[0.08] text-white" : "text-[#abb2bf] hover:bg-white/[0.04]"
        }`}
        style={{ paddingLeft: `${indent}px`, paddingRight: "8px" }}
      >
        <File size={12} className="shrink-0 text-[#7d8a9a]" />
        <span className="truncate">{node.name}</span>
      </button>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1 py-[3px] font-mono text-[11px] text-[#abb2bf] transition-colors hover:bg-white/[0.04]"
        style={{ paddingLeft: `${indent - 4}px`, paddingRight: "8px" }}
      >
        {open ? (
          <ChevronDown size={12} className="shrink-0 text-[#6b7280]" />
        ) : (
          <ChevronRight size={12} className="shrink-0 text-[#6b7280]" />
        )}
        {open ? (
          <FolderOpen size={12} className="shrink-0 text-[#dcb67a]" />
        ) : (
          <Folder size={12} className="shrink-0 text-[#dcb67a]" />
        )}
        <span>{node.name}</span>
      </button>
      {open &&
        node.children.map((child, i) => (
          <FileTreeNode
            key={child.kind === "file" ? child.path : child.name + i}
            node={child}
            depth={depth + 1}
            activeFilePath={activeFilePath}
            onOpen={onOpen}
          />
        ))}
    </div>
  );
}

// --- Main component ---

export default function CodingSpace({
  challengeId,
  title,
  description,
  proofTests,
  difficulty,
  language,
  repoFullName,
  files,
  username,
}: Props) {
  const [panelOpen, setPanelOpen] = useState(true);
  const [fileContents, setFileContents] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [openTabs, setOpenTabs] = useState<string[]>(() => files.map((f) => f.path));
  const [activeFilePath, setActiveFilePath] = useState<string | null>(() => files[0]?.path ?? null);

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GradeResponse | null>(null);
  const [referenceDiff, setReferenceDiff] = useState<string | null>(null);

  // Seed the editor with each visible file's broken-snapshot contents from the grader.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    Promise.all(
      files.map(async (f) => [f.path, await fetchBrokenFile(challengeId, f.path)] as const)
    )
      .then((pairs) => {
        if (cancelled) return;
        setFileContents(Object.fromEntries(pairs));
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setLoadError(e?.message ?? "Could not load files from the grader.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [challengeId, files]);

  const fileByPath = useMemo(() => {
    const map: Record<string, FileEntry> = {};
    files.forEach((f) => (map[f.path] = f));
    return map;
  }, [files]);

  const isEditable = useCallback((path: string) => fileByPath[path]?.editable ?? false, [fileByPath]);

  const handleOpenFile = useCallback((path: string) => {
    setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setActiveFilePath(path);
  }, []);

  const handleCloseTab = useCallback(
    (path: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setOpenTabs((prev) => {
        const remaining = prev.filter((p) => p !== path);
        setActiveFilePath((cur) => {
          if (cur !== path) return cur;
          const idx = prev.indexOf(path);
          return remaining[Math.min(idx, remaining.length - 1)] ?? null;
        });
        return remaining;
      });
    },
    []
  );

  const handleChange = useCallback(
    (value: string) => {
      if (!activeFilePath || !isEditable(activeFilePath)) return;
      setFileContents((prev) => ({ ...prev, [activeFilePath]: value }));
    },
    [activeFilePath, isEditable]
  );

  const extensions = useMemo(() => {
    const lang = activeFilePath ? getLanguage(activeFilePath) : null;
    const base = [EditorView.lineWrapping];
    return lang ? [...base, lang] : base;
  }, [activeFilePath]);

  const fileTree = useMemo(() => buildFileTree(files), [files]);

  const collectFiles = useCallback(
    () => Object.fromEntries(files.map((f) => [f.path, fileContents[f.path] ?? ""])),
    [files, fileContents]
  );

  const onRun = useCallback(async () => {
    setRunning(true);
    setReferenceDiff(null);
    try {
      setResult(await runTests(challengeId, collectFiles()));
    } finally {
      setRunning(false);
    }
  }, [challengeId, collectFiles]);

  const onSubmit = useCallback(async () => {
    setSubmitting(true);
    try {
      const r = await submitSolution(challengeId, collectFiles());
      setResult(r);
      setReferenceDiff(r.referenceDiff ?? null);
    } finally {
      setSubmitting(false);
    }
  }, [challengeId, collectFiles]);

  const proofStatus = useMemo(() => {
    const map = new Map<string, boolean>();
    result?.proofTests.forEach((p) => map.set(p.title, p.passed));
    return map;
  }, [result]);

  const busy = running || submitting;

  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden">
      <AppHeader mode="auth" username={username} />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Objective panel */}
        <aside
          className={`shrink-0 border-r border-border flex flex-col overflow-hidden transition-all duration-200 ${
            panelOpen ? "w-[320px]" : "w-[40px]"
          }`}
        >
          {panelOpen ? (
            <>
              <div className="border-b border-border px-4 py-2.5 flex items-center justify-between">
                <Link
                  href={`/app/challenges/${challengeId}`}
                  className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← back to challenge
                </Link>
                <button
                  onClick={() => setPanelOpen(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title="Hide problem"
                >
                  <ChevronLeft size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">
                <div>
                  <div className="mb-1.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    <span title={difficulty}>{difficultyDots[difficulty]}</span>
                    <span>{difficulty}</span>
                    {language && (
                      <>
                        <span>·</span>
                        <span>{language}</span>
                      </>
                    )}
                  </div>
                  {repoFullName && (
                    <div className="mb-2 font-mono text-[11px] text-muted-foreground/60">{repoFullName}</div>
                  )}
                  <h1 className="font-sans text-sm font-semibold text-foreground leading-snug">{title}</h1>
                </div>

                <section>
                  <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    The bug
                  </h2>
                  <p className="font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {description}
                  </p>
                </section>

                <section>
                  <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Tests to pass
                  </h2>
                  <ul className="flex flex-col gap-1.5">
                    {proofTests.map((t) => {
                      const status = proofStatus.get(t);
                      return (
                        <li key={t} className="flex items-start gap-2 font-mono text-[11px] leading-relaxed">
                          <span className="mt-0.5 shrink-0">
                            {status === true ? (
                              <Check size={12} className="text-emerald-500" />
                            ) : status === false ? (
                              <X size={12} className="text-red-500" />
                            ) : (
                              <span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/30" />
                            )}
                          </span>
                          <span className={status === true ? "text-emerald-400" : "text-foreground/80"}>{t}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                {result && (
                  <section>
                    <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Result
                    </h2>
                    <div
                      className={`rounded border px-3 py-2 font-mono text-xs ${
                        result.outcome === "passed"
                          ? "border-emerald-500/40 text-emerald-400"
                          : result.outcome === "failed"
                            ? "border-amber-500/40 text-amber-400"
                            : "border-red-500/40 text-red-400"
                      }`}
                    >
                      {result.outcome === "passed" && "All tests pass ✓"}
                      {result.outcome === "failed" && "Not there yet — some tests still fail."}
                      {result.outcome === "error" && `Grader error: ${result.error ?? "see logs"}`}
                      {result.newFailures.length > 0 && (
                        <div className="mt-1 text-muted-foreground">
                          You broke: {result.newFailures.join(", ")}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {referenceDiff && (
                  <section>
                    <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Reference fix
                    </h2>
                    <pre className="rounded border border-border bg-card p-3 font-mono text-[10px] text-foreground/90 leading-relaxed overflow-x-auto max-h-64">
                      {referenceDiff}
                    </pre>
                  </section>
                )}
              </div>

              <div className="border-t border-border p-4 flex gap-2">
                <button
                  onClick={onRun}
                  disabled={busy || loading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 border border-border px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-card disabled:opacity-50 transition-colors"
                >
                  {running && <Loader2 size={12} className="animate-spin" />}
                  Run tests
                </button>
                <button
                  onClick={onSubmit}
                  disabled={busy || loading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  Submit
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => setPanelOpen(true)}
              className="flex h-full w-full flex-col items-center pt-3 gap-2 text-muted-foreground hover:text-foreground transition-colors"
              title="Show problem"
            >
              <ChevronRight size={14} />
            </button>
          )}
        </aside>

        {/* File explorer */}
        <div className="w-[180px] shrink-0 border-r border-border bg-[#1e2227] flex flex-col overflow-hidden">
          <div className="border-b border-white/[0.06] px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#4b5563]">
            Explorer
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {fileTree.map((node, i) => (
              <FileTreeNode
                key={node.kind === "file" ? node.path : node.name + i}
                node={node}
                depth={0}
                activeFilePath={activeFilePath}
                onOpen={handleOpenFile}
              />
            ))}
          </div>
        </div>

        {/* Right: Editor */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {/* File tabs */}
          <div className="flex items-stretch border-b border-border overflow-x-auto shrink-0 bg-background">
            {openTabs.map((path) => {
              const fileName = path.split("/").pop() ?? path;
              const isActive = path === activeFilePath;
              return (
                <div
                  key={path}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveFilePath(path)}
                  className={`group flex cursor-pointer items-center gap-1.5 border-r border-border px-3 py-2.5 font-mono text-xs shrink-0 transition-colors ${
                    isActive
                      ? "bg-[#282c34] text-white border-b-2 border-b-orange"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                  }`}
                >
                  {fileName}
                  <button
                    onClick={(e) => handleCloseTab(path, e)}
                    className="ml-0.5 rounded p-0.5 opacity-0 transition-all hover:bg-white/10 group-hover:opacity-100"
                    title="Close"
                  >
                    <X size={10} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Breadcrumb */}
          <div className="border-b border-border px-4 py-1 font-mono text-[10px] text-muted-foreground/60 shrink-0 bg-[#282c34]">
            {activeFilePath ?? ""}
          </div>

          {/* Editor */}
          <div className="flex-1 overflow-hidden">
            {loading ? (
              <div className="flex h-full items-center justify-center gap-2 font-mono text-xs text-muted-foreground">
                <Loader2 size={14} className="animate-spin" /> Loading files…
              </div>
            ) : loadError ? (
              <div className="flex h-full items-center justify-center px-6 text-center font-mono text-xs text-red-400">
                {loadError}
                <br />
                Is the grader running (NEXT_PUBLIC_GRADER_URL)?
              </div>
            ) : activeFilePath ? (
              <CodeMirror
                key={activeFilePath}
                value={fileContents[activeFilePath] ?? ""}
                theme={oneDark}
                extensions={extensions}
                readOnly={!isEditable(activeFilePath)}
                onChange={handleChange}
                style={{ height: "100%", fontSize: "13px" }}
                height="100%"
                basicSetup={{
                  lineNumbers: true,
                  foldGutter: true,
                  highlightActiveLine: true,
                  highlightActiveLineGutter: true,
                  autocompletion: false,
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
                Select a file from the explorer.
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
