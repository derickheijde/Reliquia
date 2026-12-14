import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CardView from "./CardView";
import CardModal from "./CardModal";
import SortSelect from "./SortSelect";
import { useCatalog } from "./useCatalog";
import { CAT, CATEGORIES, matchCard, sortCards, type Card, type SortMode, type Category } from "./cards";
import { DECK_SIZE, deckTotal, maxCopies, loadDecks, newId, saveDecks, validateDeck, type Deck } from "./deckStore";

export default function DeckBuilder() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = id === "novo";
  const existing = useMemo(() => (isNew ? null : loadDecks().find((d) => d.id === id) ?? null), [id, isNew]);
  const { catalog, error } = useCatalog();

  const [name, setName] = useState(existing?.name ?? "");
  const [cards, setCards] = useState<Record<string, number>>(existing?.cards ?? {});
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [open, setOpen] = useState<Card | null>(null);
  const [libSort, setLibSort] = useState<SortMode>("serial-asc");
  const [deckSort, setDeckSort] = useState<SortMode>("type");
  const [deckView, setDeckView] = useState<"img" | "list">("img");
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const initial = useMemo(() => JSON.stringify([existing?.name ?? "", existing?.cards ?? {}]), [existing]);
  const dirty = JSON.stringify([name, cards]) !== initial;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const all = catalog?.cards ?? [];
  const ready = all.length > 0;
  const byId = useMemo(() => new Map(all.map((c) => [c.id, c])), [all]);
  const total = deckTotal(cards);
  const errors = validateDeck(name, cards, (cid) => byId.get(cid));
  /** Quantas cópias a carta aceita, considerando o que já está no deck (Protagonista: 1 por nome). */
  const capFor = (c: Card | undefined, from: Record<string, number>) => {
    const m = maxCopies(c);
    if (!c || c.category !== "protagonist") return m;
    const key = c.name.trim().toLowerCase();
    const others = Object.entries(from).some(([cid, q]) => cid !== c.id && q > 0 && byId.get(cid)?.category === "protagonist" && byId.get(cid)!.name.trim().toLowerCase() === key);
    return others ? 0 : 1;
  };
  const missing = ready ? Object.keys(cards).filter((cid) => !byId.has(cid)) : [];

  const setQty = (cid: string, n: number) =>
    setCards((prev) => {
      const next = { ...prev };
      if (n <= 0) delete next[cid];
      else { const cur = prev[cid] ?? 0; next[cid] = n > cur ? Math.max(cur, Math.min(n, capFor(byId.get(cid), prev))) : n; }
      return next;
    });

  const knownIds = sortCards(Object.keys(cards).map((id) => byId.get(id)).filter((c): c is Card => !!c), deckSort).map((c) => c.id);
  const deckIds = [...knownIds, ...Object.keys(cards).filter((id) => !byId.has(id))];
  const perCat = CATEGORIES.map((c) => ({ c, n: deckIds.reduce((s, cid) => s + (byId.get(cid)?.category === c ? cards[cid] : 0), 0) })).filter((x) => x.n > 0);

  const shown = sortCards(all.filter((c) => (filter === "all" || c.category === filter) && matchCard(c, q)), libSort);

  const save = () => {
    if (errors.length) return;
    const decks = loadDecks();
    const deck: Deck = { id: existing?.id ?? newId(), name: name.trim(), cards, updatedAt: new Date().toISOString() };
    const next = existing ? decks.map((d) => (d.id === deck.id ? deck : d)) : [...decks, deck];
    if (!saveDecks(next)) return setSaveErr("Não foi possível salvar: o armazenamento do navegador está indisponível ou cheio.");
    nav("/decks");
  };

  if (!isNew && !existing)
    return (
      <section className="stub">
        <h1>Deck não encontrado</h1>
        <p className="lead">Este deck não existe neste navegador.</p>
        <Link className="btn linkbtn" to="/decks">Voltar aos decks</Link>
      </section>
    );

  return (
    <section>
      <div className="dbar">
        <Link className="who" to="/decks" onClick={(e) => { if (dirty && !window.confirm("Há alterações não salvas. Sair mesmo assim?")) e.preventDefault(); }}>Voltar</Link>
        <input className="dname" value={name} maxLength={40} placeholder="Nome do deck" aria-label="Nome do deck" onChange={(e) => setName(e.target.value)} />
        <span className={`count ${total === DECK_SIZE ? "ok" : "bad"}`} aria-live="polite">{total} / {DECK_SIZE}</span>
        <button className="btn" disabled={errors.length > 0} onClick={save}>Salvar deck</button>
      </div>
      {errors.length > 0 && <ul className="issues">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {saveErr && <p className="error" role="alert">{saveErr}</p>}
      {error && <p className="error">{error}{catalog ? " Usando a última versão salva da biblioteca." : ""}</p>}
      {missing.length > 0 && (
        <p className="warn">
          {missing.length === 1 ? "1 carta deste deck não existe mais" : `${missing.length} cartas deste deck não existem mais`} na biblioteca. Elas continuam no deck, sem substituição automática; remova-as para corrigir.
        </p>
      )}
      {!catalog && !error && <p className="hint">Carregando a biblioteca…</p>}

      <div className="builder">
        <div>
          <div className="tools">
            <input type="search" placeholder="Buscar por nome ou subtipo" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar por nome ou subtipo" />
            <select value={filter} onChange={(e) => setFilter(e.target.value as Category | "all")} aria-label="Categoria">
              <option value="all">Todas as categorias</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{CAT[c].label}</option>)}
            </select>
            <SortSelect value={libSort} onChange={setLibSort} label="Ordenar a biblioteca" />
          </div>
          {catalog && shown.length === 0 && <p className="hint">Nenhuma carta encontrada.</p>}
          <div className="grid tiles">
            {shown.map((c) => {
              const n = cards[c.id] ?? 0;
              return (
                <div key={c.id} className="tile">
                  <button className="cardbtn" onClick={() => setOpen(c)} aria-label={`Ampliar ${c.name}`}><CardView card={c} /></button>
                  <div className="qty">
                    <button className="qb" aria-label={`Remover uma cópia de ${c.name}`} disabled={n === 0} onClick={() => setQty(c.id, n - 1)}>−</button>
                    <span>{n}/{c.unlimited && c.category !== "protagonist" ? "∞" : maxCopies(c)}</span>
                    <button className="qb" aria-label={`Adicionar uma cópia de ${c.name}`} disabled={n >= capFor(c, cards)} onClick={() => setQty(c.id, n + 1)}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="dlist" aria-label="Cartas do deck">
          <h2>Cartas do deck</h2>
          {perCat.length > 0 && <p className="hint">{perCat.map((x) => `${CAT[x.c].label}: ${x.n}`).join(" | ")}</p>}
          <div className="row">
            <SortSelect value={deckSort} onChange={setDeckSort} label="Ordenar o deck" />
            <button className="who" onClick={() => setDeckView(deckView === "img" ? "list" : "img")}>{deckView === "img" ? "Ver lista" : "Ver imagens"}</button>
          </div>
          {deckIds.length === 0 && <p className="hint">Adicione cartas da biblioteca com o botão +.</p>}
          {deckView === "img" ? (
            <div className="dgridimg">
              {deckIds.map((cid) => {
                const c = byId.get(cid);
                const n = cards[cid];
                return (
                  <div key={cid} className={`dtile ${ready && !c ? "gone" : ""}`}>
                    {c ? <button className="cardbtn" onClick={() => setOpen(c)} aria-label={`Ampliar ${c.name}`}><CardView card={c} /></button>
                       : <div className="ghost">{ready ? "Carta indisponível" : cid}<em>{cid}</em></div>}
                    <span className="dq">×{n}</span>
                    <span className="qty">
                      <button className="qb" aria-label="Remover uma cópia" onClick={() => setQty(cid, n - 1)}>−</button>
                      <button className="qb" aria-label="Adicionar uma cópia" disabled={!c || n >= capFor(c, cards)} onClick={() => setQty(cid, n + 1)}>+</button>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <ul>
              {deckIds.map((cid) => {
                const c = byId.get(cid);
                const n = cards[cid];
                return (
                  <li key={cid} className={ready && !c ? "gone" : ""}>
                    <span className="dn">
                      {c ? c.name : ready ? "Carta indisponível" : cid}
                      {ready && !c && <em> ({cid})</em>}
                      {c && <em> {CAT[c.category].label}</em>}
                    </span>
                    <span className="qty">
                      <button className="qb" aria-label="Remover uma cópia" onClick={() => setQty(cid, n - 1)}>−</button>
                      <span>{n}</span>
                      <button className="qb" aria-label="Adicionar uma cópia" disabled={!c || n >= capFor(c, cards)} onClick={() => setQty(cid, n + 1)}>+</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
      {open && <CardModal card={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
