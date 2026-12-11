import crypto from "node:crypto";

const rooms = new Map();
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => {
  for (;;) {
    let c = "";
    for (let i = 0; i < 5; i++) c += ALPHA[crypto.randomInt(ALPHA.length)];
    if (!rooms.has(c)) return c;
  }
};
const cleanName = (n) => (typeof n === "string" ? n.trim().slice(0, 20) : "");
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const okDeck = (d) => isObj(d) && isObj(d.cards) && isObj(d.defs) && JSON.stringify(d).length < 2_000_000;
const pub = (r) => ({
  code: r.code,
  names: r.seats.map((s) => s?.name ?? null),
  connected: r.seats.map((s) => !!s?.sid),
  hasGame: !!r.init,
  decksReady: r.seats.every((s) => s?.deck),
});

export function setupRooms(io) {
  const publish = (r) => io.to(r.code).emit("room:update", pub(r));
  const maybeReady = (r) => {
    const host = r.seats[0];
    if (!r.init && host?.sid && r.seats.every((s) => s?.deck))
      io.to(host.sid).emit("room:ready", { decks: [r.seats[0].deck, r.seats[1].deck] });
  };
  function attach(socket, r, seat, name) {
    const s = r.seats[seat];
    s.sid = socket.id;
    if (name) s.name = name;
    socket.join(r.code);
    socket.data = { code: r.code, seat };
    r.touched = Date.now();
    publish(r);
    if (r.init) socket.emit("game:state", { init: r.init, dyn: r.dyn, version: r.version });
    else maybeReady(r);
  }
  function claim(socket, r, p, cb) {
    const seat = p?.seat;
    const s = seat === 0 || seat === 1 ? r.seats[seat] : null;
    if (!s || typeof p.token !== "string" || !(s.token === p.token || (s.token === null && r.restored)))
      return cb?.({ ok: false, error: "Acesso negado a esta sala." });
    if (s.token === null) s.token = p.token;
    attach(socket, r, seat, cleanName(p.name));
    cb?.({ ok: true });
  }

  io.on("connection", (socket) => {
    const room = () => rooms.get(socket.data?.code);
    const detach = () => {
      const r = room();
      const s = r?.seats[socket.data.seat];
      if (r && s && s.sid === socket.id) { s.sid = null; publish(r); }
    };

    socket.on("room:create", (p, cb) => {
      const name = cleanName(p?.name);
      if (!name || !okDeck(p?.deck)) return cb?.({ ok: false, error: "Dados inválidos." });
      const code = newCode(), token = crypto.randomBytes(16).toString("hex");
      const r = { code, seats: [{ token, name, sid: null, deck: p.deck }, null], init: null, dyn: null, version: 0, restored: false, touched: Date.now() };
      rooms.set(code, r);
      attach(socket, r, 0);
      cb?.({ ok: true, code, token, seat: 0 });
    });

    socket.on("room:join", (p, cb) => {
      const r = rooms.get(String(p?.code || "").trim().toUpperCase());
      const name = cleanName(p?.name);
      if (!r) return cb?.({ ok: false, error: "Sala não encontrada." });
      if (r.seats[1]) return cb?.({ ok: false, error: "A sala já está cheia." });
      if (!name || !okDeck(p?.deck)) return cb?.({ ok: false, error: "Dados inválidos." });
      const token = crypto.randomBytes(16).toString("hex");
      r.seats[1] = { token, name, sid: null, deck: p.deck };
      attach(socket, r, 1);
      cb?.({ ok: true, code: r.code, token, seat: 1 });
    });

    socket.on("room:resume", (p, cb) => {
      const r = rooms.get(String(p?.code || "").toUpperCase());
      if (!r) return cb?.({ ok: false, error: "not_found" });
      claim(socket, r, p, cb);
    });

    // Recria a sala a partir da cópia guardada no navegador (servidor reiniciado)
    socket.on("room:restore", (p, cb) => {
      const code = String(p?.code || "").toUpperCase();
      let r = rooms.get(code);
      if (!r) {
        const seat = p?.seat;
        if ((seat !== 0 && seat !== 1) || !isObj(p.init) || !isObj(p.dyn) || typeof p.token !== "string")
          return cb?.({ ok: false, error: "Cópia local inválida." });
        r = { code, seats: [null, null], init: p.init, dyn: p.dyn, version: Number(p.version) || 1, restored: true, touched: Date.now() };
        r.seats[seat] = { token: p.token, name: cleanName(p.name) || `Jogador ${seat + 1}`, sid: null, deck: true };
        r.seats[1 - seat] = { token: null, name: `Jogador ${2 - seat}`, sid: null, deck: true };
        rooms.set(code, r);
      }
      claim(socket, r, p, cb);
    });

    socket.on("game:start", (p, cb) => {
      const r = room();
      if (!r || socket.data.seat !== 0 || r.init || !r.seats.every((s) => s?.deck) || !isObj(p?.init) || !isObj(p?.dyn))
        return cb?.({ ok: false });
      r.init = p.init; r.dyn = p.dyn; r.version = 1; r.touched = Date.now();
      io.to(r.code).emit("game:state", { init: r.init, dyn: r.dyn, version: 1 });
      publish(r);
      cb?.({ ok: true });
    });

    // Retransmissão: aceita a jogada se partiu da versão atual; senão devolve o estado oficial
    socket.on("game:update", (p) => {
      const r = room();
      if (!r || !r.init || !isObj(p?.dyn)) return;
      if (p.base !== r.version) return socket.emit("game:state", { dyn: r.dyn, version: r.version, rejected: true });
      r.version += 1; r.dyn = p.dyn; r.touched = Date.now();
      socket.to(r.code).emit("game:dyn", { dyn: r.dyn, version: r.version });
    });

    socket.on("room:leave", () => { detach(); if (socket.data?.code) socket.leave(socket.data.code); socket.data = {}; });
    socket.on("disconnect", detach);
  });

  setInterval(() => {
    for (const [c, r] of rooms) if (Date.now() - r.touched > 12 * 3600_000) rooms.delete(c);
  }, 600_000).unref();
}
