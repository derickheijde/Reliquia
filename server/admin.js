import { Router } from "express";
import crypto from "node:crypto";
import { CATS, cleanCard, sniffImage } from "./cards.js";
import { configured, getFile, putFile, delFile, invalidate } from "./github.js";

const router = Router();
const SECRET = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
const hash = (s) => crypto.createHash("sha256").update(s).digest();
const hmac = (s) => crypto.createHmac("sha256", SECRET).update(s).digest("hex");
const COOKIE = "rel_admin";
const TTL = 12 * 3600;

function readCookie(req) {
  const m = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  return m ? m.slice(COOKIE.length + 1) : "";
}
function validSession(req) {
  const [exp, sig] = readCookie(req).split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const good = hmac(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
const guard = (req, res, next) => (validSession(req) ? next() : res.status(401).json({ error: "Faça login." }));

const attempts = new Map();
router.post("/login", (req, res) => {
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: "ADMIN_PASSWORD não configurada." });
  const now = Date.now();
  const rec = (attempts.get(req.ip) || []).filter((t) => now - t < 15 * 60_000);
  if (rec.length >= 5) return res.status(429).json({ error: "Muitas tentativas. Aguarde 15 minutos." });
  const ok = crypto.timingSafeEqual(hash(String(req.body?.password ?? "")), hash(process.env.ADMIN_PASSWORD));
  if (!ok) {
    attempts.set(req.ip, [...rec, now]);
    return res.status(401).json({ error: "Senha incorreta." });
  }
  const exp = String(Math.floor(now / 1000) + TTL);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${exp}.${hmac(exp)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${TTL}${secure}`);
  res.json({ ok: true });
});
router.post("/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Path=/; Max-Age=0`);
  res.json({ ok: true });
});
router.get("/session", (req, res) => res.json({ admin: validSession(req), configured: configured() }));

async function loadIndex() {
  const f = await getFile("index.json");
  return { sha: f?.sha, data: f ? JSON.parse(f.text) : { version: 0, cards: [] } };
}
const saveIndex = (idx) => {
  idx.data.version = Date.now();
  return putFile("index.json", Buffer.from(JSON.stringify(idx.data, null, 2)), "Atualiza catálogo", idx.sha);
};

router.post("/cards", guard, async (req, res) => {
  try {
    if (!configured()) return res.status(503).json({ error: "GitHub não configurado no servidor." });
    const { card, errors } = cleanCard(req.body?.card);
    const isNew = !!req.body?.isNew;
    if (errors.length) return res.status(400).json({ errors });
    const idx = await loadIndex();
    const pos = idx.data.cards.findIndex((c) => c.id === card.id);
    if (isNew && pos >= 0) return res.status(409).json({ error: `Já existe uma carta com o número de série ${card.serial} nesta categoria.` });
    if (!isNew && pos < 0) return res.status(404).json({ error: "Carta não encontrada." });
    const old = pos >= 0 ? idx.data.cards[pos] : null;
    const dir = CATS[card.category].dir;

    card.image = old?.image;
    let oldImage = null;
    const img = req.body?.image;
    if (img?.data) {
      const buf = Buffer.from(img.data, "base64");
      const s = sniffImage(buf);
      if (s.error) return res.status(400).json({ error: s.error });
      const tag = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
      oldImage = old?.image;
      card.image = `images/${dir}/${card.id}-${tag}.${s.ext}`;
      await putFile(card.image, buf, `Imagem de ${card.id}`);
    }
    if (!card.image) return res.status(400).json({ error: "Envie a imagem da carta." });

    card.rev = (old?.rev || 0) + 1;
    card.updatedAt = new Date().toISOString();
    const path = `cards/${dir}/${card.id}.json`;
    const existing = await getFile(path);
    await putFile(path, Buffer.from(JSON.stringify(card, null, 2)), `${isNew ? "Cria" : "Edita"} ${card.id}`, existing?.sha);
    if (pos >= 0) idx.data.cards[pos] = card;
    else idx.data.cards.push(card);
    await saveIndex(idx);
    if (oldImage && oldImage !== card.image) await delFile(oldImage, `Remove imagem antiga de ${card.id}`).catch(() => {});
    invalidate();
    res.json({ ok: true, card });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/cards/:id", guard, async (req, res) => {
  try {
    const idx = await loadIndex();
    const pos = idx.data.cards.findIndex((c) => c.id === req.params.id);
    if (pos < 0) return res.status(404).json({ error: "Carta não encontrada." });
    const [card] = idx.data.cards.splice(pos, 1);
    await saveIndex(idx);
    await delFile(`cards/${CATS[card.category].dir}/${card.id}.json`, `Remove ${card.id}`);
    await delFile(card.image, `Remove imagem de ${card.id}`).catch(() => {});
    invalidate();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
