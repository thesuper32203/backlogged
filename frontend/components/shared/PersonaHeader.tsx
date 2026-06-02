import { LEVEL_LABEL, type Persona } from "@/lib/challenges";

// Avatar color is derived from the name so it's stable per developer without storing one.
const AVATAR_COLORS = [
  "bg-rose-500",
  "bg-orange",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-sky-500",
  "bg-violet-500",
  "bg-fuchsia-500",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function PersonaHeader({
  persona,
  size = "md",
}: {
  persona: Persona;
  size?: "sm" | "md";
}) {
  const avatar = size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs";
  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex shrink-0 items-center justify-center rounded-full font-mono font-semibold text-white ${avatar} ${colorFor(
          persona.name
        )}`}
      >
        {initials(persona.name)}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-sans text-sm font-semibold text-foreground">{persona.name}</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {LEVEL_LABEL[persona.level]}
          </span>
        </div>
        <span className="font-mono text-[11px] text-orange">{persona.channel}</span>
      </div>
    </div>
  );
}
