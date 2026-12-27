// The explorer's passport, saved in this browser (localStorage) for the prototype.
// Later this moves to the database (Supabase) once accounts exist.

import type { Critter } from "./trail-app-data";

export type Passport = {
  name: string;
  issued: string; // YYYY-MM-DD
  collected: Record<string, string>; // critter id -> date found
  hintsUsed: Record<string, boolean>;
  used: Record<string, string>; // business id -> date the perk was used
  stamps: Record<string, string>; // business id -> date of the bonus stamp
  extra: Critter[]; // critters added in the Impact tab
};

const KEY = "sct-next-v1";

export const SEED: Passport = {
  name: "Demo Explorer",
  issued: "2026-09-10",
  collected: { s5: "2026-09-12" },
  hintsUsed: {},
  used: {},
  stamps: {},
  extra: [],
};

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export function loadPassport(): Passport {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign(clone(SEED), JSON.parse(raw));
  } catch {}
  return clone(SEED);
}

export function savePassport(p: Passport) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}

export function freshSeed(): Passport {
  return clone(SEED);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// used by the /scan/[id] page: collect a critter straight into the passport
export function collectInPassport(id: string) {
  const p = loadPassport();
  if (!p.collected[id]) p.collected[id] = today();
  savePassport(p);
}
