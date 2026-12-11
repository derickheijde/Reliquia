const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH = "main" } = process.env;
const url = (p) => `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${p}`;
const hdr = (extra = {}) => ({
  Authorization: `Bearer ${GITHUB_TOKEN}`,
  "User-Agent": "reliquia",
  "X-GitHub-Api-Version": "2022-11-28",
  ...extra,
});

export const configured = () => Boolean(GITHUB_TOKEN && GITHUB_OWNER && GITHUB_REPO);
export const rawUrl = (p) => `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${p}`;

export async function getFile(path) {
  const r = await fetch(`${url(path)}?ref=${GITHUB_BRANCH}`, { headers: hdr() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  const j = await r.json();
  return { sha: j.sha, text: Buffer.from(j.content, "base64").toString("utf8") };
}

export async function putFile(path, buffer, message, sha) {
  const r = await fetch(url(path), {
    method: "PUT",
    headers: hdr({ "Content-Type": "application/json" }),
    body: JSON.stringify({ message, content: buffer.toString("base64"), branch: GITHUB_BRANCH, sha }),
  });
  if (!r.ok) throw new Error(`Falha ao gravar ${path} (${r.status})`);
}

export async function delFile(path, message) {
  const f = await getFile(path);
  if (!f) return;
  const r = await fetch(url(path), {
    method: "DELETE",
    headers: hdr({ "Content-Type": "application/json" }),
    body: JSON.stringify({ message, sha: f.sha, branch: GITHUB_BRANCH }),
  });
  if (!r.ok) throw new Error(`Falha ao remover ${path} (${r.status})`);
}

// Catálogo com cache de 60 s e requisição condicional (ETag)
let cache = { at: 0, etag: null, data: { version: 0, cards: [] } };
export const invalidate = () => (cache.at = 0);

export async function getCatalog() {
  if (!configured()) return { configured: false, version: 0, cards: [] };
  if (Date.now() - cache.at < 60_000) return cache.data;
  const extra = { Accept: "application/vnd.github.raw+json" };
  if (cache.etag) extra["If-None-Match"] = cache.etag;
  const r = await fetch(`${url("index.json")}?ref=${GITHUB_BRANCH}`, { headers: hdr(extra) });
  if (r.status === 304) cache.at = Date.now();
  else if (r.ok) {
    const j = JSON.parse(await r.text());
    const cards = (j.cards || []).map((c) => ({ ...c, imageUrl: rawUrl(c.image) }));
    cache = { at: Date.now(), etag: r.headers.get("etag"), data: { configured: true, version: j.version || 0, cards } };
  } else if (r.status !== 404) throw new Error(`GitHub respondeu ${r.status}`);
  else cache.at = Date.now();
  return cache.data;
}
