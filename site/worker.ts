// Cloudflare Worker in front of the static site. It adds what static files cannot: the page as
// markdown for clients that ask for it (the HTML is rendered by script, so agents otherwise see an
// empty shell), discovery Link headers on the home page, and content types for the .well-known files.
type Env = { ASSETS: { fetch: (req: Request | URL | string) => Promise<Response> } };
const LINKS = ['</.well-known/api-catalog>; rel="api-catalog"', '</openapi.json>; rel="service-desc"', '</.well-known/agent-skills/suffragium/SKILL.md>; rel="service-doc"', '</sitemap.xml>; rel="sitemap"'].join(", ");
const TYPES: Record<string, string> = { "/.well-known/api-catalog": "application/linkset+json", "/.well-known/ai-catalog.json": "application/json" };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/" && (req.headers.get("accept") ?? "").includes("text/markdown")) {
      const key = url.searchParams.get("system") ?? "index"; // only ever a file name: letters and digits
      const md = /^[A-Za-z0-9]+$/.test(key) ? await env.ASSETS.fetch(new URL(`/md/${key}.md`, url)) : null;
      if (md?.ok) { const text = await md.text();
        return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8", vary: "Accept", link: LINKS, "x-markdown-tokens": String(Math.ceil(text.length / 4)) } }); }
    }
    const res = await env.ASSETS.fetch(req);
    if (url.pathname !== "/" && !TYPES[url.pathname]) return res;
    const out = new Response(res.body, res);
    if (url.pathname === "/") { out.headers.set("link", LINKS); out.headers.set("vary", "Accept"); }
    else { out.headers.set("content-type", TYPES[url.pathname]); out.headers.set("access-control-allow-origin", "*"); }
    return out;
  },
};
