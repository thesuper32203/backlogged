export const PERSONAS = [
  { name: "Levy Rozman",       level: "intern"  },
  { name: "Hikaru Nakamura",   level: "mid"     },
  { name: "Magnus Carlsen",    level: "senior"  },
  { name: "Linus Torvalds",    level: "senior"  },
  { name: "Margaret Hamilton", level: "junior"  },
  { name: "Jeff Dean",         level: "intern"  },
  { name: "Volen Dyulgerov",   level: "mid"     },
] as const;

export type PersonaName = (typeof PERSONAS)[number]["name"];
export type PersonaLevel = (typeof PERSONAS)[number]["level"];

export const PERSONA_NAMES = PERSONAS.map((p) => p.name) as unknown as readonly PersonaName[];

export function levelForPersona(name: string): string {
  return PERSONAS.find((p) => p.name === name)?.level ?? "junior";
}
