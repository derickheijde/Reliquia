import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useCatalog } from "./useCatalog";
import { decodeDeck } from "./deckShare";
import { DECK_SIZE, deckTotal, loadDecks, newId, saveDecks, validateDeck } from "./deckStore";

export default function DeckImport() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { catalog } = useCatalog();
  const [text, setText] = useState(params.get("d") ?? "");
  const [res, setRes] = useState<{ name: string; cards: Record<string, number> } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [saveErr, setSaveErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!text.trim()) { setRes(null); setErr(null); return; }
    decodeDeck(text)
      .then((r) => { if (alive) { setRes(r); setName(r.name); setErr(null); } })
      .catch((e: Error) => { if (alive) { setRes(null); setErr(e.message); } });
    return () => { alive = false; };
  }, [text]);

  const byId = useMemo(() => new Map((catalog?.cards ?? []).map((c) => [c.id, c])), [catalog]);
  const ready = byId.size > 0;
  const errors = res ? validateDeck(name, res.cards, (id) => byId.get(id)) : [];
  const missing = res && ready ? Object.keys(res.cards).filter((id) => !byId.has(id)) : [];

  const save = () => {
    if (!res || errors.length) return;
    const decks = loadDecks();
    if (!saveDecks([...decks, { id: newId(), name: name.trim(), cards: res.cards, updatedAt: new Date().toISOString() }]))
      return setSaveErr("Não foi possível salvar: o armazenamento do navegador está indisponível ou cheio.");
    nav("/decks");
  };

  return (
    <section className="stub">
      <h1>Importar deck</h1>
      <p className="lead">Cole o código ou o link que você recebeu.</p>
      <div className="form">
        <label>Código ou link
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="RL1-..." />
        </label>
        {err && <p className="error" role="alert">{err}</p>}
        {res && (
          <>
            <label>Nome do deck<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
            <p>{deckTotal(res.cards)} / {DECK_SIZE} cartas, {Object.keys(res.cards).length} diferentes.</p>
            {ready && (
              <ul className="rl">
                {Object.entries(res.cards).map(([id, q]) => <li key={id} className={byId.has(id) ? "" : "warn"}>{q}× {byId.get(id)?.name ?? `Carta indisponível (${id})`}</li>)}
              </ul>
            )}
            {missing.length > 0 && <p className="warn">{missing.length === 1 ? "1 carta não existe" : `${missing.length} cartas não existem`} na sua biblioteca. O deck pode ser salvo, mas não poderá ser usado em partidas até ser corrigido.</p>}
            {errors.length > 0 && <ul className="issues">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            {saveErr && <p className="error" role="alert">{saveErr}</p>}
            <button className="btn" disabled={errors.length > 0} onClick={save}>Salvar nos meus decks</button>
          </>
        )}
        <Link className="who linkbtn" to="/decks">Voltar aos decks</Link>
      </div>
    </section>
  );
}
