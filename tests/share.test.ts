import test from "node:test";
import assert from "node:assert/strict";
import { decodeDeck, encodeDeck, extractCode } from "../client/src/deckShare";
import { sortCards, type Card } from "../client/src/cards";

test("deck compartilhado: ida e volta por código e por link", async () => {
  const cards: Record<string, number> = { "uni-000-01": 4, "hab-000-12": 3, "pro-000-02": 1 };
  const code = await encodeDeck("Meu Deck ✨", cards);
  assert.match(code, /^RL1-[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeDeck(code), { name: "Meu Deck ✨", cards });
  assert.deepEqual((await decodeDeck(`https://site.onrender.com/decks/importar?d=${code}`)).cards, cards);
  assert.deepEqual((await decodeDeck(`  ${code.slice(0, 20)}\n${code.slice(20)}  `)).cards, cards); // quebras de linha ao colar
  assert.equal(extractCode(`https://x.com/decks/importar?d=${code}`), code);
});
test("deck de 50 cartas gera código curto", async () => {
  const cards: Record<string, number> = {};
  for (let i = 0; i < 13; i++) cards[`uni-000-${String(i).padStart(2, "0")}`] = i === 12 ? 2 : 4;
  assert.ok((await encodeDeck("D", cards)).length < 400);
});
test("códigos inválidos são recusados", async () => {
  const code = await encodeDeck("X", { "uni-1": 2 });
  for (const bad of ["", "abc", "RL1-", "RL1-@@@", code.slice(0, -4), "RL1-" + "A".repeat(30000)]) await assert.rejects(() => decodeDeck(bad), /inválido|corrompido/);
  const evil = await encodeDeck("X", JSON.parse('{"__proto__":2,"uni-1":1}')); // "__proto__" como chave própria
  await assert.rejects(() => decodeDeck(evil), /cartas inválidas/);
  const big = await encodeDeck("X", { "uni-1": 500 });
  await assert.rejects(() => decodeDeck(big), /cartas inválidas/);
});
const C = (name: string, serial: string, category: Card["category"]) => ({ id: serial + name, name, serial, category, effect: "x" }) as Card;
test("ordenação: nome (0-9, A-Z), número de série e tipo", () => {
  const list = [C("b", "000-10", "field"), C("10", "000-2", "unit"), C("2", "000-01", "protagonist"), C("A", "000-3", "ability"), C("9", "000-4", "relic")];
  assert.deepEqual(sortCards(list, "name-asc").map((c) => c.name), ["2", "9", "10", "A", "b"]);
  assert.deepEqual(sortCards(list, "name-desc").map((c) => c.name), ["b", "A", "10", "9", "2"]);
  assert.deepEqual(sortCards(list, "serial-asc").map((c) => c.serial), ["000-01", "000-2", "000-3", "000-4", "000-10"]);
  assert.deepEqual(sortCards(list, "serial-desc").map((c) => c.serial), ["000-10", "000-4", "000-3", "000-2", "000-01"]);
  assert.deepEqual(sortCards(list, "type").map((c) => c.category), ["protagonist", "unit", "ability", "relic", "field"]);
  assert.equal(list[0].name, "b"); // não altera a lista original
});
