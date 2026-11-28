// Every page, on every example electorate: the animation builds, every dot has a place,
// and where the page counts the result itself it agrees with the library.
import { test, expect } from "bun:test";
import { CATALOG } from "./catalog";
import { presetsFor, run, makeCtx, Electorate, Entry } from "./model";

const check = (en: Entry, e: Electorate, seats: number) => {
  const p = { seats, seed: 7 }, res = run(en, e, p), c = makeCtx(en, e, p, res), frames = en.build(c);
  expect(frames.length).toBeGreaterThan(1);
  for (const f of frames) {
    expect(f.at.length).toBe(c.n);
    const keys = new Set(f.cols.map((x) => x.key));
    if (f.cols.length) for (const k of f.at) expect(keys.has(k)).toBe(true);
    expect(typeof f.say).toBe("string");
  }
  if (c.claim !== undefined) expect(c.claim).toEqual(res);
};

test("catalog covers every library module", async () => {
  const S = await import("../src/index");
  expect(Object.keys(S).filter((m) => !CATALOG.some((e) => e.mod === m))).toEqual([]);
  expect(new Set(CATALOG.map((e) => e.key)).size).toBe(CATALOG.length);
});

for (const en of CATALOG)
  test(`${en.key} builds and matches the library`, () => {
    for (const e of presetsFor(en)) {
      check(en, e, en.seats ?? 1);
      if (en.seats) for (const s of [1, 2]) check(en, e, s);
      // nudge the group sizes around so ties and reorderings get exercised too
      for (let k = 1; k <= (en.key === "dodgson" ? 0 : 6); k++) { // dodgson's search is slow; presets are enough
        const groups = e.groups.map((g) => ({ ...g }));
        if (groups.length < 2) continue;
        const a = k % groups.length, b = (k * 2 + 1) % groups.length, d = Math.min(groups[a].count, k * 3);
        if (a === b) continue;
        groups[a].count -= d; groups[b].count += d;
        check(en, { ...e, groups }, en.seats ?? 1);
      }
    }
  }, 30000);

test("agent search ranks the named system first and reports no results plainly", async () => {
  const { search } = await import("./worker");
  const docs = [{ name: "Borda", url: "/b", lede: "points", text: "points per rank; unlike instant runoff" }, { name: "Instant Runoff", url: "/i", lede: "eliminate", text: "eliminate the last" }];
  const out = search(docs, "instant\nrunoff");
  expect(out.startsWith('# Search results for: "instant runoff"')).toBe(true);
  expect(out.indexOf("/i")).toBeLessThan(out.indexOf("/b"));
  expect(search(docs, "zzz")).toContain("No results.");
});

test("the MCP endpoint lists its tools and answers a tool call from the built files", async () => {
  const { mcp } = await import("./worker");
  const env = { ASSETS: { fetch: async (u: any) => (String(u).endsWith("/md/irv.md") ? new Response("# Instant Runoff") : new Response("no", { status: 404 })) } };
  const call = async (body: object) => (await mcp(new Request("https://x/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }) }), env)).json() as any;
  expect((await call({ method: "tools/list" })).result.tools.map((t: any) => t.name)).toEqual(["list_systems", "search_systems", "get_system"]);
  expect((await call({ method: "tools/call", params: { name: "get_system", arguments: { key: "irv" } } })).result.content[0].text).toBe("# Instant Runoff");
  expect((await call({ method: "tools/call", params: { name: "get_system", arguments: { key: "../x" } } })).result.isError).toBe(true);
  expect((await call({ method: "nope" })).error.code).toBe(-32601);
});
