// Browser side of the explainer site: one template for every system, driven by catalog.ts and model.ts.
import { CATALOG, CATEGORIES, DECISIONS, byKey } from "./catalog";
import { presetsFor, run, makeCtx, choice, Electorate, Entry, Frame, Group, Params } from "./model";
import { propsFor, hunt, canBePartial, Counter, Prop } from "./properties";

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const app = $("app");
const query = new URLSearchParams(location.search);
const href = (key: string) => `/?system=${key}`;
const SEP = `<div class="sep" aria-hidden="true"></div>`;
const section = (id: string, label: string, title: string, sub: string, body: string) =>
  `<section class="sec" id="${id}"><header><div class="label">${label}</div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}</header>${body}</section>`;

// ---------- WebMCP ----------
type Tool = { name: string; description: string; readOnly: boolean; sample: unknown; inputSchema: object; run: (input: any) => unknown };
const fail = (m: string): never => { throw new Error(m); };
function mountTools(tools: Tool[]) {
  const call = async (t: Tool, input: unknown) => { try { return await t.run(input && typeof input === "object" ? input : {}); } catch (e) { return { error: (e as Error).message }; } };
  $("tools").innerHTML = tools.map((t, i) => `<div class="tool"><div class="head"><h3>${t.name}</h3><span class="badge">${t.readOnly ? "read only" : "changes the page"}</span></div>
    <p>${esc(t.description)}</p><label class="label" for="in${i}">Input</label><textarea id="in${i}" spellcheck="false">${esc(JSON.stringify(t.sample))}</textarea>
    <div><button class="pill sm" data-t="${i}">Run tool</button></div><pre id="out${i}" hidden></pre></div>`).join("");
  $("tools").querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = async () => {
    const i = +b.dataset.t!, out = $("out" + i); let input: unknown; out.hidden = false;
    try { input = JSON.parse(($("in" + i) as HTMLTextAreaElement).value || "{}"); } catch { out.textContent = "Input is not valid JSON."; return; }
    out.textContent = JSON.stringify(await call(tools[i], input), null, 1);
  }));
  (async () => {
    // Current drafts put the API on document.modelContext; earlier previews used navigator.modelContext.
    const mc = (document as any).modelContext ?? (navigator as any).modelContext, el = $("mcpStatus");
    if (!mc || typeof mc.registerTool !== "function") { el.textContent = "No WebMCP in this browser. The tools still run from the buttons below."; return; }
    let ok = 0, err = "";
    for (const t of tools) {
      try { await mc.registerTool({ name: t.name, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.readOnly }, execute: (input: unknown) => call(t, input) }); ok++; }
      catch (e) { err = (e as Error).message; }
    }
    el.classList.toggle("on", ok === tools.length);
    el.textContent = ok ? `${ok} of ${tools.length} tools registered with this browser.` : `WebMCP is present but registration was refused: ${err}`;
  })();
}
const toolsSection = (sub: string) => section("agents", "WebMCP", "Tools for an agent in the browser", sub, `<div><span class="status" id="mcpStatus">Checking for WebMCP…</span></div><div class="tools" id="tools"></div>`);
const listSystems = () => CATALOG.map((e) => ({ key: e.key, name: e.name, category: e.cat, summary: e.lede, url: location.origin + href(e.key) }));
const navTools: Tool[] = [
  { name: "list_systems", readOnly: true, sample: {}, description: "List every voting system on this site with its key, name, category, one-paragraph summary and page URL.", inputSchema: { type: "object", properties: {} }, run: listSystems },
  { name: "open_system", readOnly: false, sample: { key: "schulze" }, description: "Navigate this tab to the page for one voting system. Use a key from list_systems.",
    inputSchema: { type: "object", required: ["key"], properties: { key: { type: "string" } } }, run: (i) => { const e = byKey(i.key) ?? fail(`unknown system "${i.key}"; call list_systems for the keys`); location.href = href(e.key); return { opening: e.name }; } },
];

// ---------- index ----------
function indexPage() {
  document.title = "Suffragium";
  app.innerHTML = `<nav><a class="brand" href="/">suffragium</a><div class="links"><a href="#systems">Systems</a><a href="#agents">Agent tools</a></div></nav>
  <section class="sec hero"><div><div class="label">${CATALOG.length} voting systems</div><h1>Every way to count a vote</h1>
    <p class="lede">One page per system: what it is, 100 voters you can count step by step, the decisions the rules leave to you, and the code.</p>
    <div class="cta"><a class="pill go" href="${href("irv")}">Start with instant runoff</a><a class="pill" href="#systems">Browse all</a></div></div>
    <dl class="cells facts">${CATEGORIES.map((cat) => `<div class="cell"><dt class="k">${cat}</dt><dd class="v">${CATALOG.filter((e) => e.cat === cat).length} systems</dd></div>`).join("")}</dl></section>${SEP}
  <section class="sec" id="systems"><header><div class="label">Catalogue</div><h2>Pick a system</h2><input class="search" id="q" type="search" placeholder="Filter by name, for example Borda" aria-label="Filter systems"></header>
    <div id="cats" style="display:flex;flex-direction:column;gap:36px"></div></section>${SEP}
  ${toolsSection("Every page registers its controls as WebMCP tools, so a browser agent can list the systems, open one, change its ballots and read the reference code without scraping the page.")}
  <footer><span class="mono">suffragium</span><span>Static pages served from this machine. No database.</span></footer>`;
  const draw = () => {
    const q = ($("q") as HTMLInputElement).value.trim().toLowerCase();
    $("cats").innerHTML = CATEGORIES.map((cat) => {
      const es = CATALOG.filter((e) => e.cat === cat && (!q || (e.name + " " + (e.aka ?? "") + " " + e.key).toLowerCase().includes(q)));
      return es.length ? `<div style="display:flex;flex-direction:column;gap:12px"><div class="label">${cat}</div><div class="cells sys">${es.map((e) => `<a class="cell" href="${href(e.key)}"><h3>${e.name}</h3><p>${esc(e.lede)}</p></a>`).join("")}</div></div>` : "";
    }).join("") || `<p class="sub">No system matches that.</p>`;
  };
  $("q").oninput = draw; draw();
  mountTools(navTools);
}

// ---------- one system ----------
const BALLOT: Record<Entry["kind"], string> = { ranked: "Ranked. Partial rankings allowed.", single: "One choice", against: "One choice: the option to vote against", approval: "Approve any number", scores: "A score for each option",
  party: "One party", mixed: "A local candidate and a party list", biprop: "One party, counted within a region", liquid: "A choice, or a delegate", pool: "None. Nobody votes." };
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
  document.title = `${en.name} · Suffragium`;
  const presets = presetsFor(en), at = CATALOG.indexOf(en), prev = CATALOG[(at + CATALOG.length - 1) % CATALOG.length], next = CATALOG[(at + 1) % CATALOG.length];
  let e: Electorate = structuredClone(presets[0]), preset: string | null = presets[0].key, p: Params = { seats: en.seats ?? 1, seed: 7 };
  let phase = 0, follow: number | null = null, pinned = false, frames: Frame[] = [], res: any = null, slots: Record<string, number[]>[] = [], source = "", lean = "";
  const Lean = en.mod[0].toUpperCase() + en.mod.slice(1);
  const color = (o?: string) => (o && en.kind !== "pool" && e.options.includes(o) ? `var(--c${e.options.indexOf(o) % 6})` : "var(--unc)");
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
  const usage = () => {
    const v = en.kind === "pool" ? "citizens" : /parties/.test(en.defCode(e, p)) ? "parties" : "options", first = e.groups.find((g) => g.count > 0)!;
    const opts = en.kind === "pool" ? `Array.from({ length: 100 }, (_, i) => \`Citizen \${i + 1}\`)` : JSON.stringify(e.options);
    return `import { ${en.mod} } from "suffragium";\n\nconst ${v} = ${opts};\n` + (en.kind === "mixed" ? `// district → candidate → party\nconst districts = ${JSON.stringify(Object.fromEntries(["North", "South", "East"].map((d) => [d, Object.fromEntries(e.options.map((x) => [`${x} (${d})`, x]))])), null, 1).replace(/\n\s+/g, " ")};\n` : "") +
      `let election = ${en.mod}.startElection(${en.mod}.${en.defCode(e, p)});\n\n` +
      (en.kind === "pool" ? `${en.mod}.getCommitteeResults(election, ${p.seats});\n` : `// castBallot returns a Result: invalid ballots are rejected, not thrown.\nconst cast = ${en.mod}.castBallot(election, ${JSON.stringify(en.ballot(first, e.groups.indexOf(first), 0, e, p))});\nif (cast.result === "success") election = cast.data;\n// ...cast the other ${dg().length - 1} ballots the same way\n\n${en.mod}.getElectionResults(election);\n`) +
      `// ${JSON.stringify(res)}`;
  };
  const ballotsOf = (el: Electorate) => el.groups.filter((g) => g.count).map((g, gi) => ({ count: g.count, ballot: en.ballot(g, gi, 0, el, p) }));
  const vectors = () => presets.map((el) => { let expected: unknown; try { expected = run(en, el, p); } catch (err) { expected = { error: (err as Error).message }; }
    return { name: el.key, ...(en.kind === "pool" ? { pool: el.options.length } : { options: el.options }), ...(en.seats ? { seats: p.seats } : {}), ...(en.random ? { seed: p.seed } : {}), ...(en.kind === "pool" ? {} : { ballots: ballotsOf(el) }), expected }; });
  const compact = (v: unknown) => JSON.stringify(v, null, 1).replace(/\{\n\s+"count"[^]*?\n\s{3}\}/g, (m) => m.replace(/\n\s+/g, " ")).replace(/"expected": \{[^]*?\n \}/g, (m) => m.replace(/\n\s+/g, " ").replace(/\n \}$/, " }\n }").replace(/ \}$/, " }"));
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
    $("rows").innerHTML = e.groups.map((g, i) => `<div class="brow"><button data-g="${i}" data-d="-1" aria-label="One fewer voter in this group">−</button><span class="n">${g.count}</span><button data-g="${i}" data-d="1" aria-label="One more voter in this group">+</button><i class="sw" style="background:${color(choice(g))}"></i><span>${esc(en.text(g))}</span></div>`).join("");
    $("rows").querySelectorAll<HTMLButtonElement>("button").forEach((x) => (x.onclick = () => nudge(+x.dataset.g!, +x.dataset.d!)));
    if (file !== 0) showFile(file);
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
  const propsJson = () => found.map((f) => ({ property: f.prop.name, statement: f.prop.says, holds: !f.counter, ...(!f.counter ? { electionsChecked: f.applied } : { ...(f.partial ? { onlyWithPartialBallots: true } : {}), why: f.counter.why,
    counterexample: f.counter.cases.map((x) => { const q = { seats: x.seats, seed: p.seed }; let result: unknown; try { result = run(en, x.e, q); } catch (err) { result = { error: (err as Error).message }; }
      return { label: x.label, options: x.e.options, ...(en.seats ? { seats: x.seats } : {}), ballots: x.e.groups.filter((g) => g.count).map((g, gi) => ({ count: g.count, ballot: en.ballot(g, gi, 0, x.e, q) })), result }; }) }) }));
  const drawProp = (f: Found) => { const el = $("prop-" + f.prop.key).querySelector(".pres")!;
    el.innerHTML = !f.counter ? `<span class="badge ok">${f.applied ? `Held in ${f.applied} random election${f.applied === 1 ? "" : "s"}` : "Did not come up in the random elections"}</span>`
      : `<span class="badge bad">${f.partial ? "Breaks with partial ballots" : "Breaks"}</span><p>${esc(f.counter.why)}.${f.partial ? " It held whenever every ballot ranked every option." : ""}</p><div class="cta">${f.counter.cases.map((x, i) => `<button class="pill sm" data-c="${i}">${esc(x.label)}</button>`).join("")}</div>`;
    el.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => { const x = f.counter!.cases[+b.dataset.c!]; e = structuredClone(x.e); p.seats = x.seats; preset = null; reset(); $("example").scrollIntoView(); })); };
  const searched = async () => {
    for (const prop of props) { const f: Found = { prop, applied: 0 };
      for (const partial of canBePartial(en) ? [false, true] : [false]) { const until = performance.now() + 700; // slow systems get fewer elections, and the count shown says how many
        for (let i = 0; i < 300 && !f.counter && performance.now() < until; i += 5) { const r = hunt(en, prop, i, i + 5, partial); if (!partial) f.applied += r.applied; if (r.counter) { f.counter = r.counter; f.partial = partial; } await new Promise((ok) => setTimeout(ok)); }
        if (f.counter) break; }
      found.push(f); drawProp(f); if (file === 3) showFile(3); }
    return propsJson();
  };
  let search: Promise<unknown>;

  // ----- page -----
  const winners = () => (!res ? "–" : ["winner", "tie", "nowinner"].includes(res.result) ? "One" : res.result === "winners" ? `A committee (${p.seats} seats here)` : res.result === "lottery" ? "One, drawn from a lottery" : "Seats for each party");
  app.innerHTML = `<nav><a class="brand" href="/">suffragium</a><div class="links"><a href="/#systems">All systems</a><a href="#how">How it counts</a><a href="#example">Example</a><a href="#decisions">Decisions</a><a href="#properties">Properties</a><a href="#implement">Implement</a><a href="#agents">Agent tools</a><a href="#sources">Sources</a></div></nav>
  <section class="sec hero" id="top"><div><div class="label">${en.cat}</div><h1>${en.name}</h1><p class="lede">${esc(en.lede)}</p>
    <div class="cta"><a class="pill go" href="#example">Run the example</a><a class="pill" href="#implement">Read the code</a></div>${en.aka ? `<div class="aka">Also called ${esc(en.aka)}.</div>` : ""}</div>
    <dl class="cells facts"><div class="cell"><dt class="k">Ballot</dt><dd class="v">${BALLOT[en.kind]}</dd></div><div class="cell"><dt class="k">Winners</dt><dd class="v" id="factWin"></dd></div>
      <div class="cell"><dt class="k">Counting cost</dt><dd class="v">${esc(en.cost)}</dd></div><div class="cell"><dt class="k">Library module</dt><dd class="v mono">${en.mod}</dd></div></dl></section>${SEP}
  ${section("how", "Description", "How it counts", "", `<ol class="cells">${en.steps.map((s, i) => `<li class="cell"><span class="step">${String(i + 1).padStart(2, "0")}</span><p style="color:var(--fg)">${esc(s)}</p></li>`).join("")}</ol>`)}${SEP}
  <section class="sec" id="example"><header><div class="label">Example election</div><h2 id="exTitle"></h2><p class="sub" id="exSub"></p></header>
    <div class="frame"><div class="frame-in">
      <div class="bar"><span class="label">Electorate</span><div class="chips" id="presets" role="group" aria-label="Example electorates">${presets.map((x) => `<button class="chip" data-k="${x.key}">${x.name}</button>`).join("")}</div><span class="grow"></span>
        ${en.seats ? `<span class="stepper"><button id="seatsDown" aria-label="One fewer seat">−</button><span id="seatsN"></span><button id="seatsUp" aria-label="One more seat">+</button></span>` : ""}
        ${en.random ? `<span class="stepper"><span id="seedN"></span><button class="chip" id="reseed">Draw again</button></span>` : ""}</div>
      <div class="bar"><div class="chips" id="pips" role="group" aria-label="Step"></div><span class="grow"></span><button class="pill sm" id="back">Back</button><button class="pill sm go" id="next"></button></div>
      <div class="stage-pad"><div class="stage" id="stage"><div class="maj off" id="maj"><span></span></div>${Array.from({ length: 100 }, (_, i) => `<div class="dotv" data-i="${i}"></div>`).join("")}</div></div>
      <div class="tallies" id="tallies"></div><div class="bars" id="bars" hidden></div>
      <div class="under"><div><p class="narr" id="narr"></p><p class="note" id="note"></p></div><div><span class="label">State your code holds</span><dl class="state" id="state"></dl></div></div>
      <div class="editor" role="group" aria-label="Voter groups" ${en.kind === "pool" ? "hidden" : ""}><span class="label">Ballots (the total stays the same)</span><div id="rows"></div></div>
    </div></div>
    <p class="note" style="min-height:0">${en.kind === "pool" ? "Selected citizens are shown in orange." : "A dot's outside colour is where its ballot counts now. Its centre is that voter's first choice. Faded dots count for less than a full vote."}</p></section>${SEP}
  ${section("decisions", "Before you build it", "Decisions the rules leave to you", "A short description of the method is silent on these. Each can change the result on some set of ballots, so decide, document and test them.",
    `<div class="cells">${en.decisions.map((k) => DECISIONS[k]).map(([t, body, pk]) => `<div class="cell"><h3>${t}</h3><p>${body}</p>${pk && presets.some((x) => x.key === pk) ? `<div><button class="pill sm" data-load="${pk}">Load this case</button></div>` : ""}</div>`).join("")}</div><div id="shortcuts"></div>`)}${SEP}
  ${section("properties", "Property tests", "What always holds, and what breaks", "Each property is being checked right now on random elections, using the library in this page. A failure is shrunk to the smallest election that still shows it. Load one to watch it happen in the example above.",
    `<div class="cells">${props.map((x) => `<div class="cell" id="prop-${x.key}"><h3>${x.name}</h3><p>${x.says}</p><div class="pres"><span class="badge">Checking…</span></div></div>`).join("")}</div><div id="proved"></div>`)}${SEP}
  ${section("implement", "Sources / Code", "Implement it", "The reference implementation is loaded from this repository. Test vectors are generated on this page by running the library on the example electorates.",
    `<div class="frame"><div class="frame-in"><div class="split"><div class="desc" id="desc"></div><div><div class="bar"><div class="tabs" id="tabs"></div><span class="grow"></span><button class="pill sm" id="copy">Copy</button></div><pre id="code" tabindex="0"></pre></div></div></div></div>`)}${SEP}
  ${toolsSection("This page registers its controls as WebMCP tools, so a browser agent can read the count, change the ballots and fetch the reference code without scraping the page. Run each tool here to see exactly what an agent receives.")}${SEP}
  ${section("sources", "Sources", "Where this comes from", "", `<div class="rows" id="srcRows"><div><span>Reference implementation</span><small>suffragium / src/systems/${en.mod}.ts</small></div></div>`)}
  <footer><a href="${href(prev.key)}">← ${prev.name}</a><a href="/">All ${CATALOG.length} systems</a><a href="${href(next.key)}">${next.name} →</a></footer>`;

  // ----- code panel -----
  const FILES: [string, string, string, () => string][] = [
    [`${en.mod}.ts`, "The implementation", "The library source for this system, as it is in the repository right now.", () => source || "Loading…"],
    ["usage.ts", "Calling the library", "Create the definition, cast ballots, read the result. This uses the electorate shown in the example.", usage],
    ["test-vectors.json", "Test vectors", "Each example electorate with the result the library returns for it. Use them as fixtures for your own implementation.", () => compact(vectors())],
    ["properties.json", "Property tests", "Each property with the number of random elections it survived, or the smallest election found that breaks it. The counterexamples are the edge cases worth a regression test.", () => (found.length < props.length ? `Searching… ${found.length} of ${props.length} properties checked.` : compact(propsJson()))],
    [`${Lean}.lean`, "Lean model", "The same rule written in Lean 4, with the theorems proved about it. A test feeds it the same elections as the TypeScript and requires the same answers, so the theorems describe the code you run.", () => lean || "Loading…"],
  ];
  let file = 0;
  function showFile(i: number) {
    file = i; $("code").textContent = FILES[i][3]();
    $("tabs").innerHTML = FILES.map(([f], j) => `<button data-f="${j}" aria-pressed="${j === i}">${f}</button>`).join("");
    $("desc").innerHTML = FILES.map(([, t, d], j) => `<button data-f="${j}" aria-pressed="${j === i}"><b>${t}</b><span>${d}</span></button>`).join("");
    document.querySelectorAll<HTMLButtonElement>("#tabs button, #desc button").forEach((b) => (b.onclick = () => showFile(+b.dataset.f!)));
  }
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("code").textContent ?? ""); $("copy").textContent = "Copied"; }
    catch { const rg = document.createRange(); rg.selectNodeContents($("code")); const s = getSelection()!; s.removeAllRanges(); s.addRange(rg); $("copy").textContent = "Selected"; }
    setTimeout(() => ($("copy").textContent = "Copy"), 1400);
  };
  const loaded = fetch(`/source/${en.mod}`).then((r) => (r.ok ? r.text() : Promise.reject())).then((text) => {
    source = text;
    const urls = [...new Set([...text.matchAll(/^\s*\/\/.*?(https?:\/\/\S+)/gm)].map((m) => m[1].replace(/[).,]+$/, "")))];
    $("srcRows").insertAdjacentHTML("beforeend", urls.map((u) => { const url = new URL(u), title = decodeURIComponent((url.hash ? url.hash.slice(1) : url.pathname.split("/").pop()) || url.hostname).replace(/_/g, " ");
      return `<a href="${esc(u)}" target="_blank" rel="noopener"><span>${esc(title)}</span><small>${esc(url.hostname.replace(/^(www|en)\./, ""))}</small></a>`; }).join(""));
    const cuts = [...text.matchAll(/\/\/ ponytail: (.+)/g)].map((m) => m[1]);
    if (cuts.length) $("shortcuts").innerHTML = `<div class="label" style="margin:8px 0 12px">Shortcuts this implementation takes</div><div class="cells">${cuts.map((x) => `<div class="cell"><p>${esc(x[0].toUpperCase() + x.slice(1))}.</p></div>`).join("")}</div>`;
  }).catch(() => { source = `// Could not load src/systems/${en.mod}.ts. Start the site with "bun run site".`; }).finally(() => file === 0 && showFile(0));

  // theorems are read straight from the Lean files: a doc comment followed by `theorem name`
  const theorems = (text: string) => [...text.matchAll(/\/--\s*((?:(?!-\/)[^])*?)\s*-\/\s*theorem\s+([\w.']+)/g)].map((m) => [m[2], m[1].replace(/\s+/g, " ")]);
  const leanText = (name: string) => fetch(`/lean/${name}`).then((r) => (r.ok ? r.text() : ""), () => "");
  const LEAN_NAME: Record<string, string> = { anonymity: "anonymous" }; // property key → theorem name, where they differ
  Promise.all([leanText(en.mod), leanText("Counterexamples")]).then(([own, all]) => {
    lean = own || `-- Could not load lean/Suffragium/${Lean}.lean.`; if (file === 4) showFile(4); if (!own) return;
    const proved = theorems(own), refuted = theorems(all).filter(([name]) => name.startsWith(Lean + ".")), cell = ([name, doc]: string[]) => `<div class="cell"><p style="color:var(--fg)">${esc(doc)}</p><span class="badge" style="align-self:flex-start">theorem ${esc(name)}</span></div>`;
    $("proved").innerHTML = (proved.length ? `<div class="label" style="margin:24px 0 12px">Proved in Lean for every possible election</div><div class="cells">${proved.map(cell).join("")}</div>` : "")
      + (refuted.length ? `<div class="label" style="margin:24px 0 12px">Counterexamples checked in Lean</div><div class="cells">${refuted.map(cell).join("")}</div>` : "");
    for (const x of props) { const name = LEAN_NAME[x.key] ?? x.key, tag = proved.some(([t]) => t === name) ? "Proved in Lean" : refuted.some(([t]) => t === `${Lean}.not_${x.key}`) ? "Counterexample checked in Lean" : "";
      if (tag) $("prop-" + x.key).querySelector("h3")!.insertAdjacentHTML("afterend", `<span class="badge ${tag[0] === "P" ? "ok" : "bad"}" style="align-self:flex-start">${tag}</span>`); }
    $("srcRows").insertAdjacentHTML("beforeend", `<div><span>Lean model and proofs</span><small>suffragium / lean/Suffragium/${Lean}.lean</small></div>`);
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
  $("factWin").textContent = winners(); showFile(0); update(); mountTools(tools); search = searched();
}

const entry = byKey(query.get("system"));
entry ? systemPage(entry) : indexPage();
