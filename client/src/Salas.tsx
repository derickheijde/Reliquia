import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Table } from "./Mesa";
import { packDeck, useDeckOptions } from "./deckOptions";
import { socket } from "./net";
import { joinGame, newGame, splitGame, type Dyn, type Game, type Init, type Seat } from "./game";
import type { Card } from "./cards";

interface Session { code: string; token: string; seat: Seat }
interface Info { code: string; names: (string | null)[]; connected: boolean[]; hasGame: boolean; decksReady: boolean }
type Pack = { cards: Record<string, number>; defs: Record<string, Card> };

const SKEY = "reliquia:session";
const bkey = (c: string) => `reliquia:backup:${c}`;
const loadSession = (): Session | null => { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch { return null; } };
const saveSession = (s: Session | null) => { try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch { /* sem armazenamento */ } };

export default function Salas({ name }: { name: string | null }) {
  const sock = socket();
  const { options, byId, error } = useDeckOptions();
  const [params] = useSearchParams();
  const [session, setSessionState] = useState<Session | null>(loadSession);
  const [info, setInfo] = useState<Info | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [conn, setConn] = useState(sock.connected);
  const [lost, setLost] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [deckKey, setDeckKey] = useState("teste");
  const [code, setCode] = useState((params.get("sala") || "").toUpperCase());
  const [copied, setCopied] = useState(false);

  const sessionRef = useRef(session);
  const nameRef = useRef(name);
  nameRef.current = name;
  const initRef = useRef<Init | null>(null);
  const verRef = useRef(0);
  const setSession = (s: Session | null) => { sessionRef.current = s; saveSession(s); setSessionState(s); };

  const backup = (dyn: Dyn) => {
    const s = sessionRef.current;
    if (!s || !initRef.current) return;
    try { localStorage.setItem(bkey(s.code), JSON.stringify({ init: initRef.current, dyn, version: verRef.current })); } catch { /* cheio */ }
  };
  const hasBackup = (c: string) => { try { return !!localStorage.getItem(bkey(c)); } catch { return false; } };

  const resume = () => {
    const s = sessionRef.current;
    if (!s) return;
    sock.emit("room:resume", { ...s, name: nameRef.current }, (res: { ok: boolean; error?: string }) => {
      if (res?.ok) setLost(false);
      else if (res?.error === "not_found") setLost(true);
      else { setSession(null); setMsg(res?.error || "Não foi possível voltar à sala."); }
    });
  };

  useEffect(() => {
    const onConnect = () => { setConn(true); resume(); };
    const onDisc = () => setConn(false);
    const onUpdate = (i: Info) => setInfo(i);
    const onState = (m: { init?: Init; dyn: Dyn; version: number; rejected?: boolean }) => {
      if (m.init) initRef.current = m.init;
      if (!initRef.current) return;
      verRef.current = m.version;
      setGame(joinGame(initRef.current, m.dyn));
      backup(m.dyn);
      if (m.rejected) setMsg("Os dois jogadores agiram ao mesmo tempo: o estado foi atualizado e sua última ação foi descartada.");
    };
    const onDyn = (m: { dyn: Dyn; version: number }) => {
      if (!initRef.current) return;
      verRef.current = m.version;
      setGame(joinGame(initRef.current, m.dyn));
      backup(m.dyn);
    };
    const onReady = ({ decks }: { decks: [Pack, Pack] }) => {
      // O criador da sala monta a partida; as cartas ficam congeladas nela.
      const g = newGame([decks[0].cards, decks[1].cards], { ...decks[0].defs, ...decks[1].defs });
      const first: Seat = Math.random() < 0.5 ? 0 : 1;
      g.active = first;
      g.log.unshift(`Sorteio: o Jogador ${first + 1} começa.`);
      const { init, dyn } = splitGame(g);
      sock.emit("game:start", { init, dyn });
    };
    sock.on("connect", onConnect); sock.on("disconnect", onDisc); sock.on("room:update", onUpdate);
    sock.on("game:state", onState); sock.on("game:dyn", onDyn); sock.on("room:ready", onReady);
    if (sock.connected) resume();
    return () => {
      sock.off("connect", onConnect); sock.off("disconnect", onDisc); sock.off("room:update", onUpdate);
      sock.off("game:state", onState); sock.off("game:dyn", onDyn); sock.off("room:ready", onReady);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosenPack = () => packDeck(options.find((o) => o.key === deckKey) ?? options[0], byId);
  const enter = (ev: "room:create" | "room:join") => {
    setMsg(null);
    const payload = { name, deck: chosenPack(), code: code.trim().toUpperCase() };
    sock.emit(ev, payload, (res: { ok: boolean; error?: string; code?: string; token?: string; seat?: Seat }) => {
      if (!res?.ok) return setMsg(res?.error || "Não foi possível entrar.");
      initRef.current = null; setGame(null);
      setSession({ code: res.code!, token: res.token!, seat: res.seat! });
    });
  };

  const restore = () => {
    const s = sessionRef.current;
    if (!s) return;
    let b: { init: Init; dyn: Dyn; version: number } | null = null;
    try { b = JSON.parse(localStorage.getItem(bkey(s.code)) || "null"); } catch { /* ignora */ }
    if (!b) return setMsg("Não há cópia local desta partida para restaurar.");
    sock.emit("room:restore", { ...s, name: nameRef.current, ...b }, (res: { ok: boolean; error?: string }) => {
      if (res?.ok) { setLost(false); setMsg(null); } else setMsg(res?.error || "Não foi possível restaurar a sala.");
    });
  };

  const leave = () => {
    const s = sessionRef.current;
    if (s) { try { localStorage.removeItem(bkey(s.code)); } catch { /* ok */ } sock.emit("room:leave"); }
    setSession(null); setGame(null); setInfo(null); setLost(false); initRef.current = null;
  };

  const send = (g: Game) => {
    if (!sock.connected) { setMsg("Sem conexão com o servidor. Aguarde a reconexão para continuar jogando."); return; }
    const { dyn } = splitGame(g);
    const base = verRef.current;
    verRef.current = base + 1;
    setGame(g); setMsg(null); backup(dyn);
    sock.emit("game:update", { base, dyn });
  };

  const link = session ? `${location.origin}/salas?sala=${session.code}` : "";
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setMsg("Copie o link manualmente."); } };

  if (session && game && info)
    return (
      <>
        {!conn && <p className="warn" role="alert">Conexão perdida. Tentando reconectar…</p>}
        <Table game={game} setGame={send} onExit={leave} fixedSeat={session.seat} names={[info.names[0] || "Jogador 1", info.names[1] || "Jogador 2"]} notice={msg} />
      </>
    );

  if (session)
    return (
      <section className="stub">
        <h1>Sala {session.code}</h1>
        {!conn && <p className="warn" role="alert">Conexão perdida. Tentando reconectar…</p>}
        {lost ? (
          <>
            <p className="lead">O servidor não tem mais esta sala (ele pode ter reiniciado).</p>
            {hasBackup(session.code) ? <p>Há uma cópia da partida neste navegador. Restaure a sala e peça ao outro jogador para tentar entrar de novo.</p> : <p>Não há partida salva para restaurar. Crie uma nova sala.</p>}
            <div className="row">
              {hasBackup(session.code) && <button className="btn" onClick={restore}>Restaurar sala</button>}
              <button className="who" onClick={resume}>Tentar de novo</button>
              <button className="who" onClick={leave}>Sair</button>
            </div>
          </>
        ) : (
          <>
            <p className="code">{session.code}</p>
            {session.seat === 0 && <p>Envie este link ao outro jogador:</p>}
            {session.seat === 0 && <div className="row"><input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Link de convite" /><button className="btn" onClick={copy}>{copied ? "Copiado" : "Copiar link"}</button></div>}
            <ul className="rl">
              {[0, 1].map((i) => <li key={i}>Jogador {i + 1}: {info?.names[i] ?? "aguardando…"} {info?.connected[i] ? "(conectado)" : info?.names[i] ? "(desconectado)" : ""}</li>)}
            </ul>
            <p className="hint">{info?.decksReady ? "Preparando a partida…" : "A partida começa quando o segundo jogador entrar."}</p>
            <button className="who" onClick={leave}>Sair da sala</button>
          </>
        )}
        {msg && <p className="error" role="alert">{msg}</p>}
      </section>
    );

  return (
    <section className="stub">
      <h1>Salas</h1>
      {!name && <p className="error">Escolha seu nome na <Link to="/">tela inicial</Link> antes de criar ou entrar em uma sala.</p>}
      {!conn && <p className="warn">Conectando ao servidor…</p>}
      {error && <p className="error">{error}</p>}
      <div className="form">
        <label>Seu deck
          <select value={deckKey} onChange={(e) => setDeckKey(e.target.value)}>{options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select>
        </label>
        <button className="btn" disabled={!name || !conn || byId.size === 0} onClick={() => enter("room:create")}>Criar sala</button>
        <label>Entrar com um código
          <input value={code} maxLength={5} placeholder="Ex.: K7M2Q" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button className="who" disabled={!name || !conn || code.trim().length < 5 || byId.size === 0} onClick={() => enter("room:join")}>Entrar na sala</button>
        {msg && <p className="error" role="alert">{msg}</p>}
      </div>
      <p className="hint">Quer só testar sozinho? <Link to="/mesa">Abra a mesa de testes</Link>.</p>
    </section>
  );
}
