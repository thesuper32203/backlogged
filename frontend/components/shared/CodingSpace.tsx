"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Lock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  File,
  Folder,
  FolderOpen,
  X,
} from "lucide-react";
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

// --- File tree ---

type TreeFile = { kind: "file"; name: string; path: string; editable: boolean };
type TreeFolder = { kind: "folder"; name: string; children: TreeNode[] };
type TreeNode = TreeFile | TreeFolder;

function buildFileTree(
  files: FileEntry[],
  supportingFiles: SupportingFile[],
): TreeNode[] {
  const allEntries = [
    ...supportingFiles.map((f) => ({
      path: f.path.replace(/^\//, ""),
      editable: false,
    })),
    ...files.map((f) => ({ path: f.path.replace(/^\//, ""), editable: f.editable })),
  ];

  const root: Record<string, any> = {};

  for (const { path, editable } of allEntries) {
    const parts = path.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!node[parts[i]]) node[parts[i]] = { __folder: true, children: {} };
      node = node[parts[i]].children;
    }
    node[parts[parts.length - 1]] = { __file: true, path, editable };
  }

  function toTree(node: Record<string, any>): TreeNode[] {
    return Object.entries(node)
      .map(([name, value]) => {
        if (value.__file) {
          return {
            kind: "file" as const,
            name,
            path: value.path,
            editable: value.editable,
          };
        }
        return {
          kind: "folder" as const,
          name,
          children: toTree(value.children),
        };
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
    const isActive =
      node.path.replace(/^\//, "") === activeFilePath?.replace(/^\//, "");
    return (
      <button
        onClick={() => onOpen(node.path)}
        className={`flex w-full items-center gap-1.5 py-[3px] font-mono text-[11px] transition-colors ${
          isActive
            ? "bg-white/[0.08] text-white"
            : "text-[#abb2bf] hover:bg-white/[0.04]"
        }`}
        style={{ paddingLeft: `${indent}px`, paddingRight: "8px" }}
      >
        <File size={12} className="shrink-0 text-[#7d8a9a]" />
        <span className="truncate">{node.name}</span>
        {!node.editable && (
          <Lock size={9} className="ml-auto shrink-0 text-[#4a5568]" />
        )}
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
  const [viewMode, setViewMode] = useState<ViewMode>("code");
  const [panelOpen, setPanelOpen] = useState(true);

  const [openTabs, setOpenTabs] = useState<string[]>(() =>
    files.map((f) => f.path),
  );
  const [activeFilePath, setActiveFilePath] = useState<string | null>(
    () => files[0]?.path ?? null,
  );

  const fileContentsRef = useRef<Record<string, string>>(
    Object.fromEntries(files.map((f) => [f.path, f.content])),
  );

  const fileByPath = useMemo(() => {
    const map: Record<string, FileEntry> = {};
    files.forEach((f) => {
      map[f.path] = f;
    });
    return map;
  }, [files]);

  const supportingByPath = useMemo(() => {
    const map: Record<string, SupportingFile> = {};
    supportingFiles.forEach((f) => {
      map[f.path] = f;
    });
    return map;
  }, [supportingFiles]);

  const getFileContent = useCallback(
    (path: string): string => {
      if (fileByPath[path]) {
        return fileContentsRef.current[path] ?? fileByPath[path].content;
      }
      return supportingByPath[path]?.content ?? "";
    },
    [fileByPath, supportingByPath],
  );

  const isEditable = useCallback(
    (path: string): boolean => fileByPath[path]?.editable ?? false,
    [fileByPath],
  );

  const buildSandpackFiles = useCallback(
    (editorContents: Record<string, string>) => {
      const entries: Record<string, string> = {};
      for (const s of supportingFiles) {
        entries[normalizeSandpackPath(s.path)] = s.content;
      }
      for (const f of files) {
        entries[normalizeSandpackPath(f.path)] =
          editorContents[f.path] ?? f.content;
      }
      return entries;
    },
    [files, supportingFiles],
  );

  const [sandpackFiles, setSandpackFiles] = useState<Record<string, string>>(
    () =>
      buildSandpackFiles(Object.fromEntries(files.map((f) => [f.path, f.content]))),
  );
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fileContentsRef.current = Object.fromEntries(
      files.map((f) => [f.path, f.content]),
    );
    setSandpackFiles(buildSandpackFiles(fileContentsRef.current));
    setOpenTabs(files.map((f) => f.path));
    setActiveFilePath(files[0]?.path ?? null);
  }, [files, buildSandpackFiles]);

  const handleOpenFile = useCallback((path: string) => {
    setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setActiveFilePath(path);
  }, []);

  const handleCloseTab = useCallback(
    (path: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const remaining = openTabs.filter((p) => p !== path);
      setOpenTabs(remaining);
      setActiveFilePath((prev) => {
        if (prev !== path) return prev;
        const idx = openTabs.indexOf(path);
        return remaining[Math.min(idx, remaining.length - 1)] ?? null;
      });
    },
    [openTabs],
  );

  const handleChange = useCallback(
    (value: string) => {
      if (!activeFilePath || !fileByPath[activeFilePath]) return;
      fileContentsRef.current[activeFilePath] = value;
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        setSandpackFiles(buildSandpackFiles(fileContentsRef.current));
      }, 300);
    },
    [activeFilePath, fileByPath, buildSandpackFiles],
  );

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const extensions = useMemo(() => {
    const lang = activeFilePath ? getLanguage(activeFilePath) : null;
    const base = [EditorView.lineWrapping];
    return lang ? [...base, lang] : base;
  }, [activeFilePath]);

  const fileTree = useMemo(
    () => buildFileTree(files, supportingFiles),
    [files, supportingFiles],
  );

  const sandpackTemplate = SANDPACK_TEMPLATES.has(template)
    ? (template as Parameters<typeof SandpackProvider>[0]["template"])
    : "vanilla";

  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden">
      <AppHeader mode="auth" username={username} />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Objective panel */}
        <aside
          className={`shrink-0 border-r border-border flex flex-col overflow-hidden transition-all duration-200 ${
            panelOpen ? "w-[300px]" : "w-[40px]"
          }`}
        >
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

        {/* File explorer (code mode only) */}
        {viewMode === "code" && (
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
        )}

        {/* Right: Editor / Preview */}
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
                {openTabs.map((path) => {
                  const fileName = path.split("/").pop() ?? path;
                  const isActive = path === activeFilePath;
                  const editable = isEditable(path);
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
                      {!editable && (
                        <Lock size={10} className="text-muted-foreground/50" />
                      )}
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
                {activeFilePath ? (
                  <CodeMirror
                    key={activeFilePath}
                    value={getFileContent(activeFilePath)}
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
