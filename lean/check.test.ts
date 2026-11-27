// Differential test: the Lean model of each system must return what the TypeScript library returns,
// on every example electorate from the site and on random ones. This is what ties the Lean theorems
// to the code people actually run. Build the checker first with `bun run lean`; without it these tests skip.
import { test, expect } from "bun:test";
import { existsSync } from "fs";
import { CATALOG } from "../site/catalog";
import { presetsFor, run, Electorate, Entry, Params, DISTRICTS, REGIONS } from "../site/model";
import { electorate, canBePartial } from "../site/properties";

const bin = process.env.LEAN_CHECK ?? `${import.meta.dir}/.lake/build/bin/check`; // LEAN_CHECK points at a checker built elsewhere
const RANDOM = 60;
// Systems where the two are allowed to differ, and why. Everything else must agree exactly.
export const DIVERGES: Record<string, string> = {
  // The library bisects divisors in floating point; exact arithmetic lands on the other side of some rounding ties
  // (about 1% of small random elections, nearly all of them cases where the library's own table misses its totals).
  biproportional: "float bisection versus exact arithmetic at rounding ties",
};

// ---------- one election as a line for the checker: system|n|seats|seed|extra|count:ballot;… ----------
const extra = (d: any): number[] => (d.kind ? [d.kind === "mmp" ? 1 : 0, Object.keys(d.districts).length] : d.regions ? Object.values<number>(d.regions)
  : ["weights", "maxScore", "credits", "points", "votesPerBallot"].flatMap((k) => (d[k] === undefined ? [] : [d[k]].flat()))).map((v) => (Number.isFinite(v) ? v : -1));
export function encode(en: Entry, e: Electorate, p: Params): string {
  const at = (o: string) => e.options.indexOf(o), start = e.groups.map((_, i) => e.groups.slice(0, i).reduce((s, g) => s + g.count, 0));
  const groups = en.kind === "pool" ? [] : e.groups.flatMap((g, gi): string[] => {
    if (!g.count) return [];
    if (en.kind === "liquid") return Array.from({ length: g.count }, (_, j) => `1:${start[gi] + j},${g.choice ? at(g.choice) : -1},${g.delegate === undefined ? -1 : e.groups[g.delegate]?.count ? start[g.delegate] : 100000 + g.delegate}`);
    const b = en.ballot(g, gi, 0, e, p), s = b.selection;
    const ints = en.kind === "mixed" ? [DISTRICTS.indexOf(b.district), at(s), at(s)] : en.kind === "biprop" ? [at(s), Object.keys(REGIONS).indexOf(b.region)]
      : typeof s === "string" ? [at(s)] : s.every((x: any) => typeof x === "string") ? s.map(at) : e.options.map((o) => s.find((x: any) => x.selection === o)?.score ?? 0);
    return [`${g.count}:${ints.join(",")}`];
  });
  return [en.mod, e.options.length, p.seats, p.seed, extra(en.def(e, p)).join(","), groups.join(";")].join("|");
}
// the library's result in the checker's text form; chances are compared as numbers
export function decode(en: Entry, e: Electorate, p: Params, res: any): string {
  const at = (o: string) => e.options.indexOf(o), ids = (xs: string[]) => xs.map(at).join(","), per = (s: Record<string, number>) => e.options.map((o) => s[o]).join(",");
  if (res.result === "winner") return `winner ${at(res.winner)}`;
  if (res.result === "tie") return `tie ${ids(res.ties)}`;
  if (res.result === "winners") return `winners ${ids(res.winners)}`;
  if (res.result === "seats") return `seats ${per(res.seats)}`;
  if (res.result === "lottery") return `lottery ${e.options.map((o) => res.probabilities[o].toFixed(6)).join(",")}`;
  if (res.result === "seats-by-region") return `regions ${Object.keys(REGIONS).map((r) => per(res.seats[r])).join(";")}`;
  if (res.result === "mixed") { const d = en.def(e, p).districts; return `mixed ${DISTRICTS.map((x) => (res.districtWinners[x] ? at(d[x][res.districtWinners[x]]) : "-")).join(",")} ${per(res.seats)}`; }
  return res.result;
}
const numeric = (s: string) => s.replace(/(-?\d+)\/(\d+)/g, (_m, a, b) => (a / b).toFixed(6)).replace(/^(lottery )(.*)$/, (_m, h, v) => h + v.split(",").map((x: string) => (+x).toFixed(6)).join(","));

export function compare(en: Entry, cases: { e: Electorate; p: Params }[]) {
  const lines: string[] = [], want: string[] = [];
  for (const { e, p } of cases) { let res: any; try { res = run(en, e, p); } catch { continue; } lines.push(encode(en, e, p)); want.push(decode(en, e, p, res)); }
  const got = Bun.spawnSync([bin], { stdin: Buffer.from(lines.join("\n") + "\n") }).stdout.toString().trim().split("\n");
  return lines.map((line, i) => ({ line, lean: numeric(got[i] ?? "no answer"), ts: want[i] })).filter((x) => x.lean !== x.ts);
}
export const casesFor = (en: Entry, random = RANDOM) => [
  ...presetsFor(en).flatMap((e) => [...new Set([en.seats ?? 1, ...(en.seats ? [1, 2] : [])])].map((seats) => ({ e, p: { seats, seed: 7 } }))),
  ...(canBePartial(en) ? [false, true] : [false]).flatMap((partial) => Array.from({ length: random }, (_, i) => { const x = electorate(en, i, partial); return { e: x.e, p: { seats: x.seats, seed: en.random ? i + 1 : 7 } }; })),
];

const built = existsSync(bin);
if (!built) test.skip("Lean checker not built (run `bun run lean`)", () => {});
else for (const en of CATALOG)
  test(`${en.key}: Lean agrees with the library`, () => {
    const cases = casesFor(en), wrong = compare(en, cases);
    if (DIVERGES[en.mod]) return expect(wrong.length).toBeLessThan(cases.length / 10); // allowed to differ, but only rarely
    expect(wrong.slice(0, 3)).toEqual([]);
  }, 120000);
