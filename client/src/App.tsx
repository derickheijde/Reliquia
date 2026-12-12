import { useState, type FormEvent } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import Library from "./Library";
import Decks from "./Decks";
import Mesa from "./Mesa";
import Salas from "./Salas";
import DeckBuilder from "./DeckBuilder";
import DeckImport from "./DeckImport";
import Admin from "./Admin";
import { loadName, saveName, validateName } from "./player";

const ATTACK = [0, 45, 315];
const PLACE = [180, 225];
const ALL = [0, 45, 90, 135, 180, 225, 270, 315];

function Star({ size = 320 }: { size?: number }) {
  const color = (a: number) =>
    ATTACK.includes(a) ? "var(--red)" : PLACE.includes(a) ? "var(--sky)" : "var(--line)";
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="Estrela de oito direções com setas de ataque vermelhas e de posicionamento azuis">
      <circle cx="100" cy="100" r="14" fill="var(--gold)" />
      {ALL.map((a) => (
        <g key={a} transform={`rotate(${a} 100 100)`} stroke={color(a)} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M100 86 V26" />
          <path d="M88 40 L100 24 L112 40" />
        </g>
      ))}
    </svg>
  );
}

function NameForm({ onSave, initial = "" }: { onSave: (n: string) => void; initial?: string }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateName(value);
    if (err) return setError(err);
    onSave(value.trim());
  };
  return (
    <form className="name-form" onSubmit={submit}>
      <label htmlFor="nome">Seu nome de jogador</label>
      <div className="row">
        <input id="nome" value={value} onChange={(e) => setValue(e.target.value)} maxLength={20} autoComplete="off" autoFocus />
        <button className="btn" type="submit">Salvar nome</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="hint">O nome fica salvo só neste navegador. Não há cadastro.</p>
    </form>
  );
}

const AREAS = [
  { to: "/biblioteca", title: "Biblioteca", text: "Consulte todas as cartas oficiais." },
  { to: "/decks", title: "Decks", text: "Monte decks de 50 cartas, até 4 cópias de cada." },
  { to: "/salas", title: "Salas", text: "Crie uma sala ou entre com um código." },
];

function Home({ name, onName }: { name: string | null; onName: (n: string) => void }) {
  return (
    <section className="hero">
      <div>
        <h1>Relíquia</h1>
        <p className="lead">Um card game de estratégia em tabuleiro. Duas pessoas, uma mesa virtual, regras jogadas à mão.</p>
        {name === null ? (
          <NameForm onSave={onName} />
        ) : (
          <>
            <p className="welcome">Bem-vindo de volta, <strong>{name}</strong>.</p>
            <ul className="areas">
              {AREAS.map((a) => (
                <li key={a.to}>
                  <Link to={a.to}>
                    <span className="areas-title">{a.title}</span>
                    <span>{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="hero-star"><img className="hero-back" src="/cards/back.webp" alt="Verso das cartas de Relíquia" /></div>
    </section>
  );
}

function Stub({ title, stage, text }: { title: string; stage: number; text: string }) {
  return (
    <section className="stub">
      <h1>{title}</h1>
      <p className="lead">{text}</p>
      <p className="hint">Esta área será construída na Etapa {stage}.</p>
    </section>
  );
}

export default function App() {
  const [name, setName] = useState<string | null>(loadName());
  const [editing, setEditing] = useState(false);
  const save = (n: string) => {
    saveName(n);
    setName(n);
    setEditing(false);
  };
  return (
    <>
      <header className="top">
        <Link to="/" className="brand"><img src="/cards/logo.png" width={32} height={32} alt="" /><span>Relíquia</span></Link>
        <nav aria-label="Principal">
          {AREAS.map((a) => <NavLink key={a.to} to={a.to}>{a.title}</NavLink>)}
        </nav>
        {name !== null && (
          <button className="who" onClick={() => setEditing(true)} title="Alterar nome">{name}</button>
        )}
      </header>
      <main>
        {editing ? (
          <section className="stub">
            <h1>Alterar nome</h1>
            <NameForm onSave={save} initial={name ?? ""} />
          </section>
        ) : (
          <Routes>
            <Route path="/" element={<Home name={name} onName={save} />} />
            <Route path="/biblioteca" element={<Library />} />
            <Route path="/decks" element={<Decks />} />
            <Route path="/decks/importar" element={<DeckImport />} />
            <Route path="/decks/:id" element={<DeckBuilder />} />
            <Route path="/salas" element={<Salas name={name} />} />
            <Route path="/mesa" element={<Mesa />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Stub title="Página não encontrada" stage={2} text="Use o menu para voltar a uma área do site." />} />
          </Routes>
        )}
      </main>
      <footer className="foot">
        <Link to="/admin">Administração</Link>
      </footer>
    </>
  );
}
