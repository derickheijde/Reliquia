export const DECK_SIZE = 50;
export const MAX_COPIES = 4;

export interface Deck {
  id: string;
  name: string;
  cards: Record<string, number>; // id da carta -> quantidade
  updatedAt: string;
}

const KEY = "reliquia:decks";

export function loadDecks(): Deck[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveDecks(decks: Deck[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(decks));
    return true;
  } catch {
    return false;
  }
}

export const deckTotal = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0);

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export interface CardInfo { name: string; category: string; unlimited?: boolean }

/** Máximo de cópias por carta: 4; Protagonista 1 (por nome); "sem limite" até o tamanho do deck. */
export const maxCopies = (c?: CardInfo): number =>
  !c ? MAX_COPIES : c.category === "protagonist" ? 1 : c.unlimited ? DECK_SIZE : MAX_COPIES;

/** Lista de problemas que impedem salvar. Vazia = deck válido. */
export function validateDeck(name: string, cards: Record<string, number>, info: (id: string) => CardInfo | undefined): string[] {
  const errors: string[] = [];
  if (!name.trim()) errors.push("Dê um nome ao deck.");
  else if (name.trim().length > 40) errors.push("O nome pode ter até 40 caracteres.");
  const t = deckTotal(cards);
  if (t < DECK_SIZE) errors.push(`${DECK_SIZE - t === 1 ? "Falta 1 carta" : `Faltam ${DECK_SIZE - t} cartas`} para completar o deck.`);
  if (t > DECK_SIZE) errors.push(`${t - DECK_SIZE === 1 ? "Há 1 carta a mais" : `Há ${t - DECK_SIZE} cartas a mais`}. O deck precisa ter exatamente ${DECK_SIZE}.`);
  const protagonists = new Map<string, number>();
  for (const [id, q] of Object.entries(cards)) {
    const c = info(id);
    if (c?.category === "protagonist") {
      const k = c.name.trim().toLowerCase();
      protagonists.set(k, (protagonists.get(k) ?? 0) + q);
    } else if (q > maxCopies(c)) errors.push(`${c?.name ?? id}: o máximo é ${maxCopies(c)} cópias.`);
  }
  for (const [k, q] of protagonists) if (q > 1) errors.push(`Protagonista "${k}": só pode haver 1 carta de cada nome no baralho.`);
  return errors;
}
