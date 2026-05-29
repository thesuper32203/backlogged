"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { Lock, ChevronLeft, ChevronRight } from "lucide-react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { EditorView } from "@codemirror/view";
import {
  SandpackProvider,
  SandpackPreview,
} from "@codesandbox/sandpack-react";
import AppHeader from "@/components/dashboard/AppHeader";
import type { Difficulty } from "@/lib/mock-tickets";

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
  content: string;
}

interface SupportingFile {
  path: string;
  content: string;
}

interface Props {
  slug: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  difficulty: Difficulty;
  type: string;
  surface: string;
  files: FileEntry[];
  supportingFiles: SupportingFile[];
  template: string;
  username: string;
}

type ViewMode = "code" | "preview";

const SANDPACK_TEMPLATES = new Set([
  "vanilla",
  "vanilla-ts",
  "react",
  "react-ts",
  "vue",
  "vue-ts",
  "angular",
  "svelte",
  "solid",
  "static",
  "nextjs",
  "node",
  "astro",
]);

export default function CodingSpace({
  slug,
  title,
  description,
  acceptanceCriteria,
  difficulty,
  type,
  surface,
  files,
  supportingFiles,
  template,
  username,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("code");
  const [panelOpen, setPanelOpen] = useState(true);
  const fileContentsRef = useRef<string[]>(files.map((f) => f.content));

  const buildSandpackFiles = useCallback(
    (editorContents: string[]) => {
      const entries: Record<string, string> = {};
      for (const s of supportingFiles) {
        entries[normalizeSandpackPath(s.path)] = s.content;
      }
      files.forEach((f, i) => {
        entries[normalizeSandpackPath(f.path)] = editorContents[i] ?? f.content;
      });
      return entries;
    },
    [files, supportingFiles],
  );

  const [sandpackFiles, setSandpackFiles] = useState<Record<string, string>>(
    () => buildSandpackFiles(files.map((f) => f.content)),
  );
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fileContentsRef.current = files.map((f) => f.content);
    setSandpackFiles(buildSandpackFiles(files.map((f) => f.content)));
  }, [files, buildSandpackFiles]);

  const activeFile = files[activeIndex] ?? null;

  const handleTabChange = useCallback((i: number) => {
    setActiveIndex(i);
  }, []);

  const handleChange = useCallback(
    (value: string) => {
      fileContentsRef.current[activeIndex] = value;
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        setSandpackFiles(buildSandpackFiles(fileContentsRef.current));
      }, 300);
    },
    [activeIndex, buildSandpackFiles],
  );

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const extensions = useMemo(() => {
    const lang = activeFile ? getLanguage(activeFile.path) : null;
    const base = [EditorView.lineWrapping];
    return lang ? [...base, lang] : base;
  }, [activeFile]);

  const sandpackTemplate = SANDPACK_TEMPLATES.has(template)
    ? (template as Parameters<typeof SandpackProvider>[0]["template"])
    : "vanilla";

  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden">
      <AppHeader mode="auth" username={username} />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Objective panel */}
        <aside className={`shrink-0 border-r border-border flex flex-col overflow-hidden transition-all duration-200 ${panelOpen ? "w-[300px]" : "w-[40px]"}`}>
          {panelOpen ? (
            <>
              <div className="border-b border-border px-4 py-2.5 flex items-center justify-between">
                <Link
                  href={`/app/tickets/${slug}`}
                  className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← back to ticket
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
                    <span className="font-medium text-foreground">{slug}</span>
                    <span title={difficulty}>{difficultyDots[difficulty]}</span>
                  </div>
                  <div className="mb-3 flex flex-wrap gap-x-2 font-mono text-xs text-muted-foreground">
                    <span>{type}</span>
                    <span>·</span>
                    <span>{surface}</span>
                  </div>
                  <h1 className="font-sans text-sm font-semibold text-foreground leading-snug">
                    {title}
                  </h1>
                </div>

                <section>
                  <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Objective
                  </h2>
                  <p className="font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {description}
                  </p>
                </section>

                <section>
                  <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Acceptance Criteria
                  </h2>
                  <p className="font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {acceptanceCriteria}
                  </p>
                </section>
              </div>

              <div className="border-t border-border p-4">
                <button className="w-full bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity">
                  Submit →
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

        {/* Right: Editor / Preview panel */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {/* Mode toggle */}
          <div className="flex items-stretch border-b border-border shrink-0 bg-background">
            <button
              onClick={() => setViewMode("code")}
              className={`px-4 py-2.5 font-mono text-xs transition-colors border-r border-border ${
                viewMode === "code"
                  ? "bg-[#282c34] text-white border-b-2 border-b-orange"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Code
            </button>
            <button
              onClick={() => setViewMode("preview")}
              className={`px-4 py-2.5 font-mono text-xs transition-colors border-r border-border ${
                viewMode === "preview"
                  ? "bg-[#282c34] text-white border-b-2 border-b-orange"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Preview
            </button>
            <div className="ml-auto flex items-center pr-4 font-mono text-[10px] text-muted-foreground/60">
              {sandpackTemplate}
            </div>
          </div>

          {viewMode === "code" ? (
            <>
              {/* File tabs */}
              <div className="flex items-stretch border-b border-border overflow-x-auto shrink-0 bg-background">
                {files.map((file, i) => {
                  const fileName = file.path.split("/").pop() ?? file.path;
                  const isActive = i === activeIndex;
                  return (
                    <button
                      key={file.path}
                      onClick={() => handleTabChange(i)}
                      className={`flex items-center gap-1.5 border-r border-border px-4 py-2.5 font-mono text-xs shrink-0 transition-colors ${
                        isActive
                          ? "bg-[#282c34] text-white border-b-2 border-b-orange"
                          : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                      }`}
                    >
                      {fileName}
                      {!file.editable && (
                        <Lock size={10} className="text-muted-foreground/50" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Full file path breadcrumb */}
              <div className="border-b border-border px-4 py-1 font-mono text-[10px] text-muted-foreground/60 shrink-0 bg-[#282c34]">
                {activeFile?.path}
              </div>

              {/* CodeMirror editor */}
              <div className="flex-1 overflow-hidden">
                {activeFile ? (
                  <CodeMirror
                    key={activeFile.path}
                    value={fileContentsRef.current[activeIndex] ?? ""}
                    theme={oneDark}
                    extensions={extensions}
                    readOnly={!activeFile.editable}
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
                    No files attached to this ticket.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="sandpack-fill flex-1 overflow-hidden">
              <SandpackProvider
                key={sandpackTemplate}
                template={sandpackTemplate}
                files={sandpackFiles}
                theme="dark"
                options={{ recompileMode: "delayed", recompileDelay: 300 }}
              >
                <SandpackPreview
                  showOpenInCodeSandbox={false}
                  showRefreshButton
                  style={{ height: "100%", width: "100%" }}
                />
              </SandpackProvider>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function normalizeSandpackPath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}
