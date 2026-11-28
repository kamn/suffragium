// Static build of the explainer site for hosting: `bun run site:build` writes site/dist/.
// Set SITE_URL to the address it will be served from (used in the sitemap and discovery files).
// The page and its script are bundled, and the source files the local server serves on demand
// (/source/<module>, /lean/<module>) are copied to those same paths, so no server is needed.
import { rm } from "fs/promises";

const root = `${import.meta.dir}/..`, out = `${import.meta.dir}/dist`;
await rm(out, { recursive: true, force: true });
const built = await Bun.build({ entrypoints: [`${import.meta.dir}/index.html`], outdir: out, minify: true });
if (!built.success) throw new AggregateError(built.logs, "site build failed");

const copy = async (dir: string, ext: string, name: (base: string) => string) => {
  for await (const f of new Bun.Glob(`*${ext}`).scan(`${root}/${dir}`)) await Bun.write(`${out}/${name(f.slice(0, -ext.length))}`, Bun.file(`${root}/${dir}/${f}`));
};
await copy("src/systems", ".ts", (base) => `source/${base}`);
// pages ask for a module by its library name (irv → Irv.lean); the generated counterexample file keeps its own name
await copy("lean/Suffragium", ".lean", (base) => `lean/${base === "Counterexamples" ? base : base[0].toLowerCase() + base.slice(1)}`);

// ---------- for crawlers and agents: markdown pages, robots, sitemap and discovery files ----------
const { CATALOG, CATEGORIES, DECISIONS, BALLOT } = await import("./catalog");
const { presetsFor, run } = await import("./model");
const { propsFor, hunt, canBePartial, plain } = await import("./properties");
const site = (process.env.SITE_URL ?? "https://suffragium.kamn.dev").replace(/\/$/, ""), page = (key: string) => `${site}/?system=${key}`;
const put = (path: string, body: string) => Bun.write(`${out}/${path}`, body);
// Search for Agents: the endpoint (answered by worker.ts from search.json) is advertised in the page head and in each markdown page's front matter
const AGENT = { instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.",
  endpoint: `${site}/.well-known/search?q={query}`, method: "GET", documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/" };
const front = `---\nagent:\n${Object.entries(AGENT).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n\n`, docs: { name: string; url: string; lede: string; text: string }[] = [];
const html = await Bun.file(`${out}/index.html`).text(), metas = Object.entries(AGENT).map(([k, v]) => `<meta name="agent:${k}" content="${v}">`).join("");
if (!html.includes("</head>")) throw new Error("no </head> in the built page");
await put("index.html", html.replace("</head>", `${metas}</head>`));

for (const en of CATALOG) {
  const p = { seats: en.seats ?? 1, seed: 7 }, tries = en.key === "dodgson" ? 15 : 150;
  const props = propsFor(en).map((x) => { let r = hunt(en, x, 0, tries), partial = false; if (!r.counter && canBePartial(en)) { r = hunt(en, x, 0, tries, true); partial = true; }
    return `- **${x.name}.** ${x.says} ${r.counter ? `Breaks${partial ? " once ballots may leave options unranked" : ""}: ${r.counter.why}.` : `Held in every random election tried.`}`; });
  const md = [`# ${en.name}`, en.lede, en.aka ? `Also called ${en.aka}.` : "", `- Ballot: ${BALLOT[en.kind]}\n- Counting cost: ${en.cost}\n- Library module: \`${en.mod}\``,
    `## How it counts`, en.steps.map((x, i) => `${i + 1}. ${x}`).join("\n"),
    `## Decisions the rules leave to you`, en.decisions.map((k) => `- **${DECISIONS[k][0]}.** ${DECISIONS[k][1]}`).join("\n"),
    `## Example elections`, presetsFor(en).map((e) => { try { return `- ${e.name}: ${plain(run(en, e, p))}.`; } catch { return ""; } }).filter(Boolean).join("\n"),
    `## Properties`, `Checked on random elections with the library; failures are shrunk to a small election.`, props.join("\n"),
    `## Code`, `- TypeScript reference implementation: ${site}/source/${en.mod}\n- Lean 4 model and proofs: ${site}/lean/${en.mod}\n- Interactive page (step-by-step count, test vectors, WebMCP tools): ${page(en.key)}`].filter(Boolean).join("\n\n") + "\n";
  await put(`md/${en.key}.md`, front + md); docs.push({ name: en.name, url: page(en.key), lede: en.lede, text: md });
}
await put("search.json", JSON.stringify(docs));
// MCP Server Card (SEP-1649) for the server worker.ts answers at /mcp
const { TOOLS } = await import("./worker");
await put(".well-known/mcp/server-card.json", JSON.stringify({ serverInfo: { name: "suffragium", title: "Suffragium voting systems", version: "1.0.0" },
  description: "Read-only reference on voting systems: list, search and read each system's page as markdown.", transport: { type: "streamable-http", endpoint: `${site}/mcp` },
  capabilities: { tools: { listChanged: false } }, authentication: { required: false }, tools: TOOLS }, null, 2));
await put("md/index.md", front + [`# Suffragium`, `${CATALOG.length} voting systems, one page each: what it is, how it counts, the decisions an implementer has to make, property-test results, and a TypeScript implementation with a Lean model. Request any page with \`Accept: text/markdown\` to get it as markdown.`,
  ...CATEGORIES.map((cat) => `## ${cat}\n\n` + CATALOG.filter((e) => e.cat === cat).map((e) => `- [${e.name}](${page(e.key)}): ${e.lede}`).join("\n"))].join("\n\n") + "\n");

const BOTS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "Amazonbot", "ChatGPT-User", "Claude-User", "Perplexity-User"];
// Open-source reference material: every crawler and every use is welcome. Change SIGNAL to restrict training or AI answers.
const SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=yes";
await put("robots.txt", `User-agent: *\nAllow: /\n${SIGNAL}\n\n${BOTS.map((b) => `User-agent: ${b}`).join("\n")}\nAllow: /\n${SIGNAL}\n\nSitemap: ${site}/sitemap.xml\nAgentmap: ${site}/.well-known/ai-catalog.json\n`);
await put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[`${site}/`, ...CATALOG.map((e) => page(e.key))].map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);

const text = (description: string) => ({ "200": { description, content: { "text/plain": { schema: { type: "string" } } } }, "404": { description: "No such module" } });
const module = { name: "module", in: "path", required: true, schema: { type: "string", enum: [...new Set(CATALOG.map((e) => e.mod))] } };
await put("openapi.json", JSON.stringify({ openapi: "3.1.0", info: { title: "Suffragium explainer site", version: "1.0.0", description: "Read-only access to the voting-system pages and their source. No authentication." }, servers: [{ url: site }],
  paths: { "/": { get: { summary: "A voting system's page, or the index of all systems", parameters: [{ name: "system", in: "query", schema: { type: "string", enum: CATALOG.map((e) => e.key) }, description: "Omit for the index." }],
      responses: { "200": { description: "HTML by default; markdown when the request has Accept: text/markdown", content: { "text/html": {}, "text/markdown": {} } } } } },
    "/source/{module}": { get: { summary: "TypeScript reference implementation of a library module", parameters: [module], responses: text("TypeScript source") } },
    "/lean/{module}": { get: { summary: "Lean 4 model of a library module, with the theorems proved about it", parameters: [module], responses: text("Lean source") } } } }, null, 1));
await put(".well-known/api-catalog", JSON.stringify({ linkset: [{ anchor: `${site}/`, "service-desc": [{ href: `${site}/openapi.json`, type: "application/vnd.oai.openapi+json" }], "service-doc": [{ href: `${site}/.well-known/agent-skills/suffragium/SKILL.md`, type: "text/markdown" }] }] }, null, 1));

const skill = `---\nname: suffragium\ndescription: Look up how a voting system counts ballots, which voting-theory properties it holds or breaks, and a reference implementation, from the Suffragium site.\n---\n
# Using the Suffragium voting-system reference

${site} documents ${CATALOG.length} voting systems for people implementing them.

- **Find a system:** GET \`${site}/\` with \`Accept: text/markdown\` for the index. Each system has a key such as \`irv\`, \`schulze\` or \`dhondt\`.
- **Read one:** GET \`${site}/?system=<key>\` with \`Accept: text/markdown\`. You get the counting steps, the decisions the rules leave open (ties, partial ballots, quotas), results on example elections, and which properties held or broke on random elections, with a counterexample for each break.
- **Get the code:** GET \`${site}/source/<module>\` for the TypeScript implementation and \`${site}/lean/<module>\` for the Lean 4 model and its proofs. The module name is on the system's page.
- **In a browser with WebMCP:** each page registers tools to read the count, change the ballots, count any election and run the property tests.

When advising on an implementation, quote the decisions section: most real bugs are in tie-breaking and partial ballots, not in the main rule.
`;
await put(".well-known/agent-skills/suffragium/SKILL.md", skill);
await put(".well-known/agent-skills/index.json", JSON.stringify({ $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json", skills: [{ name: "suffragium", type: "skill-md",
  description: "Look up how a voting system counts ballots, which properties it holds or breaks, and a reference implementation.", url: `${site}/.well-known/agent-skills/suffragium/SKILL.md`, digest: `sha256:${new Bun.CryptoHasher("sha256").update(skill).digest("hex")}` }] }, null, 1));
const host = new URL(site).host;
await put(".well-known/ai-catalog.json", JSON.stringify({ specVersion: "1.0", host: { displayName: "Suffragium", identifier: `did:web:${host}` }, entries: [
  { identifier: `urn:air:${host}:skill:suffragium`, displayName: "Suffragium voting-system reference", type: "text/markdown", url: `${site}/.well-known/agent-skills/suffragium/SKILL.md`,
    representativeQueries: ["how does instant-runoff voting count ballots", "which voting systems satisfy the Condorcet criterion", "reference implementation of the D'Hondt method", "what tie-breaking decisions does single transferable vote need"] },
  { identifier: `urn:air:${host}:api:pages-and-source`, displayName: "Suffragium pages and source files", type: "application/vnd.oai.openapi+json", url: `${site}/openapi.json`,
    representativeQueries: ["get the markdown page for the Schulze method", "download the TypeScript source for single transferable vote", "fetch the Lean proof that Copeland's method meets the Condorcet criterion"] }] }, null, 1));
await Bun.write(`${out}/404.html`, "Not found"); // a missing file must be a 404, not the page again
console.log(`site built in ${out}`);
