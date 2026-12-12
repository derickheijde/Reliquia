export type Category = "unit" | "protagonist" | "ability" | "relic" | "field";
export type Dir = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

export interface Card {
  id: string;
  category: Category;
  name: string;
  serial: string;
  effect: string;
  subtypes?: string[];
  unlimited?: boolean;
  image?: string;
  imageUrl?: string;
  range?: "melee" | "ranged";
  attack?: number;
  health?: number;
  attackArrows?: Dir[];
  placeArrows?: Dir[];
  arrows?: { up: boolean; down: boolean };
  rev?: number;
}

export const DIR_ANGLE: Record<Dir, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };

export const CAT: Record<Category, { label: string; color: string; ink: string }> = {
  protagonist: { label: "Protagonista", color: "#a899d4", ink: "#1c1433" },
  unit: { label: "Unidade", color: "#b8322c", ink: "#fff4ee" },
  ability: { label: "Habilidade", color: "#7cc6ee", ink: "#0f2433" },
  relic: { label: "Relíquia", color: "#d9a94e", ink: "#26190a" },
  field: { label: "Campo", color: "#4b505a", ink: "#f0f0f0" },
};
export const RANGE = { melee: "Corpo a corpo", ranged: "À distância" } as const;
export const isUnitLike = (c?: { category: Category }) => c?.category === "unit" || c?.category === "protagonist";
export const CATEGORIES = Object.keys(CAT) as Category[];

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Busca por nome ou subtipo, sem diferenciar maiúsculas e acentos. Todas as palavras digitadas precisam aparecer. */
export function matchCard(c: Card, query: string): boolean {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = [c.name, ...(c.subtypes ?? [])].map(norm);
  return terms.every((t) => hay.some((h) => h.includes(t)));
}

export const parseSubtypes = (text: string): string[] => [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];

/** Ordem numérica pelo número de série (000-02 antes de 000-10). */
export const bySerial = (a: Card, b: Card) =>
  a.serial.localeCompare(b.serial, "pt-BR", { numeric: true }) || a.category.localeCompare(b.category) || a.id.localeCompare(b.id);

export type SortMode = "serial-asc" | "serial-desc" | "name-asc" | "name-desc" | "type";
export const SORT_LABEL: Record<SortMode, string> = {
  "serial-asc": "Número de série (menor → maior)",
  "serial-desc": "Número de série (maior → menor)",
  "name-asc": "Nome (0-9, A-Z)",
  "name-desc": "Nome (Z-A, 9-0)",
  type: "Tipo (Protagonista → Campo)",
};
const coll = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

/** Ordena sem alterar a lista original. Números vêm antes das letras e 2 vem antes de 10. */
export function sortCards<T extends Card>(list: T[], mode: SortMode): T[] {
  const x = [...list];
  const byName = (a: T, b: T) => coll(a.name, b.name) || bySerial(a, b);
  switch (mode) {
    case "serial-desc": return x.sort((a, b) => bySerial(b, a));
    case "name-asc": return x.sort(byName);
    case "name-desc": return x.sort((a, b) => byName(b, a));
    case "type": return x.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || bySerial(a, b));
    default: return x.sort(bySerial);
  }
}

const KEY = "reliquia:catalog";
export interface Catalog { configured?: boolean; version: number; cards: Card[] }

export function cachedCatalog(): Catalog | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export async function fetchCatalog(): Promise<Catalog> {
  const r = await fetch("/api/cards");
  if (!r.ok) throw new Error("Não foi possível carregar a biblioteca.");
  const data: Catalog = await r.json();
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* sem cache */
  }
  return data;
}
