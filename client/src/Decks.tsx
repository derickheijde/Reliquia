import { useState } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "./useCatalog";
import { DECK_SIZE, deckTotal, loadDecks, saveDecks, type Deck } from "./deckStore";

export default function Decks() {
  const { catalog } = useCatalog();
  const [decks, setDecks] = useState<Deck[]>(() => loadDecks());
  const [err, setErr] = useState<string | null>(null);
  const known = catalog && catalog.cards.length > 0 ? new Set(catalog.cards.map((c) => c.id)) : null;

  const remove = (d: Deck) => {
    if (!window.confirm(`Excluir o deck "${d.name}"? Isso não pode ser desfeito.`)) return;
    const next = decks.filter((x) => x.id !== d.id);
    if (saveDecks(next)) setDecks(next);
    else setErr("Não foi possível excluir: o armazenamento do navegador está indisponível.");
  };

  const sorted = [...decks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <section>
      <div className="adm-top">
        <h1 className="h-sm">Decks</h1>
        <Link className="btn linkbtn" to="/decks/novo">Criar deck</Link>
      </div>
      <p className="hint">Os decks ficam salvos só neste navegador.</p>
      {err && <p className="error" role="alert">{err}</p>}
      {sorted.length === 0 && <p className="lead">Você ainda não tem decks. Crie o primeiro com {DECK_SIZE} cartas da biblioteca.</p>}
      <ul className="list">
        {sorted.map((d) => {
          const missing = known ? Object.keys(d.cards).filter((id) => !known.has(id)).length : 0;
          return (
            <li key={d.id}>
              <span>
                <strong>{d.name}</strong> <em>{deckTotal(d.cards)}/{DECK_SIZE} cartas · salvo em {new Date(d.updatedAt).toLocaleDateString("pt-BR")}</em>
                {missing > 0 && <span className="warn"> {missing === 1 ? "1 carta indisponível" : `${missing} cartas indisponíveis`}: este deck não poderá ser usado em partidas até ser corrigido.</span>}
              </span>
              <span>
                <Link className="who" to={`/decks/${d.id}`}>Editar</Link> <button className="who" onClick={() => remove(d)}>Excluir</button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
