// Browser side of the explainer site: one template for every system, driven by catalog.ts and model.ts.
import { CATALOG, CATEGORIES, DECISIONS, BALLOT, byKey } from "./catalog";
import { presetsFor, run, makeCtx, choice, Electorate, Entry, Frame, Group, Params } from "./model";
import { propsFor, hunt, canBePartial, plain, Counter, Prop } from "./properties";

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const app = $("app");
const query = new URLSearchParams(location.search);
const href = (key: string) => `/?system=${key}`;
// ---------- theme: follows the system until the reader picks one; the choice is kept in this browser ----------
const saved = (() => { try { return localStorage.getItem("theme"); } catch { return null; } })();
if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
const isDark = () => (document.documentElement.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
const ICON = (d: string) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SUN = ICON(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`), MOON = ICON(`<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>`);
const themeIcon = () => (isDark() ? SUN : MOON); // shows the theme the button switches to
const themeButton = () => `<button class="theme" type="button" data-theme-toggle aria-label="Switch between light and dark theme">${themeIcon()}</button>`;
document.addEventListener("click", (e) => { // delegated: the nav is re-rendered with the page
  const b = (e.target as Element).closest<HTMLElement>("[data-theme-toggle]"); if (!b) return;
  const next = isDark() ? "light" : "dark"; document.documentElement.dataset.theme = next; b.innerHTML = themeIcon();
  try { localStorage.setItem("theme", next); } catch {}
});
const GH = "https://github.com/kamn/suffragium/blob/master/";
const REPO = "https://github.com/kamn/suffragium";
const repoLink = `<a class="theme" href="${REPO}" aria-label="Source on GitHub" title="Source on GitHub"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></a>`;
const FORMAT_NAMES = { test: "bun:test", json: "JSON", text: "Text" } as const;
async function copyText(button: HTMLElement, text: string) {
  const was = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Copy failed"; }
  setTimeout(() => (button.textContent = was), 1400);
}
function download(name: string, text: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const catId = (cat: string) => "family-" + cat.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const SEP = `<div class="sep" aria-hidden="true"></div>`;
const section = (id: string, label: string, title: string, sub: string, body: string) =>
  `<section class="sec" id="${id}"><header><div class="label">${label}</div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}</header>${body}</section>`;

// ---------- WebMCP ----------
type Tool = { name: string; description: string; readOnly: boolean; sample: unknown; inputSchema: object; run: (input: any) => unknown };
const fail = (m: string): never => { throw new Error(m); };
// The tools are registered with the browser's agent API and not shown on the page; a footer line says they exist.
function mountTools(tools: Tool[]) {
  // Current drafts put the API on document.modelContext; earlier previews used navigator.modelContext.
  const mc = (document as any).modelContext ?? (navigator as any).modelContext;
  if (!mc || typeof mc.registerTool !== "function") return;
  for (const t of tools) Promise.resolve().then(() => mc.registerTool({ name: t.name, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.readOnly },
    execute: async (input: unknown) => { try { return await t.run(input && typeof input === "object" ? input : {}); } catch (e) { return { error: (e as Error).message }; } } })).catch(() => {});
}
const AGENT_NOTE = `<p class="agent-note">For agents: this page registers its controls as WebMCP tools, and the same content is available from the MCP server at <code>/mcp</code>.</p>`;
const listSystems = () => CATALOG.map((e) => ({ key: e.key, name: e.name, category: e.cat, summary: e.lede, url: location.origin + href(e.key) }));
const navTools: Tool[] = [
  { name: "list_systems", readOnly: true, sample: {}, description: "List every voting system on this site with its key, name, category, one-paragraph summary and page URL.", inputSchema: { type: "object", properties: {} }, run: listSystems },
  { name: "open_system", readOnly: false, sample: { key: "schulze" }, description: "Navigate this tab to the page for one voting system. Use a key from list_systems.",
    inputSchema: { type: "object", required: ["key"], properties: { key: { type: "string" } } }, run: (i) => { const e = byKey(i.key) ?? fail(`unknown system "${i.key}"; call list_systems for the keys`); location.href = href(e.key); return { opening: e.name }; } },
];

// ---------- index ----------
function indexPage() {
  document.title = "Suffragium";
  app.innerHTML = `<nav><a class="brand" href="/">suffragium</a><div class="links"><a href="#systems">Systems</a>${repoLink}${themeButton()}</div></nav>
  <section class="sec hero"><div><div class="label">${CATALOG.length} voting systems</div><h1>Every way to count a vote</h1>
    <p class="lede">One page per system: what it is, 100 voters you can count step by step, the decisions the rules leave to you, and the code.</p>
    <div class="cta"><a class="pill go" href="${href("irv")}">Start with instant runoff</a><a class="pill" href="#systems">Browse all</a></div></div>
    <div class="cells facts">${CATEGORIES.map((cat) => { const n = CATALOG.filter((e) => e.cat === cat).length;
      return `<a class="cell" href="#${catId(cat)}"><span class="k">${cat}</span><span class="v">${n} system${n === 1 ? "" : "s"}</span></a>`; }).join("")}</div></section>${SEP}
  <section class="sec" id="systems"><header><div class="label">Catalogue</div><h2>Pick a system</h2><input class="search" id="q" type="search" placeholder="Filter by name, for example Borda" aria-label="Filter systems"></header>
    <div id="cats" style="display:flex;flex-direction:column;gap:36px"></div></section>${SEP}
  ${AGENT_NOTE}
  <footer><span class="mono">suffragium</span><span>Static pages. No database. <a href="${REPO}">Source on GitHub</a></span></footer>`;
  const draw = () => {
    const q = ($("q") as HTMLInputElement).value.trim().toLowerCase();
    $("cats").innerHTML = CATEGORIES.map((cat) => {
      const es = CATALOG.filter((e) => e.cat === cat && (!q || (e.name + " " + (e.aka ?? "") + " " + e.key).toLowerCase().includes(q)));
      return es.length ? `<div id="${catId(cat)}" style="display:flex;flex-direction:column;gap:12px;scroll-margin-top:16px"><div class="label">${cat}</div><div class="cells sys">${es.map((e) => `<a class="cell" href="${href(e.key)}"><h3>${e.name}</h3><p>${esc(e.lede)}</p></a>`).join("")}</div></div>` : "";
    }).join("") || `<p class="sub">No system matches that.</p>`;
  };
  $("q").oninput = draw; draw();
  // a family link must land on its group even when the filter has hidden it
  app.querySelectorAll<HTMLAnchorElement>(".facts a").forEach((a) => (a.onclick = () => { const q = $("q") as HTMLInputElement; if (q.value) { q.value = ""; draw(); } }));
  if (location.hash.startsWith("#family-")) document.getElementById(location.hash.slice(1))?.scrollIntoView(); // the groups exist only once drawn
  mountTools(navTools);
}

// ---------- one system ----------
const SCENE: Record<Entry["scen"], (p: Params, n: number) => [string, string]> = {
  single: (_p, n) => [`${n} voters choose a capital`, "Each dot is one voter. Count them step by step, tap a dot to follow everyone who voted the same way, or change the electorate."],
  committee: (p, n) => [`${n} voters elect ${p.seats} of six candidates`, "Each dot is one voter. Three groups of candidates are standing: Ada, Ben and Cy; Dee and Eli; and Fay."],
  party: (p, n) => [`${n} voters, five parties, ${p.seats} seats`, "Each dot is one voter who picked a party list."],
  mixed: (p, n) => [`${n} voters, three districts, ${p.seats} list seats`, "Each dot is one voter with two votes: a local candidate and a party list."],
  biprop: (_p, n) => [`${n} voters in two regions`, "Each dot is one voter. North has 4 seats and South has 3."],
  liquid: (_p, n) => [`${n} voters, some of whom delegate`, "Each dot is one voter. Some vote directly; others hand their vote to a voter in another group."],
  pool: (p) => [`A pool of 100 citizens, ${p.seats} seats`, "Each dot is one citizen. There are no ballots."],
};
const SEAT_MAX: Record<Entry["scen"], number> = { single: 1, committee: 5, party: 20, mixed: 6, biprop: 1, liquid: 1, pool: 20 };

function systemPage(en: Entry) {
  document.title = `${en.name} · Suffragium`; describe(en.lede);
  const presets = presetsFor(en), at = CATALOG.indexOf(en), prev = CATALOG[(at + CATALOG.length - 1) % CATALOG.length], next = CATALOG[(at + 1) % CATALOG.length];
  let e: Electorate = structuredClone(presets[0]), preset: string | null = presets[0].key, p: Params = { seats: en.seats ?? 1, seed: 7 };
  let phase = 0, follow: number | null = null, pinned = false, frames: Frame[] = [], res: any = null, slots: Record<string, number[]>[] = [], source = "";
  const Lean = en.mod[0].toUpperCase() + en.mod.slice(1);
  const colorIn = (el: Electorate, o?: string) => (o && en.kind !== "pool" && el.options.includes(o) ? `var(--c${el.options.indexOf(o) % 6})` : "var(--unc)");
  const color = (o?: string) => colorIn(e, o);
  const total = (el: Electorate) => el.groups.reduce((s, g) => s + g.count, 0);
  const dg = () => e.groups.flatMap((g, i) => Array(g.count).fill(i) as number[]);

  function recount() {
    try { res = run(en, e, p); frames = en.build(makeCtx(en, e, p, res)); }
    catch (err) { res = null; const n = dg().length; frames = [{ chip: "Uncounted", enter: "Start over", cols: [], at: Array(n).fill("pile"), say: esc((err as Error).message), state: [] }]; }
    // stacking order per column: dots that stay keep their slot, arrivals go on top
    let last: Record<string, number[]> = {};
    slots = frames.map((f) => {
      const now: Record<string, number[]> = {};
      for (const c of f.cols) now[c.key] = (last[c.key] ?? []).filter((i) => f.at[i] === c.key);
      f.at.forEach((k, i) => { if (now[k] && !now[k].includes(i)) now[k].push(i); });
      return (last = now);
    });
    phase = Math.min(phase, frames.length - 1);
  }
  const tryRun = (el: Electorate, q: Params): any => { try { return run(en, el, q); } catch (err) { return { error: (err as Error).message }; } };
  const said = (r: any) => (r?.error ? `Error: ${r.error}` : plain(r));
  // the library calls for one electorate: every ballot cast (for a test) or just the first (for the usage example)
  const program = (el: Electorate, q: Params, every: boolean, expected: unknown) => {
    const def = en.defCode(el, q), v = en.kind === "pool" ? "citizens" : /parties/.test(def) ? "parties" : "options", m = en.mod;
    const opts = en.kind === "pool" ? `Array.from({ length: ${el.options.length} }, (_, i) => \`Citizen \${i + 1}\`)` : JSON.stringify(el.options);
    const head = `const ${v} = ${opts};\n` + (en.kind === "mixed" ? `// district → candidate → party\nconst districts = ${JSON.stringify(Object.fromEntries(["North", "South", "East"].map((d) => [d, Object.fromEntries(el.options.map((x) => [`${x} (${d})`, x]))])), null, 1).replace(/\n\s+/g, " ")};\n` : "") +
      `let election = ${m}.startElection(${m}.${def});\n`;
    const count = en.kind === "pool" ? `${m}.getCommitteeResults(election, ${q.seats})` : `${m}.getElectionResults(election)`;
    if (!every) { const first = el.groups.find((g) => g.count > 0)!;
      return head + "\n" + (en.kind === "pool" ? "" : `// castBallot returns a Result: invalid ballots are rejected, not thrown.\nconst cast = ${m}.castBallot(election, ${JSON.stringify(en.ballot(first, el.groups.indexOf(first), 0, el, q))});\nif (cast.result === "success") election = cast.data;\n// ...cast the other ${total(el) - 1} ballots the same way\n\n`) + `${count};\n// ${JSON.stringify(expected)}`; }
    const runs: [number, string][] = []; // identical ballots in a row become one cast(n, ballot)
    el.groups.forEach((g, gi) => { for (let j = 0; j < g.count; j++) { const b = JSON.stringify(en.ballot(g, gi, j, el, q)), last = runs[runs.length - 1]; if (last?.[1] === b) last[0]++; else runs.push([1, b]); } });
    return head + (en.kind === "pool" ? "" : `const cast = (times: number, ballot: Parameters<typeof ${m}.castBallot>[1]) => {\n  for (let i = 0; i < times; i++) { const r = ${m}.castBallot(election, ballot); if (r.result !== "success") throw new Error(JSON.stringify(r)); election = r.data; }\n};\n` + runs.map(([n, b]) => `cast(${n}, ${b});`).join("\n") + "\n") +
      `expect(${count}).toEqual(${JSON.stringify(expected)});`;
  };
  const usage = () => `import { ${en.mod} } from "suffragium";\n\n` + program(e, p, false, res);
  type Election = { label: string; e: Electorate; q: Params };
  const indent = (s: string, n: number) => s.replace(/^(?=.)/gm, " ".repeat(n));
  const testFile = (title: string, cases: Election[]) => `import { test, expect } from "bun:test";\nimport { ${en.mod} } from "suffragium";\n\ntest(${JSON.stringify(title)}, () => {\n` +
    (cases.length === 1 ? indent(program(cases[0].e, cases[0].q, true, tryRun(cases[0].e, cases[0].q)), 2) : cases.map((c) => `  // ${c.label}\n  {\n${indent(program(c.e, c.q, true, tryRun(c.e, c.q)), 4)}\n  }`).join("\n")) + "\n});\n";
  const textFile = (title: string, cases: Election[]) => `# ${title}\n` + cases.map((c) => (cases.length > 1 ? `\n## ${c.label}\n` : "\n") +
    (en.kind === "pool" ? `A pool of ${c.e.options.length} citizens, ${c.q.seats} seats\n` : c.e.groups.filter((g) => g.count).map((g) => `${String(g.count).padStart(4)}  ${en.text(g)}`).join("\n") + "\n") + `   =  ${said(tryRun(c.e, c.q))}`).join("\n") + "\n";
  const ballotsOf = (el: Electorate) => el.groups.filter((g) => g.count).map((g, gi) => ({ count: g.count, ballot: en.ballot(g, gi, 0, el, p) }));
  const vector = (el: Electorate) => ({ name: el.key, ...(en.kind === "pool" ? { pool: el.options.length } : { options: el.options }), ...(en.seats ? { seats: p.seats } : {}), ...(en.random ? { seed: p.seed } : {}), ...(en.kind === "pool" ? {} : { ballots: ballotsOf(el) }), expected: tryRun(el, p) });
  const vectors = () => presets.map(vector);
  const snapshot = () => ({ system: en.key, name: en.name, options: en.kind === "pool" ? `${e.options.length} citizens` : e.options, ...(en.seats ? { seats: p.seats } : {}), ...(en.random ? { seed: p.seed } : {}),
    ballotGroups: e.groups.map((g) => ({ voters: g.count, ...g, count: undefined })), step: phase, steps: frames.map((f) => f.chip), showing: frames[phase].chip,
    columns: frames[phase].cols.map((c) => ({ title: c.title, value: c.value, note: c.tag || undefined })), bars: frames[phase].bars?.rows.map((r) => ({ name: r.name, value: r.value })),
    narration: frames[phase].say.replace(/<[^>]+>/g, ""), result: res });

  function update() {
    const f = frames[phase], groups = dg(), n = f.cols.length, perRow = n <= 6 ? 5 : 4, dx = Math.min(2.8, (100 / Math.max(n, 1)) * 0.8 / perRow);
    const tallest = Math.max(1, ...f.cols.map((c) => Math.ceil((slots[phase][c.key]?.length ?? 0) / perRow))), pitch = Math.min(4.3, 82 / tallest);
    const keys = f.cols.map((c) => c.key), pile = Math.ceil(groups.length / 20);
    for (let i = document.querySelectorAll(".dotv").length; i < groups.length; i++) $("stage").insertAdjacentHTML("beforeend", `<div class="dotv" data-i="${i}"></div>`); // a counterexample can have more than 100 voters
    document.querySelectorAll<HTMLElement>(".dotv").forEach((el, i) => {
      el.hidden = i >= groups.length; if (el.hidden) return;
      const g = e.groups[groups[i]], home = choice(g); let x: number, y: number, fill = "var(--unc)";
      if (!n) { const j = (i * 37) % groups.length; x = 50 + ((j % 20) - 9.5) * 4.2; y = 50 + (Math.floor(j / 20) - (pile - 1) / 2) * 7; }
      else { const col = f.cols[keys.indexOf(f.at[i])], k = slots[phase][f.at[i]].indexOf(i);
        x = ((keys.indexOf(f.at[i]) + 0.5) / n) * 100 + ((k % perRow) - (perRow - 1) / 2) * dx; y = 90 - Math.floor(k / perRow) * pitch;
        const now = color(f.fill?.[i] ?? col.color);
        fill = home && color(home) !== now && en.kind !== "pool" ? `radial-gradient(circle, ${color(home)} 0 36%, ${now} 42%)` : en.kind === "pool" && col.key === "sel" ? "var(--accent)" : now; }
      el.style.left = x + "%"; el.style.top = y + "%"; el.style.background = fill; el.style.opacity = String(Math.max(0.25, f.weight?.[i] ?? 1)); el.style.transitionDelay = ((i * 37) % 260) + "ms";
      el.classList.toggle("hl", follow !== null && groups[i] === follow);
    });
    $("stage").classList.toggle("follow", follow !== null);
    const line = f.line && f.line.dots / perRow <= tallest + 2 ? 90 - (f.line.dots / perRow - 0.5) * pitch : null;
    $("maj").classList.toggle("off", line === null || line < 3); if (line !== null) { $("maj").style.top = line + "%"; $("maj").firstElementChild!.textContent = f.line!.label; }
    $("tallies").style.gridTemplateColumns = `repeat(${Math.max(n, 1)}, minmax(0, 1fr))`;
    $("tallies").innerHTML = f.cols.map((c) => `<div class="tally ${c.tone ?? ""}"><b>${esc(c.value ?? "")}</b><span>${esc(c.title)}</span><small>${esc(c.tag ?? "")}</small></div>`).join("") || `<div class="tally"><b>–</b><span>Not counted yet</span><small></small></div>`;
    drawKey(f);
    const b = f.bars, max = b ? Math.max(1e-9, ...b.rows.map((r) => r.value), b.mark?.value ?? 0) : 1;
    $("bars").hidden = !b;
    if (b) $("bars").innerHTML = `<span class="label">${esc(b.title)}</span>` + b.rows.map((r) => `<div class="brw ${r.tone ?? ""}"><span class="nmx"><i class="sw" style="background:${color(r.color)}"></i>${esc(r.name)}</span>
      <span class="track"><span class="fill" style="width:${(100 * Math.max(0, r.value)) / max}%;background:${color(r.color)}"></span>${b.mark ? `<span class="mark" style="left:${(100 * b.mark.value) / max}%" title="${esc(b.mark.label)}"></span>` : ""}</span>
      <span class="val">${r.text ?? (max <= 1.0001 && /chance/i.test(b.title) ? Math.round(r.value * 100) + "%" : Number.isInteger(r.value) ? r.value : r.value.toFixed(2))}</span></div>`).join("") + (b.mark ? `<span class="note" style="min-height:0">The vertical mark is the ${esc(b.mark.label)}.</span>` : "");
    $("narr").innerHTML = f.say;
    $("narr").querySelectorAll<HTMLElement>("[data-o]").forEach((el) => { if (e.options.includes(el.dataset.o!)) el.insertAdjacentHTML("afterbegin", `<i class="sw" style="background:${color(el.dataset.o)}"></i>`); });
    $("note").textContent = en.kind === "pool" ? "Change the seed to draw a different group." : follow === null ? "Tap a dot to follow one group of voters through the count." : `Following ${e.groups[follow].count} voters: ${en.text(e.groups[follow])}.`;
    $("state").innerHTML = f.state.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
    $("pips").innerHTML = frames.map((x, i) => `<button class="chip" data-p="${i}" aria-pressed="${i === phase}">${esc(x.chip)}</button>`).join("");
    $("pips").querySelectorAll<HTMLButtonElement>("button").forEach((x) => (x.onclick = () => go(+x.dataset.p!)));
    ($("back") as HTMLButtonElement).disabled = phase === 0;
    $("next").textContent = phase === frames.length - 1 ? "Start over" : frames[phase + 1].enter;
    $("presets").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String((x as HTMLElement).dataset.k === preset)));
    const [title, sub] = SCENE[en.scen](p, groups.length); $("exTitle").textContent = title; $("exSub").textContent = sub;
    if (en.seats) $("seatsN").textContent = `${p.seats} seat${p.seats === 1 ? "" : "s"}`;
    if (en.random) $("seedN").textContent = "seed " + p.seed;
    const shown = follow ?? Math.max(0, e.groups.findIndex((g) => g.count > 0));
    $("rows").innerHTML = e.groups.map((g, i) => `<div class="brow"><button data-g="${i}" data-d="-1" aria-label="One fewer voter in this group">−</button><span class="n">${g.count}</span><button data-g="${i}" data-d="1" aria-label="One more voter in this group">+</button><i class="sw" style="background:${color(choice(g))}"></i><button class="pick" data-pick="${i}" aria-pressed="${i === shown}" title="Show this group's ballot">${esc(en.text(g))}</button></div>`).join("");
    $("rows").querySelectorAll<HTMLButtonElement>("button[data-d]").forEach((x) => (x.onclick = () => nudge(+x.dataset.g!, +x.dataset.d!)));
    $("rows").querySelectorAll<HTMLButtonElement>("button[data-pick]").forEach((x) => (x.onclick = () => { const g = +x.dataset.pick!; pinned = !(pinned && follow === g); follow = pinned ? g : null; update(); }));
    if (en.kind !== "pool") $("ballot").innerHTML = ballotCard(shown);
    $("usage").textContent = usage(); drawVectors();
  }
  // the key beside the example: which shapes a step puts on screen, worked out from the step itself
  function shapesOf(f: Frame) {
    const s = new Set<string>(), groups = dg();
    if (!f.cols.length) s.add("grey");
    else { s.add(en.kind === "pool" ? "citizen" : "dot").add("col");
      if (en.kind === "pool" && f.cols.some((c) => c.key === "sel")) s.add("sel");
      if (en.kind !== "pool" && f.at.some((k, i) => { const col = f.cols.find((c) => c.key === k), home = choice(e.groups[groups[i]]); return col && home && color(home) !== color(f.fill?.[i] ?? col.color); })) s.add("two"); }
    if (f.weight?.some((w) => w < 1)) s.add("faded");
    if (f.line) s.add("line");
    if (f.bars) s.add("bars");
    if ([...f.cols, ...(f.bars?.rows ?? [])].some((c) => c.tone === "out")) s.add("out");
    if ([...f.cols, ...(f.bars?.rows ?? [])].some((c) => c.tone === "win")) s.add("win");
    return s;
  }
  function drawKey(f: Frame) {
    const opt = ["party", "biprop", "mixed"].includes(en.scen) ? "party" : en.scen === "committee" ? "candidate" : "option";
    const all = new Set(frames.flatMap((x) => [...shapesOf(x)])), now = shapesOf(f);
    const KEY: [string, string, string][] = [ // [shape, name, meaning]
      ["grey", "Grey dot", en.kind === "pool" ? "A citizen in the pool" : "A ballot not counted yet"],
      ["dot", "Dot", `One ballot, coloured by the ${opt} it counts for now`],
      ["citizen", "Dot", "One citizen"],
      ["col", "Stack", en.kind === "pool" ? "Drawn or not drawn" : `${opt === "option" ? "An" : "A"} ${opt}'s votes. Taller means more`],
      ["sel", "Orange", "A citizen drawn by lot"],
      ["two", "Two-tone", "A ballot that moved. The centre is its first choice"],
      ["faded", "Faded", "A ballot worth less than one full vote"],
      ["line", "Dashed line", "The number to reach. Its label says which"],
      ["bars", "Bar", "A total that isn't a count of ballots, such as points, scores or quotients"],
      ["out", "Struck out", `${opt === "option" ? "An" : "A"} ${opt} that is out of the count`],
      ["win", "Green", en.seats ? "Elected, or a seat won" : "The winner"],
    ];
    const say = [en.kind === "pool" ? "Each dot is a citizen. There are no ballots: a lottery decides who sits." : `Each dot is a ballot, stacked under the ${opt} it counts for.`,
      all.has("two") ? "A ballot that moves keeps its first choice's colour in the middle." : "", all.has("faded") ? "Paler dots count for less than a full vote." : "",
      all.has("line") ? "The dashed line marks the number to reach." : "", "Shapes not in this step are faded."].filter(Boolean).join(" ");
    $("key").innerHTML = `<span class="label">Read the picture</span><p>${esc(say)}</p><ul>${KEY.filter(([k]) => all.has(k)).map(([k, name, means]) => `<li class="${now.has(k) ? "" : "dim"}"><span class="k"><i class="g ${k}"></i>${name}</span><span>${esc(means)}</span></li>`).join("")}</ul>`;
  }

  // the paper ballot one group filled in, drawn from the same object the library is given
  function ballotCard(gi: number) {
    const g = e.groups[gi], b: any = en.ballot(g, gi, 0, e, p), sw = (o: string) => `<i class="sw" style="background:${color(o)}"></i>`;
    const row = (mark: string, o: string, label = o, off = false, after = "") => `<li${off ? ` class="off"` : ""}>${mark}<span class="nm">${sw(o)}${esc(label)}</span>${after}</li>`;
    const oval = (on: boolean) => `<span class="oval${on ? " on" : ""}"></span>`, box = (t: string | number, on = false) => `<span class="box${on ? " on" : ""}">${t}</span>`;
    const sub = (t: string) => `<div class="sub">${esc(t)}</div>`, ul = (rows: string[]) => `<ul>${rows.join("")}</ul>`;
    const picked = ([] as string[]).concat(b.selection ?? []); // single-vote ballots carry a string, limited ones an array
    let body: string;
    if (en.kind === "ranked") body = ul(e.options.map((o) => { const i = picked.indexOf(o); return row(box(i < 0 ? "" : i + 1, i === 0), o, o, i < 0); }));
    else if (en.kind === "approval") body = ul(e.options.map((o) => row(box(picked.includes(o) ? "✓" : "", picked.includes(o)), o)));
    else if (en.kind === "scores") { const s = Object.fromEntries(b.selection.map((x: any) => [x.selection, x.score])), max = Math.max(5, ...Object.values(s) as number[]);
      body = ul(e.options.map((o) => `<li><span class="nm">${sw(o)}${esc(o)}</span><span class="scale">${Array.from({ length: max + 1 }, (_, n) => `<span${(s[o] ?? 0) === n ? ` class="on"` : ""}>${n}</span>`).join("")}</span></li>`)); }
    else if (en.kind === "mixed") body = sub("1 · District candidate") + ul(e.options.map((o) => row(oval(b.candidate === `${o} (${b.district})`), o, `${o} (${b.district})`))) + sub("2 · Party list") + ul(e.options.map((o) => row(oval(picked.includes(o)), o)));
    else if (en.kind === "liquid") body = sub("Vote yourself") + ul(e.options.map((o) => row(oval(picked.includes(o)), o))) + sub("Or delegate") + ul([`<li>${oval(!!b.delegate)}<span class="nm">${b.delegate ? `Voters in group ${(g.delegate ?? 0) + 1}` : "Nobody"}</span></li>`]);
    else body = ul(e.options.map((o) => row(oval(picked.includes(o)), o, o, false, en.kind === "against" && picked.includes(o) ? `<span class="tag">against</span>` : "")));
    const where = b.district ? `District ${b.district}. ` : b.region ? `Region ${b.region}. ` : "";
    return `<div class="ballot"><div class="bh"><b>${esc(en.name)}</b><span>Ballot</span></div><div class="rule">${esc(where + BALLOT[en.kind].replace(/\.?$/, "."))}</div>${body}<div class="foot">${g.count} voter${g.count === 1 ? "" : "s"} cast this ballot.</div></div>`;
  }
  const go = (i: number) => { phase = Math.max(0, Math.min(frames.length - 1, i)); update(); };
  const reset = () => { follow = null; pinned = false; recount(); phase = 0; update(); };
  function nudge(g: number, d: number) { // one voter moves between this group and the largest other, so the total never changes
    const other = e.groups.map((x, i) => [x.count, i]).filter(([c, i]) => i !== g && (d < 0 || c > 0)).sort((a, b) => b[0] - a[0])[0];
    if (!other || (d < 0 && e.groups[g].count === 0)) return;
    e.groups[g].count += d; e.groups[other[1]].count -= d; preset = null; recount(); update();
  }

  // ----- property tests: searched here in the browser, in slices so the page stays responsive -----
  type Found = { prop: Prop; applied: number; counter?: Counter; partial?: boolean };
  const props = propsFor(en), found: Found[] = [];
  const casesOf = (c: Counter): Election[] => c.cases.map((x, i) => ({ label: c.cases.length > 1 ? x.label : "The election", e: x.e, q: { seats: x.seats, seed: p.seed } }));
  const propJson = (f: Found) => ({ property: f.prop.name, statement: f.prop.says, holds: !f.counter, ...(!f.counter ? { electionsChecked: f.applied } : { ...(f.partial ? { onlyWithPartialBallots: true } : {}), why: f.counter.why,
    counterexample: casesOf(f.counter).map(({ label, e: x, q }) => ({ label, options: x.options, ...(en.seats ? { seats: q.seats } : {}), ballots: x.groups.filter((g) => g.count).map((g, gi) => ({ count: g.count, ballot: en.ballot(g, gi, 0, x, q) })), result: tryRun(x, q) })) }) });
  const propsJson = () => found.map(propJson);
  const searched = async () => {
    for (const prop of props) { const f: Found = { prop, applied: 0 };
      for (const partial of canBePartial(en) ? [false, true] : [false]) { const until = performance.now() + 700; // slow systems get fewer elections, and the count shown says how many
        for (let i = 0; i < 300 && !f.counter && performance.now() < until; i += 5) { const r = hunt(en, prop, i, i + 5, partial); if (!partial) f.applied += r.applied; if (r.counter) { f.counter = r.counter; f.partial = partial; } await new Promise((ok) => setTimeout(ok)); }
        if (f.counter) break; }
      found.push(f); drawProps(); }
    return propsJson();
  };
  let search: Promise<unknown>;

  // ----- page -----
  const winners = () => (!res ? "–" : ["winner", "tie", "nowinner"].includes(res.result) ? "One" : res.result === "winners" ? `A committee (${p.seats} seats here)` : res.result === "lottery" ? "One, drawn from a lottery" : "Seats for each party");
  app.innerHTML = `<nav><a class="brand" href="/">suffragium</a><div class="links"><a href="/#systems">All systems</a><a href="#how">How it counts</a><a href="#example">Example</a><a href="#decisions">Decisions</a><a href="#properties">Properties</a><a href="#implement">Implement</a><a href="#sources">Sources</a>${repoLink}${themeButton()}</div></nav>
  <section class="sec hero" id="top"><div><div class="label">${en.cat}</div><h1>${en.name}</h1><p class="lede">${esc(en.lede)}</p>
    <div class="cta"><a class="pill go" href="#example">Run the example</a><a class="pill" href="#implement">Read the code</a></div>${en.aka ? `<div class="aka">Also called ${esc(en.aka)}.</div>` : ""}</div>
    <dl class="cells facts"><div class="cell"><dt class="k">Ballot</dt><dd class="v">${BALLOT[en.kind]}</dd></div><div class="cell"><dt class="k">Winners</dt><dd class="v" id="factWin"></dd></div>
      <div class="cell"><dt class="k">Counting cost</dt><dd class="v">${esc(en.cost)}</dd></div><div class="cell"><dt class="k">Library module</dt><dd class="v mono">${en.mod}</dd></div></dl></section>${SEP}
  ${section("how", "Description", "How it counts", "", `<ol class="cells">${en.steps.map((s, i) => `<li class="cell"><span class="step">${String(i + 1).padStart(2, "0")}</span><p style="color:var(--fg)">${esc(s)}</p></li>`).join("")}</ol>`)}${SEP}
  <section class="sec" id="example"><header><div class="label">Example election</div><h2 id="exTitle"></h2><p class="sub" id="exSub"></p></header>
    <div class="exsplit"><div class="frame"><div class="frame-in">
      <div class="bar"><span class="label">Electorate</span><div class="chips" id="presets" role="group" aria-label="Example electorates">${presets.map((x) => `<button class="chip" data-k="${x.key}">${x.name}</button>`).join("")}</div><span class="grow"></span>
        ${en.seats ? `<span class="stepper"><button id="seatsDown" aria-label="One fewer seat">−</button><span id="seatsN"></span><button id="seatsUp" aria-label="One more seat">+</button></span>` : ""}
        ${en.random ? `<span class="stepper"><span id="seedN"></span><button class="chip" id="reseed">Draw again</button></span>` : ""}</div>
      <div class="bar"><div class="chips" id="pips" role="group" aria-label="Step"></div><span class="grow"></span><button class="pill sm" id="back">Back</button><button class="pill sm go" id="next"></button></div>
      <div class="stage-pad"><div class="stage" id="stage"><div class="maj off" id="maj"><span></span></div>${Array.from({ length: 100 }, (_, i) => `<div class="dotv" data-i="${i}"></div>`).join("")}</div></div>
      <div class="tallies" id="tallies"></div><div class="bars" id="bars" hidden></div>
      <div class="under"><div><p class="narr" id="narr"></p><p class="note" id="note"></p></div><div><span class="label">State your code holds</span><dl class="state" id="state"></dl></div></div>
      <div class="editor" role="group" aria-label="Voter groups" ${en.kind === "pool" ? "hidden" : ""}><div><span class="label">Ballots (the total stays the same). Pick a group to see its ballot.</span><div id="rows"></div></div><div id="ballot"></div></div>
    </div></div><aside class="read" id="key" aria-label="How to read the picture"></aside></div>
    <p class="note" style="min-height:0">${en.kind === "pool" ? "Selected citizens are shown in orange." : "A dot's outside colour is where its ballot counts now. Its centre is that voter's first choice. Faded dots count for less than a full vote."}</p></section>${SEP}
  ${section("decisions", "Before you build it", "Decisions the rules leave to you", "A short description of the method is silent on these. Each can change the result on some set of ballots, so decide, document and test them.",
    `<div class="cells">${en.decisions.map((k) => DECISIONS[k]).map(([t, body, pk]) => `<div class="cell"><h3>${t}</h3><p>${body}</p>${pk && presets.some((x) => x.key === pk) ? `<div><button class="pill sm" data-load="${pk}">Load this case</button></div>` : ""}</div>`).join("")}</div><div id="shortcuts"></div>`)}${SEP}
  ${section("properties", "Property tests", "What always holds, and what breaks", "Each property is being checked right now on random elections, using the library in this page. A failure is shrunk to the smallest election that still shows it. Open a row to see it, copy it as a test, or load it into the example above.",
    `<div class="frame"><div class="frame-in"><div class="bar"><span class="sum" id="propSum"></span><span class="grow"></span><button class="pill sm" id="propCopy">Copy JSON</button><button class="pill sm" id="propDown">Download</button></div><div id="props"></div></div></div><div id="proved"></div>`)}${SEP}
  ${section("implement", "Sources / Code", "Implement it", "The library source and the Lean model live on GitHub. The usage example and the test vectors are generated on this page by running the library.",
    `<div class="rows"><a href="${GH}src/systems/${en.mod}.ts" target="_blank" rel="noopener"><span>Reference implementation ↗</span><small>src/systems/${en.mod}.ts</small></a><a href="${GH}lean/Suffragium/${Lean}.lean" target="_blank" rel="noopener"><span>Lean model and proofs ↗</span><small>lean/Suffragium/${Lean}.lean</small></a></div>
    <div class="frame"><div class="frame-in"><div class="bar"><span class="label">Calling the library</span><span class="grow"></span><button class="pill sm" id="usageCopy">Copy</button></div><pre id="usage" tabindex="0"></pre></div></div>
    <div class="frame"><div class="frame-in"><div class="bar"><span class="label">Test vectors</span><span class="note" style="min-height:0">${presets.length} elections, with the result the library returns for each</span><span class="grow"></span><button class="pill sm" id="vecCopy">Copy JSON</button><button class="pill sm" id="vecDown">Download</button></div><div id="vectors"></div></div></div>`)}${SEP}
  ${AGENT_NOTE}${SEP}
  ${section("sources", "Sources", "Where this comes from", "", `<div class="rows" id="srcRows"></div>`)}
  <footer><a href="${href(prev.key)}">← ${prev.name}</a><a href="/">All ${CATALOG.length} systems</a><a href="${href(next.key)}">${next.name} →</a></footer>`;

  // ----- tables whose rows open to show one election, or one counterexample, as a test, JSON or text -----
  type XRow = { id: string; cells: string[]; acts?: string; detail: string; formats?: Record<keyof typeof FORMAT_NAMES, () => string> };
  function xtable(host: HTMLElement, cols: [heading: string, width: string, wideOnly?: boolean][], rows: XRow[], open: Set<string>) {
    const sm = (i: number) => (cols[i][2] ? ` class="wide"` : "");
    host.innerHTML = `<table class="xt"><thead><tr>${cols.map(([h, w], i) => `<th${sm(i)}${w ? ` style="width:${w}"` : ""}>${h}</th>`).join("")}<th style="width:120px"></th></tr></thead><tbody>${rows.map((r) => `
      <tr class="xrow${open.has(r.id) ? " open" : ""}">${r.cells.map((c, i) => `<td${sm(i)}>${c}</td>`).join("")}<td class="act"><div>${r.acts ?? ""}<button class="chev" aria-expanded="${open.has(r.id)}" aria-label="Show details">▸</button></div></td></tr>
      <tr class="xdetail"${open.has(r.id) ? "" : " hidden"}><td colspan="${cols.length + 1}">${r.detail}${r.formats ? `<div class="bar"><div class="seg" role="group" aria-label="Format">${Object.entries(FORMAT_NAMES).map(([k, l], j) => `<button data-f="${k}" aria-pressed="${j === 0}">${l}</button>`).join("")}</div><span class="grow"></span><button class="pill sm" data-copy>Copy</button></div><pre tabindex="0">${esc(r.formats.test())}</pre>` : ""}</td></tr>`).join("")}</tbody></table>`;
    host.querySelectorAll<HTMLTableRowElement>("tr.xrow").forEach((row, i) => {
      const d = row.nextElementSibling as HTMLElement, r = rows[i], pre = d.querySelector("pre");
      row.onclick = (ev) => { if ((ev.target as Element).closest("a, button:not(.chev)")) return; // Load and links do their own thing
        const now = d.hidden === true; d.hidden = !now; row.classList.toggle("open", now); row.querySelector(".chev")!.setAttribute("aria-expanded", String(now)); if (now) open.add(r.id); else open.delete(r.id); };
      d.querySelectorAll<HTMLButtonElement>(".seg button").forEach((b) => (b.onclick = () => { d.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); pre!.textContent = r.formats![b.dataset.f as keyof typeof FORMAT_NAMES](); }));
      d.querySelector<HTMLButtonElement>("[data-copy]")?.addEventListener("click", (ev) => copyText(ev.currentTarget as HTMLElement, pre!.textContent ?? ""));
    });
  }
  const dots = (el: Electorate) => { if (en.kind === "pool") return ""; // one dot per voter, coloured by first choice; more than 100 voters are scaled to 100
    const n = Math.max(1, total(el)), out: string[] = []; let seen = 0;
    for (const g of el.groups) { seen += g.count; while (out.length < Math.round((seen * 100) / n)) out.push(colorIn(el, choice(g))); }
    return `<div class="grid100" role="img" aria-label="${total(el)} voters by first choice">${out.map((c) => `<i style="background:${c}"></i>`).join("")}</div>`; };
  const lines = (el: Electorate) => en.kind === "pool" ? `<span class="note">A pool of ${el.options.length} citizens</span>`
    : `<div class="vlines">${el.groups.filter((g) => g.count).map((g) => `<div title="${esc(en.text(g))}"><span class="cnt">${g.count}</span><i class="sw" style="background:${colorIn(el, choice(g))}"></i>${esc(en.text(g))}</div>`).join("")}</div>`;
  const resultCell = (r: any) => `<span class="resv${r?.result === "winner" ? " ok" : r?.error ? " bad" : ""}">${esc(said(r))}</span>`;

  let vecKey = "";
  const openVecs = new Set<string>();
  function drawVectors() { // the vectors depend on seats and seed, not on the example's ballots
    const k = `${p.seats}|${p.seed}`; if (k === vecKey) return; vecKey = k;
    xtable($("vectors"), [["", "84px", true], ["Election", "170px"], ["Ballots", "", true], ["Expected", "190px"]], presets.map((el) => {
      const c: Election[] = [{ label: el.name, e: el, q: p }];
      return { id: el.key, cells: [dots(el), `<b>${el.name}</b><div class="k" style="margin-top:4px">${en.kind === "pool" ? `${el.options.length} citizens` : `${total(el)} voters`}${en.seats ? ` · ${p.seats} seats` : ""}</div>`, lines(el), resultCell(tryRun(el, p))],
        acts: `<button class="pill sm" data-vload="${el.key}">Load</button>`, detail: "",
        formats: { test: () => testFile(`${en.name}: ${el.name}`, c), json: () => JSON.stringify(vector(el), null, 2), text: () => textFile(`${en.name}: ${el.name}`, c) } };
    }), openVecs);
    $("vectors").querySelectorAll<HTMLButtonElement>("[data-vload]").forEach((b) => (b.onclick = () => { load(b.dataset.vload!); $("example").scrollIntoView(); }));
  }

  type Thm = { name: string; doc: string; file: string; line: number };
  let proved: Thm[] = [], refuted: Thm[] = [];
  const thmUrl = (t: Thm) => `${GH}lean/Suffragium/${t.file}.lean#L${t.line}`;
  const LEAN_NAME: Record<string, string> = { anonymity: "anonymous" }; // property key → theorem name, where they differ
  const leanFor = (key: string): [boolean, Thm] | null => { const ok = proved.find((t) => t.name === (LEAN_NAME[key] ?? key)), bad = refuted.find((t) => t.name === `${Lean}.not_${key}`); return ok ? [true, ok] : bad ? [false, bad] : null; };
  const openProps = new Set<string>();
  function drawProps() {
    const done = new Map(found.map((f) => [f.prop.key, f])), held = found.filter((f) => !f.counter).length;
    for (const id of ["propCopy", "propDown"]) ($(id) as HTMLButtonElement).disabled = found.length < props.length; // the JSON is complete only once every property is checked
    $("propSum").innerHTML = found.length < props.length ? `Checking… ${found.length} of ${props.length} properties` : `<b>${held}</b>held<b class="brk">${found.length - held}</b>broke<b>${props.filter((x) => leanFor(x.key)?.[0]).length}</b>proved in Lean`;
    xtable($("props"), [["Property", ""], ["Lean", "120px", true], ["Result", "170px"]], props.map((x) => {
      const f = done.get(x.key), l = leanFor(x.key), cases = f?.counter ? casesOf(f.counter) : [], title = `${en.name}: ${x.name.toLowerCase()} counterexample`;
      return { id: x.key, cells: [`<b>${x.name}</b><div class="says">${x.says}</div>`,
          l ? `<a class="lean ${l[0] ? "ok" : "bad"}" href="${thmUrl(l[1])}" target="_blank" rel="noopener" title="${esc(l[1].doc)}">${l[0] ? "Proved" : "Refuted"} ↗</a>` : `<span class="lean">–</span>`,
          !f ? `<span class="badge">Checking…</span>` : f.counter ? `<span class="badge bad">${f.partial ? "Breaks with partial ballots" : "Breaks"}</span>` : `<span class="badge ok">${f.applied ? `Held ${f.applied}×` : "Did not come up"}</span>`],
        acts: f?.counter ? `<button class="pill sm" data-pload="${x.key}:0">Load</button>` : "",
        detail: !f ? `<p class="xnote">Still being checked on random elections.</p>`
          : f.counter ? `<p class="xwhy">${esc(f.counter.why)}.${f.partial ? " It held whenever every ballot ranked every option." : ""}</p><div class="xcases">${cases.map((c, i) => `<div class="xcase"><div class="xtop"><div><div class="label">${esc(c.label)}</div><div style="margin-top:4px">${resultCell(tryRun(c.e, c.q))}</div></div>${dots(c.e)}</div>${lines(c.e)}${cases.length > 1 ? `<div><button class="pill sm" data-pload="${x.key}:${i}">Load this one</button></div>` : ""}</div>`).join("")}</div>`
          : `<p class="xnote">Held in ${f.applied} random election${f.applied === 1 ? "" : "s"} where it applied. ${l?.[0] ? `<a href="${thmUrl(l[1])}" target="_blank" rel="noopener">Proved in Lean for every election ↗</a>` : "Tested only; not proved in Lean."}</p>`,
        formats: f?.counter ? { test: () => testFile(title, cases), json: () => JSON.stringify(propJson(f), null, 2), text: () => textFile(`${title}. ${f.counter!.why}`, cases) } : undefined };
    }), openProps);
    $("props").querySelectorAll<HTMLButtonElement>("[data-pload]").forEach((b) => (b.onclick = () => { const [k, i] = b.dataset.pload!.split(":"), x = done.get(k)!.counter!.cases[+i];
      e = structuredClone(x.e); p.seats = x.seats; preset = null; reset(); $("example").scrollIntoView(); }));
  }
  $("usageCopy").onclick = () => copyText($("usageCopy"), $("usage").textContent ?? "");
  $("vecCopy").onclick = () => copyText($("vecCopy"), JSON.stringify(vectors(), null, 2));
  $("vecDown").onclick = () => download(`${en.key}-test-vectors.json`, JSON.stringify(vectors(), null, 2));
  $("propCopy").onclick = () => copyText($("propCopy"), JSON.stringify(propsJson(), null, 2));
  $("propDown").onclick = () => download(`${en.key}-properties.json`, JSON.stringify(propsJson(), null, 2));
  const loaded = fetch(`/source/${en.mod}`).then((r) => (r.ok ? r.text() : Promise.reject())).then((text) => {
    source = text;
    const urls = [...new Set([...text.matchAll(/^\s*\/\/.*?(https?:\/\/\S+)/gm)].map((m) => m[1].replace(/[).,]+$/, "")))];
    $("srcRows").insertAdjacentHTML("beforeend", urls.map((u) => { const url = new URL(u), title = decodeURIComponent((url.hash ? url.hash.slice(1) : url.pathname.split("/").pop()) || url.hostname).replace(/_/g, " ");
      return `<a href="${esc(u)}" target="_blank" rel="noopener"><span>${esc(title)}</span><small>${esc(url.hostname.replace(/^(www|en)\./, ""))}</small></a>`; }).join(""));
    const cuts = [...text.matchAll(/\/\/ ponytail: (.+)/g)].map((m) => m[1]);
    if (cuts.length) $("shortcuts").innerHTML = `<div class="label" style="margin:8px 0 12px">Shortcuts this implementation takes</div><div class="cells">${cuts.map((x) => `<div class="cell"><p>${esc(x[0].toUpperCase() + x.slice(1))}.</p></div>`).join("")}</div>`;
  }).catch(() => { source = `// Could not load src/systems/${en.mod}.ts. Start the site with "bun run site".`; });

  // theorems are read straight from the Lean files: a doc comment followed by `theorem name`, kept with its line for the GitHub link
  const theorems = (text: string, file: string): Thm[] => [...text.matchAll(/\/--\s*((?:(?!-\/)[^])*?)\s*-\/\s*theorem\s+([\w.']+)/g)]
    .map((m) => ({ name: m[2], doc: m[1].replace(/\s+/g, " "), file, line: text.slice(0, m.index! + m[0].lastIndexOf("theorem")).split("\n").length }));
  const leanText = (name: string) => fetch(`/lean/${name}`).then((r) => (r.ok ? r.text() : ""), () => "");
  Promise.all([leanText(en.mod), leanText("Counterexamples")]).then(([own, all]) => {
    proved = theorems(own, Lean); refuted = theorems(all, "Counterexamples").filter((t) => t.name.startsWith(Lean + "."));
    drawProps(); // fills the Lean column
    const others = [...proved, ...refuted].filter((t) => !props.some((x) => leanFor(x.key)?.[1] === t)); // theorems not about one of the properties above
    if (others.length) $("proved").innerHTML = `<div class="label" style="margin:24px 0 12px">Also proved in Lean</div><div class="cells">${others.map((t) => `<a class="cell" href="${thmUrl(t)}" target="_blank" rel="noopener"><p style="color:var(--fg)">${esc(t.doc)}</p><span class="badge" style="align-self:flex-start">theorem ${esc(t.name)} ↗</span></a>`).join("")}</div>`;
  });

  // ----- controls -----
  const load = (k: string) => { e = structuredClone(presets.find((x) => x.key === k)!); preset = k; reset(); };
  $("presets").querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => load(b.dataset.k!)));
  document.querySelectorAll<HTMLButtonElement>("[data-load]").forEach((b) => (b.onclick = () => { load(b.dataset.load!); $("example").scrollIntoView(); }));
  $("back").onclick = () => go(phase - 1);
  $("next").onclick = () => go(phase === frames.length - 1 ? 0 : phase + 1);
  const seats = (d: number) => { const max = Math.min(SEAT_MAX[en.scen], en.scen === "committee" ? e.options.length - 1 : 99), s = Math.max(en.scen === "mixed" ? 0 : 1, Math.min(max, p.seats + d)); if (s !== p.seats) { p.seats = s; reset(); } };
  if (en.seats) { $("seatsDown").onclick = () => seats(-1); $("seatsUp").onclick = () => seats(1); }
  if (en.random) $("reseed").onclick = () => { p.seed++; const keep = phase; recount(); phase = Math.min(keep, frames.length - 1); update(); };
  const st = $("stage");
  st.onpointerover = (ev) => { const i = (ev.target as HTMLElement).dataset.i; if (!pinned && i && en.kind !== "pool") { follow = dg()[+i]; update(); } };
  st.onpointerleave = () => { if (!pinned) { follow = null; update(); } };
  st.onclick = (ev) => { const i = (ev.target as HTMLElement).dataset.i; if (en.kind === "pool") return;
    if (i) { const g = dg()[+i]; pinned = !(pinned && follow === g); follow = pinned ? g : null; } else { pinned = false; follow = null; } update(); };

  // ----- tools: input from an agent is untrusted, so shapes are checked here and ballots by the library itself -----
  const readGroups = (input: any, max: number): Group[] => {
    if (!Array.isArray(input.groups) || !input.groups.length || input.groups.length > 12) fail("groups must be an array of 1 to 12 ballot groups");
    const strs = (v: unknown, f: string) => (Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === "string") ? (v as string[]) : fail(`${f} must be an array of option names`));
    const gs: Group[] = input.groups.map((g: any, i: number) => {
      const count = g?.voters ?? g?.count; if (!Number.isInteger(count) || count < 0 || count > max) fail(`group ${i}: voters must be a whole number from 0 to ${max}`);
      const out: Group = { count };
      if (g.ranking !== undefined) out.ranking = strs(g.ranking, "ranking"); if (g.approve !== undefined) out.approve = strs(g.approve, "approve");
      for (const k of ["choice", "against", "region", "district"] as const) if (g[k] !== undefined) out[k] = typeof g[k] === "string" ? g[k] : fail(`${k} must be a string`);
      if (g.scores !== undefined) out.scores = g.scores && typeof g.scores === "object" && Object.values(g.scores).every((v) => typeof v === "number" && Number.isFinite(v)) ? g.scores : fail("scores must map option names to numbers");
      if (g.delegate !== undefined) out.delegate = Number.isInteger(g.delegate) && g.delegate >= 0 && g.delegate < input.groups.length ? g.delegate : fail("delegate must be the index of another group");
      return out;
    });
    if (gs.reduce((s, g) => s + g.count, 0) > max) fail(`at most ${max} voters in total`);
    return gs;
  };
  const example = { groups: e.groups.map((g) => ({ voters: g.count, ...g, count: undefined })) };
  const groupSchema = { type: "array", minItems: 1, maxItems: 12, description: "Groups of identical voters. Use the same fields as ballotGroups in get_election_state.", items: { type: "object", required: ["voters"], properties: { voters: { type: "integer", minimum: 0 }, ranking: { type: "array", items: { type: "string" } }, approve: { type: "array", items: { type: "string" } }, scores: { type: "object" }, choice: { type: "string" }, region: { type: "string" }, district: { type: "string" }, delegate: { type: "integer" } } } };
  const tools: Tool[] = [
    { name: "get_election_state", readOnly: true, sample: {}, description: `Read the ${en.name} example on this page: the ballot groups, the step on screen, its tallies and narration, and the library's result.`, inputSchema: { type: "object", properties: {} }, run: snapshot },
    ...(en.kind === "pool" ? [] : [{ name: "set_ballot_groups", readOnly: false, sample: example, description: "Replace the 100 voters in the example with new ballot groups and restart the count. Voter counts must sum to 100, and the options must be the ones already on the page.",
      inputSchema: { type: "object", required: ["groups"], properties: { groups: groupSchema } },
      run: (input: any) => { const groups = readGroups(input, 100); if (groups.reduce((s, g) => s + g.count, 0) !== 100) fail("voter counts must sum to 100");
        const trial = { ...e, groups }; run(en, trial, p); e = trial; preset = null; reset(); return snapshot(); } } as Tool]),
    { name: "go_to_step", readOnly: false, sample: { step: "end" }, description: "Move the example to a step so the person watching sees it. 0 is the uncounted start and \"end\" is the result. Returns the state at that step.",
      inputSchema: { type: "object", required: ["step"], properties: { step: { anyOf: [{ type: "integer", minimum: 0 }, { const: "end" }] } } },
      run: (input: any) => { const s = input.step === "end" ? frames.length - 1 : input.step; if (!Number.isInteger(s) || s < 0 || s >= frames.length) fail(`step must be 0 to ${frames.length - 1} or "end"`); go(s); return snapshot(); } },
    { name: "count_election", readOnly: true, sample: en.kind === "pool" ? { seats: 3, seed: 1 } : { ...example, ...(en.seats ? { seats: p.seats } : {}) },
      description: `Count an election with ${en.name} using the library, without changing the page. Returns the library's result. Use it to generate test vectors for your own implementation.`,
      inputSchema: { type: "object", properties: { options: { type: "array", items: { type: "string" }, description: "Defaults to the options on the page." }, groups: groupSchema, seats: { type: "integer", minimum: 0 }, seed: { type: "integer" } } },
      run: (input: any) => { const options = input.options === undefined ? e.options : Array.isArray(input.options) && input.options.length && input.options.length <= 60 && input.options.every((x: unknown) => typeof x === "string" && x) ? input.options : fail("options must be 1 to 60 names");
        const q = { seats: input.seats ?? p.seats, seed: input.seed ?? p.seed }; if (!Number.isInteger(q.seats) || q.seats < 0 || q.seats > 50 || !Number.isInteger(q.seed)) fail("seats must be 0 to 50 and seed a whole number");
        return run(en, { ...e, options, groups: en.kind === "pool" ? e.groups : readGroups(input, 2000) }, q); } },
    { name: "get_reference_implementation", readOnly: true, sample: {}, description: `Get the TypeScript reference implementation of ${en.name}, a usage example, the decisions it makes where the rules are silent, and test vectors.`, inputSchema: { type: "object", properties: {} },
      run: async () => { await loaded; return { language: "typescript", file: `src/systems/${en.mod}.ts`, source, usage: usage(), decisions: en.decisions.map((k) => ({ question: DECISIONS[k][0], answer: DECISIONS[k][1] })), testVectors: vectors() }; } },
    { name: "check_properties", readOnly: true, sample: {}, description: `Property-test ${en.name} on random elections with the library. For each voting-theory property, returns how many random elections it survived or the smallest counterexample found, as ballots you can replay.`, inputSchema: { type: "object", properties: {} }, run: () => search },
    ...navTools,
  ];

  // links can open a page on a given electorate and step: /?system=irv&preset=cycle&step=end
  const want = query.get("preset"); if (want && presets.some((x) => x.key === want)) { e = structuredClone(presets.find((x) => x.key === want)!); preset = want; }
  recount(); const step = query.get("step"); if (step) phase = step === "end" ? frames.length - 1 : Math.max(0, Math.min(frames.length - 1, +step || 0));
  $("factWin").textContent = winners(); update(); drawProps(); mountTools(tools); search = searched();
}

const entry = byKey(query.get("system"));
entry ? systemPage(entry) : indexPage();

// each system page gets its own meta description; the home page keeps the one written in index.html (pages change by full load)
function describe(text: string) { document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = text; }
