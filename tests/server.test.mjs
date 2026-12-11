import test from "node:test";
import assert from "node:assert/strict";
import { io } from "socket.io-client";

Object.assign(process.env, { ADMIN_PASSWORD: "senha-teste", SESSION_SECRET: "segredo", GITHUB_TOKEN: "x", GITHUB_OWNER: "o", GITHUB_REPO: "r", PORT: "3111" });

// GitHub falso, em memória
const real = globalThis.fetch;
const files = new Map();
let n = 1;
globalThis.fetch = async (url, init = {}) => {
  const m = String(url).match(/^https:\/\/api\.github\.com\/repos\/o\/r\/contents\/([^?]+)/);
  if (!m) return real(url, init);
  const path = decodeURIComponent(m[1]), method = (init.method || "GET").toUpperCase(), h = init.headers || {}, f = files.get(path);
  if (method === "GET") {
    if (!f) return new Response("{}", { status: 404 });
    const etag = `"${f.sha}"`;
    if (h["If-None-Match"] === etag) return new Response(null, { status: 304 });
    if (String(h.Accept).includes("raw")) return new Response(f.buf.toString("utf8"), { headers: { etag } });
    return Response.json({ sha: f.sha, content: f.buf.toString("base64") }, { headers: { etag } });
  }
  const body = JSON.parse(init.body);
  if (method === "PUT") {
    if ((f && body.sha !== f.sha) || (!f && body.sha)) return new Response("{}", { status: 409 });
    files.set(path, { buf: Buffer.from(body.content, "base64"), sha: `s${n++}` });
    return Response.json({ ok: true });
  }
  if (method === "DELETE") {
    if (!f || body.sha !== f.sha) return new Response("{}", { status: 409 });
    files.delete(path);
    return Response.json({ ok: true });
  }
  return new Response("{}", { status: 400 });
};

await import("../server/index.js");
const B = "http://localhost:3111";
let cookie = "";
const api = (p, o = {}) => real(B + p, { method: o.method || "GET", headers: { "Content-Type": "application/json", Cookie: o.cookie ?? cookie }, body: o.body ? JSON.stringify(o.body) : undefined });
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const unit = (o = {}) => ({ category: "unit", name: "Guerreiro", serial: "001", effect: "Efeito.", subtypes: ["Humano", "humano"], attack: 3, health: 4, attackArrows: ["N", "X"], placeArrows: ["E"], range: "melee", ...o });

test("admin: sem login não publica", async () => {
  assert.equal((await api("/api/admin/cards", { method: "POST", body: { card: unit(), isNew: true } })).status, 401);
  assert.equal((await api("/api/admin/session")).status, 200);
  assert.equal((await (await api("/api/admin/session")).json()).admin, false);
});
test("admin: login correto e cookie HttpOnly", async () => {
  const r = await api("/api/admin/login", { method: "POST", body: { password: "senha-teste" } });
  assert.equal(r.status, 200);
  const sc = r.headers.get("set-cookie");
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/);
  cookie = sc.split(";")[0];
  assert.equal((await (await api("/api/admin/session")).json()).admin, true);
});
test("admin: cadastro, validação, duplicidade, edição e exclusão", async () => {
  const pub = (card, isNew = true, image = { name: "a.png", data: PNG }) => api("/api/admin/cards", { method: "POST", body: { card, isNew, image } });
  let r = await pub(unit());
  assert.equal(r.status, 200, await r.clone().text());
  let j = await r.json();
  assert.equal(j.card.id, "uni-001"); assert.deepEqual(j.card.subtypes, ["Humano"]); assert.deepEqual(j.card.attackArrows, ["N"]);
  assert.match(j.card.image, /^images\/units\/uni-001-[0-9a-f]{8}\.png$/);
  assert.ok(files.has("cards/units/uni-001.json") && files.has(j.card.image) && files.has("index.json"));
  assert.equal((await pub(unit())).status, 409);
  assert.equal((await pub(unit({ serial: "002", name: "" }))).status, 400);
  assert.equal((await pub(unit({ serial: "003" }), true, { name: "a.txt", data: Buffer.from("texto qualquer").toString("base64") })).status, 400);
  assert.equal((await pub(unit({ serial: "004" }), true, null)).status, 400);
  assert.equal((await pub({ category: "field", name: "Campo", serial: "005", effect: "x", arrows: { up: false, down: false } })).status, 400);
  r = await pub({ category: "protagonist", name: "Heroi", serial: "006", effect: "x", attack: 1, health: 2, unlimited: true });
  assert.equal(r.status, 200); j = await r.json();
  assert.ok(files.has("cards/protagonists/pro-006.json")); assert.equal(j.card.unlimited, undefined); // Protagonista nunca é ilimitado
  r = await pub({ category: "ability", name: "Raio", serial: "007", effect: "x", unlimited: true });
  assert.equal((await r.json()).card.unlimited, true);
  r = await pub(unit({ effect: "Novo efeito." }), false, null);
  j = await r.json(); assert.equal(r.status, 200); assert.equal(j.card.rev, 2); assert.match(j.card.image, /uni-001-/);
  assert.equal((await pub(unit({ serial: "099" }), false, null)).status, 404);
  r = await api("/api/cards"); j = await r.json();
  assert.equal(j.cards.length, 3); assert.match(j.cards.find((c) => c.id === "uni-001").imageUrl, /raw\.githubusercontent\.com\/o\/r\/main\/images\/units\//);
  r = await api("/api/admin/cards/uni-001", { method: "DELETE" });
  assert.equal(r.status, 200);
  assert.ok(!files.has("cards/units/uni-001.json"));
  assert.equal((await (await api("/api/cards")).json()).cards.length, 2);
});
test("admin: bloqueio após 5 senhas erradas", async () => {
  let last = 0;
  for (let i = 0; i < 6; i++) last = (await api("/api/admin/login", { method: "POST", body: { password: "errada" }, cookie: "" })).status;
  assert.equal(last, 429);
});

const connect = () => io(B, { transports: ["websocket"], forceNew: true });
const emit = (s, ev, p) => new Promise((res) => s.emit(ev, p, res));
const once = (s, ev) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`timeout ${ev}`)), 3000); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
const pack = { cards: { c1: 4 }, defs: { c1: { id: "c1", name: "X" } } };

test("salas: criar, entrar, iniciar, sincronizar, conflito, reconectar", async () => {
  const a = connect(), b = connect();
  const created = await emit(a, "room:create", { name: "Ana", deck: pack });
  assert.ok(created.ok); assert.match(created.code, /^[A-Z2-9]{5}$/);
  const ready = once(a, "room:ready");
  const joined = await emit(b, "room:join", { code: created.code.toLowerCase(), name: "Bia", deck: pack });
  assert.ok(joined.ok); assert.equal(joined.seat, 1);
  assert.equal((await ready).decks.length, 2);
  assert.equal((await emit(connect(), "room:join", { code: created.code, name: "C", deck: pack })).ok, false); // sala cheia
  assert.equal((await emit(connect(), "room:join", { code: "AAAAA", name: "C", deck: pack })).error, "Sala não encontrada.");
  const sa = once(a, "game:state"), sb = once(b, "game:state");
  assert.equal((await emit(b, "game:start", { init: {}, dyn: {} })).ok, false); // só o criador inicia
  await emit(a, "game:start", { init: { defs: {} }, dyn: { turn: 1 } });
  assert.equal((await sa).version, 1); assert.equal((await sb).version, 1);
  const d = once(b, "game:dyn"); a.emit("game:update", { base: 1, dyn: { turn: 2 } });
  const dd = await d; assert.deepEqual([dd.version, dd.dyn.turn], [2, 2]);
  const rej = once(b, "game:state"); b.emit("game:update", { base: 1, dyn: { turn: 99 } });
  const rr = await rej; assert.equal(rr.rejected, true); assert.equal(rr.dyn.turn, 2);
  b.disconnect();
  const b2 = connect(), st = once(b2, "game:state");
  assert.ok((await emit(b2, "room:resume", { code: created.code, token: joined.token, seat: 1, name: "Bia" })).ok);
  assert.equal((await st).version, 2);
  assert.equal((await emit(connect(), "room:resume", { code: created.code, token: "errado", seat: 1 })).ok, false);
});
test("salas: restaurar após reinício do servidor", async () => {
  const x = connect();
  const r = await emit(x, "room:restore", { code: "ZZZZZ", token: "t1", seat: 0, name: "Ana", init: { defs: {} }, dyn: { turn: 5 }, version: 7 });
  assert.ok(r.ok);
  const y = connect(), st = once(y, "game:state");
  assert.ok((await emit(y, "room:resume", { code: "ZZZZZ", token: "t2", seat: 1, name: "Bia" })).ok); // o outro jogador assume o assento
  assert.deepEqual([(await st).version, (await st).dyn.turn], [7, 5]);
  assert.equal((await emit(connect(), "room:resume", { code: "ZZZZZ", token: "t3", seat: 1 })).ok, false);
  assert.equal((await emit(connect(), "room:restore", { code: "YYYYY", token: "t", seat: 3, init: {}, dyn: {} })).ok, false);
});
test.after(() => setTimeout(() => process.exit(0), 50));
