// Cloudflare Worker in front of the static site. It adds what static files cannot: the page as
// markdown for clients that ask for it (the HTML is rendered by script, so agents otherwise see an
// empty shell), discovery Link headers on the home page, and content types for the .well-known files.
type Env = { ASSETS: { fetch: (req: Request | URL | string) => Promise<Response> } };
const LINKS = ['</.well-known/api-catalog>; rel="api-catalog"', '</openapi.json>; rel="service-desc"', '</.well-known/agent-skills/suffragium/SKILL.md>; rel="service-doc"', '</sitemap.xml>; rel="sitemap"'].join(", ");
const TYPES: Record<string, string> = { "/.well-known/api-catalog": "application/linkset+json", "/.well-known/ai-catalog.json": "application/json" };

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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/" && (req.headers.get("accept") ?? "").includes("text/markdown")) {
      const key = url.searchParams.get("system") ?? "index"; // only ever a file name: letters and digits
      const md = /^[A-Za-z0-9]+$/.test(key) ? await env.ASSETS.fetch(new URL(`/md/${key}.md`, url)) : null;
      if (md?.ok) { const text = await md.text();
        return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8", vary: "Accept", link: LINKS, "x-markdown-tokens": String(Math.ceil(text.length / 4)) } }); }
    }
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
