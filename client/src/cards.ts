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
  unit: { label: "Unidade", color: "#b8322c", ink: "#fff4ee" },
  protagonist: { label: "Protagonista", color: "#a899d4", ink: "#1c1433" },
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
