// Server-side access to the frozen contract text (prompts, rulebook). Read-only.
import { readFileSync } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "contract", "v0.6");
const cache = new Map<string, string>();

export function contractText(name: string): string {
  let t = cache.get(name);
  if (t === undefined) {
    t = readFileSync(path.join(DIR, name), "utf8");
    cache.set(name, t);
  }
  return t;
}

export function contractJson<T = unknown>(name: string): T {
  return JSON.parse(contractText(name)) as T;
}

/** Rulebook sections by id (R01..R16), split on "## Rxx" headings. */
export function rulebookSections(ids: string[]): string {
  const md = contractText("00_rulebook.md");
  const parts = md.split(/\n(?=## R\d\d )/);
  return parts.filter((p) => ids.some((id) => p.startsWith(`## ${id} `))).join("\n\n");
}

export const PROMPT_VERSION = "0.6";
export const SCHEMA_VERSION = "0.6";
