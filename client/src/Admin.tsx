import { useEffect, useState, type FormEvent } from "react";
import CardView from "./CardView";
import { CAT, CATEGORIES, bySerial, fetchCatalog, isUnitLike, parseSubtypes, RANGE, type Card, type Category, type Dir } from "./cards";

const GRID: (Dir | null)[] = ["NW", "N", "NE", "W", null, "E", "SW", "S", "SE"];
const ARROW: Record<Dir, string> = { N: "↑", NE: "↗", E: "→", SE: "↘", S: "↓", SW: "↙", W: "←", NW: "↖" };
const empty = (category: Category): Card => ({
  id: "", category, name: "", serial: "", effect: "", subtypes: [],
  attack: 0, health: 1, attackArrows: [], placeArrows: [], arrows: { up: true, down: false },
});

function DirPicker({ label, value, onChange, tone }: { label: string; value: Dir[]; onChange: (v: Dir[]) => void; tone: string }) {
  const toggle = (d: Dir) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  return (
    <fieldset className="dirs">
      <legend>{label}</legend>
      <div className="dgrid">
        {GRID.map((d, i) => d ? (
          <button type="button" key={d} aria-pressed={value.includes(d)} aria-label={d}
            className={value.includes(d) ? `on ${tone}` : ""} onClick={() => toggle(d)}>{ARROW[d]}</button>
        ) : <span key={i} />)}
      </div>
    </fieldset>
  );
}

const toBase64 = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = () => rej(new Error("Não foi possível ler o arquivo."));
    r.readAsDataURL(f);
  });

export default function Admin() {
  const [state, setState] = useState<"check" | "out" | "in">("check");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [draft, setDraft] = useState<Card>(empty("unit"));
  const [editing, setEditing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | undefined>();
  const [subText, setSubText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = () => fetchCatalog().then((c) => setCards(c.cards)).catch(() => {});
  useEffect(() => {
    fetch("/api/admin/session").then((r) => r.json()).then((j) => { setState(j.admin ? "in" : "out"); if (j.admin) reload(); }).catch(() => setState("out"));
  }, []);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) { setPw(""); setErr(null); setState("in"); reload(); }
    else setErr((await r.json().catch(() => ({}))).error || "Não foi possível entrar.");
  };
  const logout = async () => { await fetch("/api/admin/logout", { method: "POST" }); setState("out"); };

  const set = (p: Partial<Card>) => setDraft((d) => ({ ...d, ...p }));
  const reset = (c: Category = "unit") => { setDraft(empty(c)); setSubText(""); setEditing(false); setFile(null); setPreview(undefined); };

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) return setMsg({ ok: false, text: "Use uma imagem PNG, JPG ou WEBP." });
    if (f.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "A imagem passa de 2 MB." });
    setMsg(null); setFile(f);
    const r = new FileReader();
    r.onload = () => setPreview(String(r.result));
    r.readAsDataURL(f);
  };

  const publish = async () => {
    setBusy(true); setMsg(null);
    try {
      const image = file ? { name: file.name, data: await toBase64(file) } : undefined;
      const r = await fetch("/api/admin/cards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ card: draft, isNew: !editing, image }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg({ ok: false, text: (j.errors || [j.error || "Erro ao publicar."]).join(" ") });
      else { setMsg({ ok: true, text: `Carta ${j.card.id} publicada.` }); reset(draft.category); reload(); }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  const remove = async (c: Card) => {
    if (!window.confirm(`Excluir "${c.name}" (${c.id})? Decks que usam esta carta ficarão com referência indisponível.`)) return;
    const r = await fetch(`/api/admin/cards/${c.id}`, { method: "DELETE" });
    setMsg(r.ok ? { ok: true, text: "Carta excluída." } : { ok: false, text: "Não foi possível excluir." });
    if (r.ok) { reload(); if (draft.id === c.id) reset(); }
  };

  const edit = (c: Card) => { setDraft({ ...empty(c.category), ...c }); setSubText((c.subtypes ?? []).join(", ")); setEditing(true); setFile(null); setPreview(undefined); window.scrollTo({ top: 0 }); };

  if (state === "check") return <p className="hint">Verificando acesso…</p>;
  if (state === "out") return (
    <section className="stub">
      <h1>Administração</h1>
      <form className="name-form" onSubmit={login}>
        <label htmlFor="pw">Senha do administrador</label>
        <div className="row">
          <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          <button className="btn" type="submit">Entrar</button>
        </div>
        {err && <p className="error" role="alert">{err}</p>}
      </form>
    </section>
  );

  return (
    <section>
      <div className="adm-top">
        <h1 className="h-sm">Administração</h1>
        <button className="who" onClick={logout}>Sair</button>
      </div>
      <div className="adm">
        <div className="form">
          <h2>{editing ? `Editar ${draft.id}` : "Nova carta"}</h2>
          <div className={isUnitLike(draft) ? "three" : "two"}>
            <label>Categoria
              <select value={draft.category} disabled={editing} onChange={(e) => reset(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CAT[c].label}</option>)}
              </select>
            </label>
            <label>Subtipos (separe por vírgula)
              <input value={subText} placeholder="Ex.: Humano, Mago"
                onChange={(e) => { setSubText(e.target.value); set({ subtypes: parseSubtypes(e.target.value) }); }} />
            </label>
            {isUnitLike(draft) && (
              <label>Especialidade
                <select value={draft.range ?? ""} onChange={(e) => set({ range: (e.target.value || undefined) as Card["range"] })}>
                  <option value="">Não definida</option>
                  <option value="melee">{RANGE.melee}</option>
                  <option value="ranged">{RANGE.ranged}</option>
                </select>
              </label>
            )}
          </div>
          <label>Imagem (PNG, JPG ou WEBP, até 2 MB)
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <label>Nome<input value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></label>
          <label>Número de série{editing && " (não pode mudar)"}
            <input value={draft.serial} maxLength={20} disabled={editing} onChange={(e) => set({ serial: e.target.value })} />
          </label>
          <label>Efeito<textarea rows={4} maxLength={800} value={draft.effect} onChange={(e) => set({ effect: e.target.value })} /></label>
          {draft.category !== "protagonist" && (
            <label className="chk"><input type="checkbox" checked={!!draft.unlimited} onChange={(e) => set({ unlimited: e.target.checked })} /> Permitir mais de 4 cópias no baralho (quantas o jogador quiser)</label>
          )}
          {isUnitLike(draft) && (
            <>
              <div className="two">
                <label>Ataque<input type="number" min={0} max={999} value={draft.attack ?? 0} onChange={(e) => set({ attack: Number(e.target.value) })} /></label>
                <label>Saúde<input type="number" min={0} max={999} value={draft.health ?? 0} onChange={(e) => set({ health: Number(e.target.value) })} /></label>
              </div>
              <div className="two">
                <DirPicker label="Setas de ataque" tone="red" value={draft.attackArrows ?? []} onChange={(v) => set({ attackArrows: v })} />
                <DirPicker label="Setas de posicionamento" tone="blue" value={draft.placeArrows ?? []} onChange={(v) => set({ placeArrows: v })} />
              </div>
            </>
          )}
          {draft.category === "field" && (
            <fieldset className="dirs">
              <legend>Setas funcionais</legend>
              <label className="chk"><input type="checkbox" checked={!!draft.arrows?.up} onChange={(e) => set({ arrows: { up: e.target.checked, down: !!draft.arrows?.down } })} /> Seta para cima</label>
              <label className="chk"><input type="checkbox" checked={!!draft.arrows?.down} onChange={(e) => set({ arrows: { up: !!draft.arrows?.up, down: e.target.checked } })} /> Seta para baixo</label>
            </fieldset>
          )}
          {msg && <p className={msg.ok ? "okmsg" : "error"} role="status">{msg.text}</p>}
          <div className="row">
            <button className="btn" disabled={busy} onClick={publish}>{busy ? "Publicando…" : "Publicar carta"}</button>
            {editing && <button className="who" onClick={() => reset()}>Cancelar edição</button>}
          </div>
        </div>
        <div className="prev">
          <h2>Prévia</h2>
          <CardView card={draft} imageSrc={preview} />
        </div>
      </div>
      <h2>Catálogo ({cards.length})</h2>
      <ul className="list">
        {[...cards].sort(bySerial).map((c) => (
          <li key={c.id}>
            <span><strong>{c.name}</strong> <em>{CAT[c.category].label} · {c.id}{c.subtypes?.length ? ` · ${c.subtypes.join(", ")}` : ""}</em></span>
            <span><button className="who" onClick={() => edit(c)}>Editar</button> <button className="who" onClick={() => remove(c)}>Excluir</button></span>
          </li>
        ))}
        {cards.length === 0 && <li className="hint">Nenhuma carta cadastrada ainda.</li>}
      </ul>
    </section>
  );
}
