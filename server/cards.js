export const CATS = {
  unit: { dir: "units", prefix: "uni" },
  protagonist: { dir: "protagonists", prefix: "pro" },
  ability: { dir: "abilities", prefix: "hab" },
  relic: { dir: "relics", prefix: "rel" },
  field: { dir: "fields", prefix: "cam" },
};
export const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

const int = (v) => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : null);
const dirs = (v) => (Array.isArray(v) ? [...new Set(v)].filter((d) => DIRS.includes(d)) : []);

export function cleanCard(b = {}) {
  const errors = [];
  const cat = b.category;
  if (!CATS[cat]) return { errors: ["Categoria inválida."] };
  const name = String(b.name ?? "").trim();
  const serial = String(b.serial ?? "").trim();
  const effect = String(b.effect ?? "").trim();
  if (!name || name.length > 60) errors.push("Informe o nome (até 60 caracteres).");
  if (!/^[A-Za-z0-9-]{1,20}$/.test(serial)) errors.push("Número de série: use letras, números e hífen (até 20).");
  if (!effect || effect.length > 800) errors.push("Informe o efeito (até 800 caracteres).");
  const subtypes = [];
  for (const s of Array.isArray(b.subtypes) ? b.subtypes : []) {
    const t = String(s).trim();
    if (t && !subtypes.some((x) => x.toLowerCase() === t.toLowerCase())) subtypes.push(t);
  }
  if (subtypes.length > 8 || subtypes.some((s) => s.length > 30)) errors.push("Subtipos: até 8, com até 30 caracteres cada.");
  const card = { id: `${CATS[cat].prefix}-${serial.toLowerCase()}`, category: cat, name, serial, subtypes, effect };
  if (b.unlimited && cat !== "protagonist") card.unlimited = true;
  if (cat === "unit" || cat === "protagonist") {
    const attack = int(b.attack), health = int(b.health);
    if (attack === null) errors.push("Ataque: número inteiro de 0 a 999.");
    if (health === null) errors.push("Saúde: número inteiro de 0 a 999.");
    if (b.range && !["melee", "ranged"].includes(b.range)) errors.push("Especialidade inválida.");
    Object.assign(card, { range: b.range || undefined, attack, health, attackArrows: dirs(b.attackArrows), placeArrows: dirs(b.placeArrows) });
  }
  if (cat === "field") {
    card.arrows = { up: !!b.arrows?.up, down: !!b.arrows?.down };
    if (!card.arrows.up && !card.arrows.down) errors.push("Ative pelo menos uma seta do Campo.");
  }
  return { card, errors };
}

export function sniffImage(buf) {
  if (buf.length > 2 * 1024 * 1024) return { error: "A imagem passa de 2 MB." };
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return { ext: "png" };
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { ext: "jpg" };
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return { ext: "webp" };
  return { error: "Formato inválido. Use PNG, JPG ou WEBP." };
}
