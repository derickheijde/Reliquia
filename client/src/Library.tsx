import { useEffect, useState } from "react";
import CardView from "./CardView";
import SortSelect from "./SortSelect";
import { CAT, CATEGORIES, cachedCatalog, fetchCatalog, matchCard, sortCards, type SortMode, type Catalog, type Category } from "./cards";

export default function Library() {
  const [cat, setCat] = useState<Catalog | null>(cachedCatalog());
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [sort, setSort] = useState<SortMode>("serial-asc");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalog().then(setCat).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const cards = sortCards((cat?.cards ?? []).filter(
    (c) => (filter === "all" || c.category === filter) && matchCard(c, q)
  ), sort);
  const sel = cat?.cards.find((c) => c.id === open);

  return (
    <section>
      <h1 className="h-sm">Biblioteca</h1>
      <div className="tools">
        <input type="search" placeholder="Buscar por nome ou subtipo" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar por nome ou subtipo" />
        <select value={filter} onChange={(e) => setFilter(e.target.value as Category | "all")} aria-label="Categoria">
          <option value="all">Todas as categorias</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CAT[c].label}</option>)}
        </select>
        <SortSelect value={sort} onChange={setSort} label="Ordenar cartas" />
      </div>
      {error && <p className="error">{error}{cat ? " Mostrando a última versão salva." : ""}</p>}
      {cat?.configured === false && <p className="hint">A biblioteca ainda não está conectada ao GitHub (variáveis do servidor ausentes).</p>}
      {cat && cards.length === 0 && !error && <p className="hint">Nenhuma carta encontrada.</p>}
      <div className="grid">
        {cards.map((c) => (
          <button key={c.id} className="cardbtn" onClick={() => setOpen(c.id)} aria-label={`Ampliar ${c.name}`}>
            <CardView card={c} />
          </button>
        ))}
      </div>
      {sel && (
        <div className="overlay" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-label={sel.name}>
          <div className="big" onClick={(e) => e.stopPropagation()}>
            <CardView card={sel} />
            <button className="btn" onClick={() => setOpen(null)}>Fechar</button>
          </div>
        </div>
      )}
    </section>
  );
}
