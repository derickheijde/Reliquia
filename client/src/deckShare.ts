/** Compartilhar deck por código ou link: o código leva o nome e as cartas (ids e quantidades), comprimidos. */
export const SHARE_PREFIX = "RL1-";
const ID_RE = /^[a-z]{3}-[A-Za-z0-9-]{1,20}$/;

function toB64u(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64u(t: string): Uint8Array {
  const s = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (t.length % 4)) % 4));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const w = stream.writable.getWriter();
  // se o código estiver corrompido, o erro chega pela leitura abaixo; aqui só evitamos rejeições soltas
  w.write(data as unknown as BufferSource).catch(() => {});
  w.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

export async function encodeDeck(name: string, cards: Record<string, number>): Promise<string> {
  const payload = JSON.stringify([name.trim().slice(0, 40), Object.entries(cards).filter(([, q]) => q > 0)]);
  return SHARE_PREFIX + toB64u(await pipe(new TextEncoder().encode(payload), new CompressionStream("deflate-raw")));
}

/** Aceita o código puro ou o link completo. */
export function extractCode(input: string): string {
  let t = input.trim();
  try { t = new URL(t).searchParams.get("d") ?? t; } catch { /* não é link */ }
  const i = t.indexOf(SHARE_PREFIX);
  return (i >= 0 ? t.slice(i) : t).replace(/\s+/g, "");
}

export async function decodeDeck(input: string): Promise<{ name: string; cards: Record<string, number> }> {
  const bad = () => new Error("Código inválido ou corrompido.");
  const code = extractCode(input);
  if (!code.startsWith(SHARE_PREFIX)) throw new Error(`Código inválido: ele deve começar com ${SHARE_PREFIX}`);
  const body = code.slice(SHARE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(body) || body.length > 20000) throw bad();
  let data: unknown;
  try {
    const bytes = await pipe(fromB64u(body), new DecompressionStream("deflate-raw"));
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch { throw bad(); }
  if (!Array.isArray(data) || typeof data[0] !== "string" || !Array.isArray(data[1]) || data[1].length > 200) throw bad();
  const cards: Record<string, number> = {};
  for (const e of data[1]) {
    if (!Array.isArray(e) || typeof e[0] !== "string" || !ID_RE.test(e[0]) || !Number.isInteger(e[1]) || e[1] < 1 || e[1] > 99) throw new Error("O código tem cartas inválidas.");
    cards[e[0]] = (cards[e[0]] ?? 0) + e[1];
  }
  return { name: data[0].replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40), cards };
}
