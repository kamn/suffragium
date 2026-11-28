// Cloudflare Worker in front of the static site. It adds what static files cannot: the page as
// markdown for clients that ask for it (the HTML is rendered by script, so agents otherwise see an
// empty shell), discovery Link headers on the home page, and content types for the .well-known files.
type Env = { ASSETS: { fetch: (req: Request | URL | string) => Promise<Response> } };
const LINKS = ['</.well-known/api-catalog>; rel="api-catalog"', '</openapi.json>; rel="service-desc"', '</.well-known/agent-skills/suffragium/SKILL.md>; rel="service-doc"', '</sitemap.xml>; rel="sitemap"'].join(", ");
const TYPES: Record<string, string> = { "/.well-known/api-catalog": "application/linkset+json", "/.well-known/ai-catalog.json": "application/json", "/.well-known/mcp/server-card.json": "application/json" };

// ponytail: plain word counting over 64 short pages, no stemming or typo tolerance; swap in Cloudflare AI Search if the site grows.
export type Doc = { name: string; url: string; lede: string; text: string };
export function search(docs: Doc[], query: string): string {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 200), terms = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const hits = docs.map((d) => { const name = d.name.toLowerCase(), text = d.text.toLowerCase();
    return { d, score: terms.reduce((s, t) => s + (name.includes(t) ? 50 : 0) + text.split(t).length - 1, 0) }; })
    .filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
  return [`# Search results for: "${q}"`, hits.length ? "Request any result with `Accept: text/markdown` to read the full page as markdown." : "No results.",
    ...hits.map((h) => `## [${h.d.name}](${h.d.url})\n\n${h.d.lede}`)].join("\n\n") + "\n";
}

// ---------- MCP server at /mcp: stateless Streamable HTTP, JSON replies only, three read-only tools over the built files ----------
// ponytail: hand-written JSON-RPC, no sessions, streaming or batches; move to the MCP SDK if tools need any of those.
const text = { type: "object", required: ["query"], properties: { query: { type: "string", description: "Keywords or a question" } } };
export const TOOLS = [
  { name: "list_systems", description: "List every voting system on the site with its key and a one-line summary, as markdown.", inputSchema: { type: "object", properties: {} } },
  { name: "search_systems", description: "Search all voting-system pages and return the best matches as markdown.", inputSchema: text },
  { name: "get_system", description: "Read one voting system's page as markdown: how it counts, implementer decisions, example results, property-test results and code links. Use a key from list_systems, such as irv or schulze.",
    inputSchema: { type: "object", required: ["key"], properties: { key: { type: "string" } } } },
].map((t) => ({ ...t, annotations: { readOnlyHint: true } }));
const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
async function callTool(name: string, args: any, env: Env, url: URL): Promise<string | null> {
  const file = async (path: string) => { const r = await env.ASSETS.fetch(new URL(path, url)); return r.ok ? r.text() : null; };
  if (name === "list_systems") return file("/md/index.md");
  if (name === "search_systems" && typeof args?.query === "string") { const docs = await file("/search.json"); return docs && search(JSON.parse(docs), args.query); }
  if (name === "get_system" && typeof args?.key === "string" && /^[A-Za-z0-9]+$/.test(args.key)) return file(`/md/${args.key}.md`);
  return null;
}
export async function mcp(req: Request, env: Env): Promise<Response> {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id", "access-control-allow-methods": "POST, OPTIONS" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return new Response("POST JSON-RPC here\n", { status: 405, headers: { ...cors, allow: "POST, OPTIONS" } });
  const reply = (id: unknown, body: object) => Response.json({ jsonrpc: "2.0", id, ...body }, { headers: cors });
  let m: any; try { m = await req.json(); } catch { return reply(null, { error: { code: -32700, message: "Parse error" } }); }
  if (!m || typeof m.method !== "string") return reply(m?.id ?? null, { error: { code: -32600, message: "Invalid request" } });
  if (m.id === undefined) return new Response(null, { status: 202, headers: cors }); // a notification
  if (m.method === "initialize") return reply(m.id, { result: { protocolVersion: VERSIONS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONS[0], capabilities: { tools: {} },
    serverInfo: { name: "suffragium", title: "Suffragium voting systems", version: "1.0.0" }, instructions: "Read-only reference on voting systems. Start with list_systems or search_systems, then get_system." } });
  if (m.method === "ping") return reply(m.id, { result: {} });
  if (m.method === "tools/list") return reply(m.id, { result: { tools: TOOLS } });
  if (m.method === "tools/call") { const out = await callTool(m.params?.name, m.params?.arguments, env, new URL(req.url));
    return reply(m.id, { result: out === null ? { isError: true, content: [{ type: "text", text: "Unknown tool, bad arguments or unknown system key. Call list_systems for the keys." }] } : { content: [{ type: "text", text: out }] } }); }
  return reply(m.id, { error: { code: -32601, message: `Method not found: ${m.method}` } });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/" && (req.headers.get("accept") ?? "").includes("text/markdown")) {
      const key = url.searchParams.get("system") ?? "index"; // only ever a file name: letters and digits
      const md = /^[A-Za-z0-9]+$/.test(key) ? await env.ASSETS.fetch(new URL(`/md/${key}.md`, url)) : null;
      if (md?.ok) { const text = await md.text();
        return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8", vary: "Accept", link: LINKS, "x-markdown-tokens": String(Math.ceil(text.length / 4)) } }); }
    }
    if (url.pathname === "/mcp") return mcp(req, env);
    if (url.pathname === "/.well-known/search") { // Search for Agents: the whole site in one request
      const q = url.searchParams.get("q")?.trim(), plain = { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" };
      if (req.method !== "GET" && req.method !== "HEAD") return new Response("Use GET /.well-known/search?q={query}\n", { status: 405, headers: { ...plain, allow: "GET, HEAD" } });
      if (!q) return new Response("Missing query. Use /.well-known/search?q={query}\n", { status: 400, headers: plain });
      const docs = await env.ASSETS.fetch(new URL("/search.json", url));
      if (!docs.ok) return new Response("Search index unavailable\n", { status: 503, headers: { ...plain, "retry-after": "60" } });
      return new Response(search(await docs.json(), q), { headers: { "content-type": "text/markdown; charset=utf-8", "accept-query": "application/x-www-form-urlencoded", "access-control-allow-origin": "*" } });
    }
    const res = await env.ASSETS.fetch(req);
    if (url.pathname !== "/" && !TYPES[url.pathname]) return res;
    const out = new Response(res.body, res);
    if (url.pathname === "/") { out.headers.set("link", LINKS); out.headers.set("vary", "Accept"); }
    else { out.headers.set("content-type", TYPES[url.pathname]); out.headers.set("access-control-allow-origin", "*"); }
    return out;
  },
};
