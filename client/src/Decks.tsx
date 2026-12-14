import { useState } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "./useCatalog";
import { encodeDeck } from "./deckShare";
import { DECK_SIZE, deckTotal, loadDecks, saveDecks, validateDeck, type Deck } from "./deckStore";

export default function Decks() {
  const { catalog } = useCatalog();
  const [decks, setDecks] = useState<Deck[]>(() => loadDecks());
  const [err, setErr] = useState<string | null>(null);
  const [share, setShare] = useState<{ name: string; code: string; link: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const known = catalog && catalog.cards.length > 0 ? new Set(catalog.cards.map((c) => c.id)) : null;

  const remove = (d: Deck) => {
    if (!window.confirm(`Excluir o deck "${d.name}"? Isso não pode ser desfeito.`)) return;
    const next = decks.filter((x) => x.id !== d.id);
    if (saveDecks(next)) setDecks(next);
    else setErr("Não foi possível excluir: o armazenamento do navegador está indisponível.");
  };
  const openShare = async (d: Deck) => {
    const code = await encodeDeck(d.name, d.cards);
    setShare({ name: d.name, code, link: `${location.origin}/decks/importar?d=${code}` });
    setCopied(null);
  };
  const copy = async (what: "code" | "link") => {
    if (!share) return;
    try { await navigator.clipboard.writeText(share[what]); setCopied(what); } catch { setErr("Não foi possível copiar. Selecione o texto e copie manualmente."); }
  };

  const byId = new Map((catalog?.cards ?? []).map((c) => [c.id, c]));
  const sorted = [...decks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <section>
      <div className="adm-top">
        <h1 className="h-sm">Decks</h1>
        <span className="row">
          <Link className="who linkbtn" to="/decks/importar">Importar deck</Link>
          <Link className="btn linkbtn" to="/decks/novo">Criar deck</Link>
        </span>
      </div>
      <p className="hint">Os decks ficam salvos só neste navegador. Use Compartilhar para enviar um deck a outra pessoa.</p>
      {err && <p className="error" role="alert">{err}</p>}
      {sorted.length === 0 && <p className="lead">Você ainda não tem decks. Crie o primeiro com {DECK_SIZE} cartas da biblioteca.</p>}
      <ul className="list">
        {sorted.map((d) => {
          const issues = known ? validateDeck(d.name, d.cards, (id) => byId.get(id)) : [];
          const missing = known ? Object.keys(d.cards).filter((id) => !known.has(id)).length : 0;
          return (
            <li key={d.id}>
              <span>
                <strong>{d.name}</strong> <em>{deckTotal(d.cards)}/{DECK_SIZE} cartas · salvo em {new Date(d.updatedAt).toLocaleDateString("pt-BR")}</em>
                {missing > 0 && <span className="warn"> {missing === 1 ? "1 carta indisponível" : `${missing} cartas indisponíveis`}: este deck não poderá ser usado em partidas até ser corrigido.</span>}
                {issues.length > 0 && <span className="warn"> Fora das regras atuais: {issues[0]} Edite o deck para poder usá-lo em partidas.</span>}
              </span>
              <span>
                <Link className="who" to={`/decks/${d.id}`}>Editar</Link> <button className="who" onClick={() => openShare(d)}>Compartilhar</button> <button className="who" onClick={() => remove(d)}>Excluir</button>
              </span>
            </li>
          );
        })}
      </ul>
      {share && (
        <div className="panel sharebox">
          <div className="adm-top"><h2>Compartilhar "{share.name}"</h2><button className="who" onClick={() => setShare(null)}>Fechar</button></div>
          <label>Código<textarea readOnly rows={3} value={share.code} onFocus={(e) => e.target.select()} /></label>
          <label>Link<input readOnly value={share.link} onFocus={(e) => e.target.select()} /></label>
          <div className="row">
            <button className="btn" onClick={() => copy("code")}>{copied === "code" ? "Código copiado" : "Copiar código"}</button>
            <button className="btn" onClick={() => copy("link")}>{copied === "link" ? "Link copiado" : "Copiar link"}</button>
          </div>
          <p className="hint">Quem receber abre o link, ou cola o código em Decks &gt; Importar deck.</p>
        </div>
      )}
    </section>
  );
}
