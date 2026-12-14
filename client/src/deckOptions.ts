import { useMemo } from "react";
import { useCatalog } from "./useCatalog";
import { deckTotal, loadDecks, validateDeck } from "./deckStore";
import type { Card } from "./cards";

export interface DeckOption { key: string; label: string; cards: Record<string, number> }

/** Decks que podem ser usados em partida: os salvos (com todas as cartas ainda na biblioteca) e um deck de teste. */
export function useDeckOptions() {
  const { catalog, error } = useCatalog();
  const cards = useMemo(() => catalog?.cards ?? [], [catalog]);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const options = useMemo<DeckOption[]>(() => {
    const test: Record<string, number> = {};
    for (const c of cards) test[c.id] = c.category === "protagonist" ? 1 : 3;
    const list: DeckOption[] = [{ key: "teste", label: `Teste: biblioteca inteira (${deckTotal(test)} cartas)`, cards: test }];
    for (const d of loadDecks()) if (Object.keys(d.cards).every((id) => byId.has(id)) && validateDeck(d.name, d.cards, (id) => byId.get(id)).length === 0) list.push({ key: d.id, label: `${d.name} (${deckTotal(d.cards)} cartas)`, cards: d.cards });
    return list;
  }, [cards, byId]);
  return { options, byId, cards, error, loaded: !!catalog };
}

/** Lista de cartas do deck + dados congelados de cada uma. */
export function packDeck(opt: DeckOption, byId: Map<string, Card>) {
  const defs: Record<string, Card> = {};
  for (const id of Object.keys(opt.cards)) defs[id] = structuredClone(byId.get(id)!);
  return { cards: opt.cards, defs };
}
