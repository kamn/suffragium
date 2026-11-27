// Pure model for the explainer site: example electorates, how each system's page is counted and
// animated. No DOM in here, so `bun test` can check every page against the library.
import * as S from "../src/index";
import { pairwise, firstChoices, bordaScores, sharedBordaScores, smithSet, condorcetWinner, beats, best, lowest, toResult, topK, zeroes, combinations } from "../src/systems/helpers";
import { dodgsonScore } from "../src/systems/dodgson";
import { gmjScore } from "../src/systems/graduatedMajorityJudgment";

export type Group = {
  count: number; ranking?: string[]; approve?: string[]; scores?: Record<string, number>; choice?: string; against?: string;
  region?: string; district?: string; delegate?: number;
};
export type Electorate = { key: string; name: string; options: string[]; groups: Group[]; kinds?: string[] };
export type Params = { seats: number; seed: number };
export type Col = { key: string; title: string; color?: string; value?: string | number; tag?: string; tone?: "win" | "out" };
export type Bars = { title: string; rows: { name: string; value: number; color?: string; tone?: "win" | "out"; text?: string }[]; mark?: { value: number; label: string } };
export type Frame = {
  chip: string; enter: string; cols: Col[]; at: string[]; fill?: (string | undefined)[]; weight?: number[];
  line?: { dots: number; label: string }; bars?: Bars; say: string; state: [string, string][];
};
export type Kind = "ranked" | "single" | "against" | "approval" | "scores" | "party" | "mixed" | "biprop" | "liquid" | "pool";
export type Entry = {
  key: string; mod: string; name: string; cat: string; aka?: string; lede: string; cost: string; steps: string[];
  kind: Kind; scen: "single" | "committee" | "party" | "mixed" | "biprop" | "liquid" | "pool";
  seats?: number; random?: boolean; decisions: string[];
  def: (e: Electorate, p: Params) => any; defCode: (e: Electorate, p: Params) => string;
  ballot: (g: Group, gi: number, j: number, e: Electorate, p: Params) => any; text: (g: Group) => string;
  results?: (sys: any, election: any, p: Params) => any;
  build: (c: Ctx) => Frame[];
};

// ---------- ballots derived from one voter group ----------
export const rank = (g: Group) => g.ranking ?? (g.choice ? [g.choice] : []);
export const approve = (g: Group) => g.approve ?? rank(g).slice(0, 2);
export const choice = (g: Group) => g.choice ?? rank(g)[0];
export const against = (g: Group) => g.against ?? rank(g)[rank(g).length - 1];
const SCALE = [5, 3, 1];
export const scoresOf = (g: Group): Record<string, number> => g.scores ?? Object.fromEntries(rank(g).map((o, i) => [o, SCALE[i] ?? 0]));
const scoreBallot = (s: Record<string, number>) => ({ selection: Object.entries(s).map(([selection, score]) => ({ selection, score })) });
const byRank = (g: Group, pts: number[]) => Object.fromEntries(rank(g).flatMap((o, i) => (pts[i] ? [[o, pts[i]]] : [])));

// ---------- example electorates ----------
const r = (count: number, ...ranking: string[]): Group => ({ count, ranking });
export const CITIES = ["Memphis", "Nashville", "Chattanooga", "Knoxville"];
const [M, N, C, K] = CITIES;
export const PEOPLE = ["Ada", "Ben", "Cy", "Dee", "Eli", "Fay"];
const [Ada, Ben, Cy, Dee, Eli, Fay] = PEOPLE;
export const PARTIES = ["Alder", "Birch", "Cedar", "Dogwood", "Elm"];
const p5 = (...v: number[]): Group[] => v.map((count, i) => ({ count, choice: PARTIES[i] }));
const c3 = (count: number, ...ranking: string[]): Group => ({ count, ranking, approve: ranking, scores: Object.fromEntries(ranking.map((o, i) => [o, 5 - i])) });
const P3 = PARTIES.slice(0, 3);
export const DISTRICTS = ["North", "South", "East"];
export const REGIONS: Record<string, number> = { North: 4, South: 3 };

export const SCENARIOS: Record<Entry["scen"], Electorate[]> = {
  single: [
    { key: "tennessee", name: "Tennessee", options: CITIES, groups: [r(42, M, N, C, K), r(26, N, C, K, M), r(15, C, K, N, M), r(17, K, C, N, M)] },
    { key: "cycle", name: "Rock-paper-scissors", options: CITIES, groups: [r(35, M, N, C, K), r(33, N, C, M, K), r(32, C, M, N, K)] },
    { key: "tie-for-last", name: "Tie for last", options: CITIES, groups: [r(42, M, N, C, K), r(26, N, C, K, M), r(16, C, K, N, M), r(16, K, C, N, M)] },
    { key: "dead-heat", name: "Dead heat", options: CITIES, groups: [r(50, M, N, C, K), r(50, N, M, C, K)] },
    { key: "first-choice-only", name: "First choices only", kinds: ["ranked"], options: CITIES, groups: [r(42, M), r(26, N), r(15, C), r(17, K)] },
    { key: "landslide", name: "Landslide", options: CITIES, groups: [r(55, M, N, C, K), r(20, N, C, K, M), r(10, C, K, N, M), r(15, K, C, N, M)] },
  ],
  committee: [
    { key: "factions", name: "Three factions", options: PEOPLE, groups: [c3(36, Ada, Ben, Cy), c3(16, Ben, Ada, Cy), c3(26, Dee, Eli), c3(12, Eli, Dee), c3(10, Fay, Dee)] },
    { key: "majority-bloc", name: "One big bloc", options: PEOPLE, groups: [c3(60, Ada, Ben, Cy), c3(25, Dee, Eli), c3(15, Fay, Eli)] },
    { key: "three-way", name: "Three-way split", options: PEOPLE, groups: [c3(34, Ada, Ben), c3(33, Dee, Eli), c3(33, Fay, Cy)] },
  ],
  party: [
    { key: "five-parties", name: "Five parties", options: PARTIES, groups: p5(41, 29, 17, 9, 4) },
    { key: "two-big", name: "Two big parties", options: PARTIES, groups: p5(48, 44, 5, 2, 1) },
    { key: "even", name: "Nearly even", options: PARTIES, groups: p5(22, 21, 20, 19, 18) },
  ],
  mixed: [
    { key: "sweep", name: "District sweep", options: P3, groups: DISTRICTS.flatMap((district, d) => [[18, 12, 5], [14, 13, 6], [13, 12, 7]][d].map((count, i) => ({ count, district, choice: P3[i] }))) },
    { key: "split", name: "Split districts", options: P3, groups: DISTRICTS.flatMap((district, d) => [[20, 10, 5], [9, 18, 6], [8, 9, 15]][d].map((count, i) => ({ count, district, choice: P3[i] }))) },
  ],
  biprop: [
    { key: "two-regions", name: "Two regions", options: P3, groups: [[28, 20, 10], [12, 22, 8]].flatMap((v, ri) => v.map((count, i) => ({ count, region: Object.keys(REGIONS)[ri], choice: P3[i] }))) },
  ],
  liquid: [
    { key: "delegation", name: "Delegation chains", options: CITIES, groups: [{ count: 30, choice: M }, { count: 20, choice: N }, { count: 25, delegate: 1 }, { count: 15, delegate: 2 }, { count: 6, delegate: 5 }, { count: 4, delegate: 4 }] },
    { key: "all-direct", name: "Everyone votes directly", options: CITIES, groups: [{ count: 42, choice: M }, { count: 26, choice: N }, { count: 15, choice: C }, { count: 17, choice: K }] },
  ],
  pool: [{ key: "citizens", name: "100 citizens", options: Array.from({ length: 100 }, (_, i) => `Citizen ${i + 1}`), groups: [{ count: 100 }] }],
};
export const presetsFor = (en: Entry) => SCENARIOS[en.scen].filter((e) => !e.kinds || e.kinds.includes(en.kind));

// ---------- running the real library ----------
export function run(en: Entry, e: Electorate, p: Params): any {
  const sys = (S as any)[en.mod];
  let election = sys.startElection(en.def(e, p));
  if (en.kind !== "pool")
    e.groups.forEach((g, gi) => {
      for (let j = 0; j < g.count; j++) {
        const cast = sys.castBallot(election, en.ballot(g, gi, j, e, p));
        if (cast.result !== "success") throw new Error(`The library rejected this ballot: ${JSON.stringify(en.ballot(g, gi, j, e, p))}`);
        election = cast.data;
      }
    });
  return en.results ? en.results(sys, election, p) : sys.getElectionResults(election);
}

// ---------- frame building ----------
export const nm = (o: string) => `<b data-o="${o}">${o}</b>`;
export const and = (xs: string[]) => (xs.length < 2 ? xs.map(nm).join("") : xs.slice(0, -1).map(nm).join(", ") + " and " + nm(xs[xs.length - 1]));
const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, ""));
const obj = (t: Record<string, number>) => "{ " + Object.entries(t).map(([k, v]) => `${k}: ${num(v)}`).join(", ") + " }";
const arr = (xs: string[]) => "[" + xs.join(", ") + "]";
export const EX = "\u0000none";
export function verdict(res: any): string {
  if (!res) return "";
  if (res.result === "winner") return `${nm(res.winner)} wins.`;
  if (res.result === "tie") return res.ties.length ? `It is a tie between ${and(res.ties)}.` : "There is no winner.";
  if (res.result === "nowinner") return "There is no winner.";
  if (res.result === "winners") return res.winners.length ? `Elected: ${and(res.winners)}.` : "Nobody is elected.";
  if (res.result === "seats" || res.result === "mixed") return "Seats: " + Object.entries(res.seats).map(([k, v]) => `${nm(k)} ${v}`).join(", ") + ".";
  if (res.result === "lottery") return "Chances: " + Object.entries(res.probabilities as Record<string, number>).filter(([, v]) => v > 1e-9).map(([k, v]) => `${nm(k)} ${Math.round(v * 100)}%`).join(", ") + ".";
  if (res.result === "seats-by-region") return Object.entries(res.seats as Record<string, Record<string, number>>).map(([rg, s]) => `${rg}: ` + Object.entries(s).map(([k, v]) => `${nm(k)} ${v}`).join(", ")).join(". ") + ".";
  return "";
}
const winnersOf = (res: any): string[] => (res?.result === "winner" ? [res.winner] : res?.result === "tie" ? res.ties : res?.result === "winners" ? res.winners : []);

export type Ctx = ReturnType<typeof makeCtx>;
export function makeCtx(en: Entry, e: Electorate, p: Params, res: any) {
  const dg = e.groups.flatMap((g, i) => Array(g.count).fill(i) as number[]);
  const n = dg.length;
  const per = (f: (g: Group, i: number) => string) => { const m = e.groups.map(f); return dg.map((i) => m[i]); };
  const sel = (g: Group): string[] => en.ballot(g, 0, 0, e, p).selection; // the ranking/approval list this system sees
  const ballots = e.groups.flatMap((g) => Array(g.count).fill({ selection: en.kind === "ranked" || en.kind === "approval" ? sel(g) : rank(g) }));
  const tally = (at: string[]) => at.reduce<Record<string, number>>((t, k) => ((t[k] = (t[k] ?? 0) + 1), t), {});
  const c = {
    en, e, p, res, dg, n, per, sel, ballots, tally, claim: undefined as any,
    returns: ["returns", JSON.stringify(res)] as [string, string],
    uncounted: (): Frame => ({ chip: "Uncounted", enter: "Start over", cols: [], at: dg.map(() => "pile"), say: `${n} ballots, not yet counted.`, state: [["ballots", String(n)]] }),
    sorted: (say = "Identical ballots are grouped. Nothing has been counted yet."): Frame => ({
      chip: "Sorted", enter: "Sort the ballots", at: dg.map((i) => "g" + i), say, state: [["ballot groups", String(e.groups.length)]],
      cols: e.groups.map((g, i) => ({ key: "g" + i, title: en.text(g), color: choice(g), value: g.count })),
    }),
    // dots stand under the option each ballot currently counts for
    byOption(alive: string[], o: Partial<Frame> & { chip: string; enter: string; say: string; tags?: Record<string, string>; win?: string[]; majority?: boolean; values?: Record<string, string | number>; top?: (g: Group) => string | undefined }): Frame {
      const top = o.top ?? ((g: Group) => sel(g).find((x) => alive.includes(x)));
      const at = per((g) => top(g) ?? EX), t = tally(at);
      const cols: Col[] = e.options.map((x) => ({ key: x, title: x, color: x, value: o.values?.[x] ?? (alive.includes(x) ? t[x] ?? 0 : 0),
        tone: o.win?.includes(x) ? "win" : alive.includes(x) ? undefined : "out", tag: o.tags?.[x] ?? (o.win?.includes(x) ? "wins" : alive.includes(x) ? "" : "eliminated") }));
      if (at.includes(EX) || e.groups.some((g) => sel(g).length < e.options.length && en.kind === "ranked")) cols.push({ key: EX, title: "No choice left", value: t[EX] ?? 0 });
      return { state: [], ...o, cols, at, line: o.majority ? { dots: n / 2, label: `more than ${n / 2} wins` } : o.line };
    },
    optionBars: (title: string, t: Record<string, number>, win: string[] = [], mark?: Bars["mark"], out: string[] = []): Bars => ({
      title, mark, rows: Object.keys(t).map((x) => ({ name: x, value: t[x], color: x, tone: win.includes(x) ? "win" : out.includes(x) ? "out" : undefined })),
    }),
    final(base: Frame, extra: Partial<Frame> = {}): Frame {
      return { ...base, chip: "Result", enter: "Show the result", ...extra, say: (extra.say ? extra.say + " " : "") + verdict(res), state: [...(extra.state ?? base.state), c.returns] };
    },
  };
  return c;
}

// ----- plurality and lotteries -----
export const B = {
  plurality: (label = "Count the votes", by: (g: Group) => string = choice, sayTail = "") => (c: Ctx): Frame[] => {
    const f = c.byOption(c.e.options, { chip: "Count", enter: label, say: "Each ballot counts for one option.", top: by, win: winnersOf(c.res) });
    return [c.uncounted(), c.final(f, { say: "Each ballot counts for one option." + sayTail, state: [["tally", obj(c.tally(f.at))]] })];
  },
  lottery: (c: Ctx): Frame[] => {
    const f = c.byOption(c.e.options, { chip: "Count", enter: "Count the ballots", say: "Each ballot names one option. Nothing is decided yet.", top: choice });
    const t = c.tally(f.at), share = Object.fromEntries(c.e.options.map((o) => [o, (t[o] ?? 0) / c.n]));
    const win = winnersOf(c.res);
    return [c.uncounted(), f, c.final(c.byOption(c.e.options, { chip: "", enter: "", say: "", top: choice, win }),
      { enter: c.res.result === "winners" ? "Draw ballots" : "Draw one ballot", bars: c.optionBars("Chance of being drawn first", share, win),
        say: c.res.result === "winners" ? "Ballots are drawn at random until enough different options have come up." : "One ballot is drawn at random and decides the election.", state: [["seed", String(c.p.seed)], ["tally", obj(t)]] })];
  },
  pool: (c: Ctx): Frame[] => {
    const chosen: string[] = c.res.winners, at = c.e.options.map((o) => (chosen.includes(o) ? "sel" : "pool"));
    return [{ ...c.uncounted(), chip: "The pool", say: `${c.n} citizens. Nobody votes.` },
      { chip: "Draw", enter: `Draw ${c.p.seats} at random`, at, cols: [{ key: "sel", title: "Selected", value: chosen.length, tone: "win" }, { key: "pool", title: "Not selected", value: c.n - chosen.length }],
        say: `${chosen.length} citizens are drawn by lot. Every citizen had the same chance.`, state: [["seed", String(c.p.seed)], ["selected", arr(chosen)]] }];
  },

  // ----- elimination rounds: dots follow each ballot to its highest remaining choice -----
  irv: (c: Ctx, pre: Frame[] = [c.uncounted()]): Frame[] => {
    const f = [...pre]; let rem = c.e.options, prev: string[] | null = null, enter = "Count first choices";
    for (let round = 1; ; round++) {
      const first = firstChoices(rem, c.ballots), moved = prev ? `Ballots for ${and(prev)} moved to their next choice. ` : "";
      const state: [string, string][] = [["round", String(round)], ["remaining", arr(rem)], ["tally", obj(first)], ["majority", `more than ${c.n / 2} of ${c.n}`]];
      const o = { chip: "Round " + round, enter, majority: true, state };
      if (rem.some((x) => first[x] > c.n / 2)) { c.claim = best(first); f.push(c.final(c.byOption(rem, { ...o, say: "", win: winnersOf(c.claim) }), { chip: o.chip, enter, say: moved + "One option now holds more than half of all ballots." })); return f; }
      const low = Math.min(...rem.map((x) => first[x])), out = rem.filter((x) => first[x] === low), kept = rem.filter((x) => first[x] !== low);
      if (kept.length === 0) { c.claim = toResult(rem.length > 1 ? rem : []);
        f.push(c.final(c.byOption(rem, { ...o, say: "" }), { chip: o.chip, enter, say: moved + (rem.length > 1 ? "Everything left is tied and nothing can be eliminated." : `${nm(rem[0])} is the only option left but does not hold more than half of all ballots.`) })); return f; }
      f.push(c.byOption(rem, { ...o, tags: Object.fromEntries(out.map((x) => [x, "fewest"])), state: [...state, ["eliminate", arr(out)]],
        say: `${moved}Nobody has more than ${c.n / 2}. ${and(out)} ${out.length > 1 ? "tie for the fewest" : "has the fewest"} (${low}) and ${out.length > 1 ? "are" : "is"} eliminated.` }));
      prev = out; rem = kept; enter = "Eliminate " + out.join(" and ");
    }
  },
  coombs: (c: Ctx): Frame[] => {
    const f = [c.uncounted()]; let rem = c.e.options, enter = "Count first choices", prev: string[] | null = null;
    for (let round = 1; ; round++) {
      const first = firstChoices(rem, c.ballots), last = zeroes(rem);
      for (const b of c.ballots) { const listed = b.selection.filter((x: string) => rem.includes(x)), un = rem.filter((x) => !listed.includes(x)); if (un.length) for (const x of un) last[x] += 1 / un.length; else last[listed[listed.length - 1]]++; }
      const most = Math.max(...Object.values(last)), out = rem.filter((x) => most - last[x] < 1e-9), moved = prev ? `Ballots for ${and(prev)} moved to their next choice. ` : "";
      const o = { chip: "Round " + round, enter, majority: true, bars: c.optionBars("Ranked last by", last, [], undefined), state: [["round", String(round)], ["first choices", obj(first)], ["ranked last", obj(last)]] as [string, string][] };
      if (rem.some((x) => first[x] > c.n / 2) || out.length === rem.length) { c.claim = best(first);
        f.push(c.final(c.byOption(rem, { ...o, say: "", win: winnersOf(c.claim) }), { chip: o.chip, enter, bars: o.bars, say: moved + (rem.some((x) => first[x] > c.n / 2) ? "One option holds more than half of all ballots." : "Nothing more can be eliminated, so first choices decide.") })); return f; }
      f.push(c.byOption(rem, { ...o, tags: Object.fromEntries(out.map((x) => [x, "most last places"])), say: `${moved}Nobody has a majority. ${and(out)} ${out.length > 1 ? "are" : "is"} ranked last on the most ballots (${num(most)}) and ${out.length > 1 ? "are" : "is"} eliminated.` }));
      prev = out; rem = rem.filter((x) => !out.includes(x)); enter = "Eliminate " + out.join(" and ");
    }
  },
  contingent: (c: Ctx): Frame[] => {
    const { options } = c.e, first = firstChoices(options, c.ballots), counts = Object.values(first).sort((a, b) => b - a);
    const st: [string, string][] = [["first choices", obj(first)], ["majority", `more than ${c.n / 2} of ${c.n}`]];
    if (counts[0] > c.n / 2) { c.claim = best(first); return [c.uncounted(), c.final(c.byOption(options, { chip: "Round 1", enter: "Count first choices", say: "", majority: true, win: winnersOf(c.claim) }), { chip: "Round 1", enter: "Count first choices", say: "One option has a majority of first choices, so there is no runoff.", state: st })]; }
    const top = options.filter((x) => first[x] === counts[0]), pairs = top.length > 1 ? combinations(top, 2) : options.filter((x) => first[x] === counts[1]).map((x) => [top[0], x]);
    const could = pairs.flatMap((pr) => winnersOf(best(firstChoices(pr, c.ballots)))), finalists = options.filter((x) => pairs.some((pr) => pr.includes(x))); c.claim = toResult(options.filter((x) => could.includes(x)));
    const r1 = c.byOption(options, { chip: "Round 1", enter: "Count first choices", majority: true, state: st, tags: Object.fromEntries(finalists.map((x) => [x, "advances"])), say: `Nobody has a majority. ${and(finalists)} advance and everyone else is eliminated at once.` });
    if (pairs.length !== 1) return [c.uncounted(), { ...r1, say: `Nobody has a majority, and a tie leaves ${pairs.length} possible pairs of finalists.` },
      c.final(c.byOption(options, { chip: "Runoffs", enter: "Run every possible runoff", say: "", win: winnersOf(c.claim) }), { chip: "Runoffs", enter: "Run every possible runoff", say: "Each possible runoff is counted. An option that wins all of them wins; otherwise those who could win tie.", state: pairs.map((pr) => [pr.join(" v "), obj(firstChoices(pr, c.ballots))] as [string, string]) })];
    const run2 = firstChoices(finalists, c.ballots);
    return [c.uncounted(), r1,
      c.final(c.byOption(finalists, { chip: "Runoff", enter: "Run the runoff", say: "", win: winnersOf(c.claim) }), { chip: "Runoff", enter: "Run the runoff", say: "Each ballot counts for whichever finalist it ranks higher.", state: [["finalists", arr(finalists)], ["runoff", obj(run2)]] })];
  },
  bordaElim: (nanson: boolean) => (c: Ctx): Frame[] => {
    const f = [c.uncounted()]; let rem = c.e.options, enter = "Count Borda scores";
    for (let round = 1; ; round++) {
      const sc = sharedBordaScores(rem, c.ballots), vals = Object.values(sc), low = Math.min(...vals), sum = vals.reduce((a, b) => a + b, 0), avg = sum / rem.length; // unranked options share a ballot's leftover points
      const kept = nanson ? rem.filter((x) => sc[x] * rem.length >= sum) : rem.filter((x) => sc[x] !== low), out = rem.filter((x) => !kept.includes(x));
      const o = { chip: "Round " + round, enter, state: [["round", String(round)], ["Borda scores", obj(sc)], ...(nanson ? [["average", num(avg)] as [string, string]] : [])] as [string, string][], bars: c.optionBars("Borda score", sc, [], nanson ? { value: avg, label: "average" } : undefined, out) };
      const stop = rem.length <= 1 || (nanson ? kept.length === rem.length : kept.length === 0);
      if (stop) { c.claim = toResult(rem); f.push(c.final(c.byOption(rem, { ...o, say: "", win: winnersOf(c.claim) }), { chip: o.chip, enter, bars: { ...o.bars, rows: o.bars.rows.map((x) => ({ ...x, tone: winnersOf(c.claim).includes(x.name) ? "win" as const : undefined })) }, say: rem.length > 1 ? "Nothing more can be eliminated." : "One option is left." })); return f; }
      f.push(c.byOption(rem, { ...o, tags: Object.fromEntries(out.map((x) => [x, nanson ? "below average" : "lowest"])), say: `${and(out)} ${out.length > 1 ? "score" : "scores"} ${nanson ? "below the average" : "lowest"} and ${out.length > 1 ? "are" : "is"} eliminated. Scores are recounted without ${out.length > 1 ? "them" : "it"}.` }));
      rem = kept; enter = "Eliminate " + out.join(" and ");
    }
  },
  tideman: (c: Ctx): Frame[] => {
    const f = [c.uncounted()]; let rem = c.e.options, enter = "Find the Smith set";
    for (let round = 1; ; round++) {
      if (rem.length <= 1) { c.claim = toResult(rem); f.push(c.final(c.byOption(rem, { chip: "Round " + round, enter, say: "", win: rem }), { chip: "Round " + round, enter, say: "One option is left." })); return f; }
      const smith = smithSet(rem, pairwise(rem, c.ballots)), first = firstChoices(smith, c.ballots), low = Math.min(...Object.values(first)), kept = smith.filter((x) => first[x] !== low), out = smith.filter((x) => first[x] === low);
      const state: [string, string][] = [["round", String(round)], ["Smith set", arr(smith)], ["first choices", obj(first)]];
      if (smith.length === 1 || kept.length === 0) { c.claim = toResult(smith); f.push(c.final(c.byOption(smith, { chip: "Round " + round, enter, say: "", win: smith.length === 1 ? smith : [] }), { chip: "Round " + round, enter, state, say: smith.length === 1 ? "The Smith set is a single option: it beats every other head to head." : "Everything in the Smith set is tied on first choices." })); return f; }
      f.push(c.byOption(smith, { chip: "Round " + round, enter, state, tags: Object.fromEntries([...rem.filter((x) => !smith.includes(x)).map((x) => [x, "outside Smith set"]), ...out.map((x) => [x, "fewest"])]),
        say: `The Smith set is ${and(smith)}. Among them ${and(out)} ${out.length > 1 ? "have" : "has"} the fewest first choices and ${out.length > 1 ? "are" : "is"} eliminated.` }));
      rem = kept; enter = "Eliminate " + out.join(" and ");
    }
  },
  condorcetIrv: (c: Ctx): Frame[] => {
    const cw = condorcetWinner(c.e.options, pairwise(c.e.options, c.ballots)), first = c.byOption(c.e.options, { chip: "Check", enter: "Look for a Condorcet winner", say: "", win: cw ? [cw] : [] });
    if (cw) { c.claim = { result: "winner", winner: cw }; return [c.uncounted(), c.final(first, { chip: "Check", enter: first.enter, say: `${nm(cw)} beats every other option head to head, so no runoff is needed.`, state: [["Condorcet winner", cw]] })]; }
    return B.irv(c, [c.uncounted(), { ...first, say: "No option beats every other head to head, so the count falls back to instant runoff.", state: [["Condorcet winner", "none"]] }]);
  },
  bucklin: (c: Ctx): Frame[] => {
    const f = [c.uncounted(), c.sorted()], t = zeroes(c.e.options);
    for (let round = 0; round < c.e.options.length; round++) {
      for (const b of c.ballots) if (b.selection[round]) t[b.selection[round]]++;
      const top = Object.entries(t).sort((a, b) => b[1] - a[1])[0], won = top[1] > c.n / 2, lead = Object.keys(t).filter((x) => t[x] === top[1]);
      const fr: Frame = { ...c.sorted(), chip: "Rank " + (round + 1), enter: round ? `Add choice ${round + 1}` : "Count first choices", bars: c.optionBars(`Votes from choices 1 to ${round + 1}`, { ...t }, won ? lead : [], { value: c.n / 2, label: "majority" }),
        say: won ? `${and(lead)} ${lead.length > 1 ? "pass" : "passes"} ${c.n / 2} once choices down to rank ${round + 1} are added.` : `Nobody has passed ${c.n / 2} yet, so the next choice on every ballot is added.`, state: [["depth", String(round + 1)], ["tally", obj(t)]] };
      if (won) { c.claim = best(t); f.push(c.final(fr, { chip: fr.chip, enter: fr.enter, bars: fr.bars, say: fr.say })); return f; }
      f.push(fr);
    }
    c.claim = { result: "nowinner" }; f.push(c.final(f[f.length - 1], { say: "Every rank has been added and nobody passed half." })); return f;
  },

  // ----- points: ballots stay sorted while each group's points are added to the totals -----
  points: (o: { title: string; pts: (g: Group, c: Ctx) => Record<string, number>; pick: "best" | "lowest" | "topk" | "none"; how: string; after?: (c: Ctx, totals: Record<string, number>, f: Frame[]) => void }) => (c: Ctx): Frame[] => {
    const f = [c.uncounted(), c.sorted()], t = zeroes(c.e.options);
    c.e.groups.forEach((g, i) => {
      const pts = o.pts(g, c); for (const [k, v] of Object.entries(pts)) t[k] += v * g.count;
      f.push({ ...c.sorted(), chip: "Group " + (i + 1), enter: `Add ${g.count} ballots`, at: c.dg.map((x) => (x <= i ? "g" + x : "g" + x)), weight: c.dg.map((x) => (x <= i ? 1 : 0.3)), bars: c.optionBars(o.title, { ...t }),
        say: `${g.count} ballots each give ${Object.entries(pts).filter(([, v]) => v).map(([k, v]) => `${nm(k)} ${num(v)}`).join(", ") || "nothing"}. ${o.how}`, state: [["ballot", c.en.text(g)], ["times", String(g.count)], ["totals", obj(t)]] });
    });
    if (o.pick === "best") c.claim = best(t); if (o.pick === "lowest") c.claim = lowest(t); if (o.pick === "topk") c.claim = { result: "winners", winners: topK(t, c.p.seats) };
    if (o.after) o.after(c, t, f);
    else f.push(c.final(c.sorted(), { bars: c.optionBars(o.title, t, winnersOf(c.res)), say: o.pick === "lowest" ? "The lowest total wins." : c.res.result === "winners" ? `The ${c.p.seats} highest totals win.` : "The highest total wins.", state: [["totals", obj(t)]] }));
    return f;
  },
  duel: (c: Ctx, a: string, b: string, score: (g: Group, o: string) => number, o: Partial<Frame> & { chip: string; enter: string; say: string }): Frame => {
    const at = c.per((g) => (score(g, a) > score(g, b) ? "a" : score(g, b) > score(g, a) ? "b" : "none")), t = c.tally(at);
    const cols: Col[] = [{ key: "a", title: "Prefer " + a, color: a, value: t.a ?? 0, tone: (t.a ?? 0) > (t.b ?? 0) ? "win" : undefined }, ...(t.none ? [{ key: "none", title: "No preference", value: t.none }] : []), { key: "b", title: "Prefer " + b, color: b, value: t.b ?? 0, tone: (t.b ?? 0) > (t.a ?? 0) ? "win" : undefined }];
    return { state: [[`${a} over ${b}`, String(t.a ?? 0)], [`${b} over ${a}`, String(t.b ?? 0)]], ...o, cols, at };
  },
  starRunoff: (c: Ctx, t: Record<string, number>, f: Frame[]) => {
    const order = [...c.e.options].sort((a, b) => t[b] - t[a]), finalists = c.e.options.filter((x) => t[x] >= t[order[1]]);
    f.push({ ...c.sorted(), chip: "Scores", enter: "Find the top two", bars: c.optionBars("Total score", t, finalists.length === 2 ? finalists : []), say: finalists.length === 2 ? `${and(finalists)} have the two highest totals and go to the automatic runoff.` : "More than two options tie for the final.", state: [["totals", obj(t)], ["finalists", arr(finalists)]] });
    if (finalists.length !== 2) { f.push(c.final(f[f.length - 1])); return; }
    const [a, b] = finalists, d = B.duel(c, a, b, (g, o) => scoresOf(g)[o] ?? 0, { chip: "Runoff", enter: "Run the runoff", say: "" });
    f.push(c.final(d, { chip: "Runoff", enter: "Run the runoff", say: "Each ballot counts for whichever finalist it scored higher. Equal scores count for neither.", state: d.state }));
  },
  median: (gmj: boolean) => (c: Ctx): Frame[] => {
    const grades = (o: string) => c.e.groups.flatMap((g) => Array(g.count).fill(scoresOf(g)[o] ?? 0) as number[]).sort((a, b) => a - b);
    const med = Object.fromEntries(c.e.options.map((o) => { const g = grades(o); return [o, gmj ? gmjScore(g) : g[Math.floor((g.length - 1) / 2)] ?? 0]; }));
    const dist = (o: string) => [5, 4, 3, 2, 1, 0].map((s) => [s, grades(o).filter((x) => x === s).length]).filter(([, k]) => k).map(([s, k]) => `${k}×${s}`).join(" ");
    return [c.uncounted(), c.sorted("Each ballot grades every option from 0 to 5. Options left out get 0."),
      c.final(c.sorted(), { enter: "Find each median grade", bars: c.optionBars(gmj ? "Graduated median score" : "Median grade", med, winnersOf(c.res)),
        say: gmj ? "Each option's score is its median grade, nudged up or down by how many voters graded it above or below that median." : "Each option gets the grade in the middle of its sorted grades. Ties are broken by removing median grades one at a time.",
        state: c.e.options.map((o) => [o, dist(o)] as [string, string]) })];
  },
  threeTwoOne: (c: Ctx): Frame[] => {
    const rate = (g: Group, o: string) => c.en.ballot(g, 0, 0, c.e, c.p).selection.find((v: any) => v.selection === o)?.score ?? 0;
    const cnt = (v: number) => Object.fromEntries(c.e.options.map((o) => [o, c.e.groups.reduce((s, g) => s + (rate(g, o) === v ? g.count : 0), 0)]));
    const good = cnt(2), bad = cnt(0), semis = topK(good, 3), finalists = topK(Object.fromEntries(semis.map((o) => [o, -bad[o]])), 2);
    const f = [c.uncounted(), c.sorted("Each ballot rates every option good, OK or bad."),
      { ...c.sorted(), chip: "3 semifinalists", enter: "Count the good ratings", bars: c.optionBars("Rated good by", good, semis), say: `The three options rated good most often go on: ${and(semis)}.`, state: [["good", obj(good)], ["semifinalists", arr(semis)]] as [string, string][] },
      { ...c.sorted(), chip: "2 finalists", enter: "Count the bad ratings", bars: c.optionBars("Rated bad by", Object.fromEntries(semis.map((o) => [o, bad[o]])), finalists), say: `Of those, the two rated bad least often are the finalists: ${and(finalists)}.`, state: [["bad", obj(bad)], ["finalists", arr(finalists)]] as [string, string][] }];
    if (finalists.length === 2) { const d = B.duel(c, finalists[0], finalists[1], rate, { chip: "1 winner", enter: "Run the runoff", say: "" }); f.push(c.final(d, { chip: "1 winner", enter: "Run the runoff", say: "The finalist rated higher on more ballots wins.", state: d.state })); }
    else f.push(c.final(f[f.length - 1]));
    return f;
  },

  // ----- head-to-head: dots split into two camps for every pair of options -----
  matchups: (detail?: (c: Ctx, d: Record<string, Record<string, number>>) => Partial<Frame>) => (c: Ctx): Frame[] => {
    const { options } = c.e, d = pairwise(options, c.ballots), f = [c.uncounted()], idx = (g: Group, o: string) => { const i = c.sel(g).indexOf(o); return i < 0 ? -1e9 : -i; };
    options.forEach((a, i) => options.slice(i + 1).forEach((b) => {
      f.push(B.duel(c, a, b, idx, { chip: `${a.slice(0, 4)} v ${b.slice(0, 4)}`, enter: `${a} against ${b}`,
        say: d[a][b] === d[b][a] ? `${nm(a)} and ${nm(b)} tie, ${d[a][b]} each.` : d[a][b] > d[b][a] ? `${nm(a)} beats ${nm(b)}, ${d[a][b]} to ${d[b][a]}.` : `${nm(b)} beats ${nm(a)}, ${d[b][a]} to ${d[a][b]}.` }));
    }));
    const wins = Object.fromEntries(options.map((a) => [a, options.filter((b) => beats(d, a, b)).length]));
    const base: Frame = { ...c.byOption(options, { chip: "Result", enter: "Compare the results", say: "", top: choice, win: winnersOf(c.res) }), bars: c.optionBars("Head-to-head wins", wins, winnersOf(c.res)),
      state: options.map((a) => [a, options.filter((b) => b !== a).map((b) => `${beats(d, a, b) ? "beats" : beats(d, b, a) ? "loses to" : "ties"} ${b} ${d[a][b]}–${d[b][a]}`).join(", ")] as [string, string]) };
    f.push(c.final(base, detail ? detail(c, d) : {}));
    return f;
  },

  // ----- committees: the library picks the winners; dots show who each voter ends up represented by -----
  rep: (c: Ctx, elected: string[]) => (g: Group): string | undefined => {
    const s = c.en.ballot(g, 0, 0, c.e, c.p).selection;
    if (c.en.kind === "scores") return [...elected].sort((a, b) => (scoresOf(g)[b] ?? 0) - (scoresOf(g)[a] ?? 0)).find((w) => (scoresOf(g)[w] ?? 0) > 0);
    if (c.en.kind === "single") return elected.includes(s) ? s : undefined;
    return c.en.kind === "approval" ? elected.find((w) => s.includes(w)) : s.find((x: string) => elected.includes(x));
  },
  seated: (c: Ctx, elected: string[], o: Partial<Frame> & { chip: string; enter: string; say: string }): Frame => {
    const at = c.per((g) => B.rep(c, elected)(g) ?? "none"), t = c.tally(at);
    return { state: [["elected", arr(elected)], ["voters with a winner", `${c.n - (t.none ?? 0)} of ${c.n}`]], ...o, at,
      cols: [...elected.map((w, i) => ({ key: w, title: w, color: w, value: t[w] ?? 0, tag: "seat " + (i + 1), tone: "win" as const })), { key: "none", title: "No winner yet", value: t.none ?? 0 }] };
  },
  committee: (o: { sequential: boolean; why: string }) => (c: Ctx): Frame[] => {
    const w: string[] = c.res.winners, f = [c.uncounted(), c.sorted()];
    if (o.sequential) w.forEach((x, i) => f.push(B.seated(c, w.slice(0, i + 1), { chip: "Seat " + (i + 1), enter: `Fill seat ${i + 1}`, say: `Seat ${i + 1} goes to ${nm(x)}. ${o.why}` })));
    f.push(c.final(B.seated(c, w, { chip: "Result", enter: o.sequential ? "Show the committee" : "Choose the committee", say: "" }), { say: o.sequential ? "Dots stand under the first winner each voter supported." : o.why }));
    return f;
  },
  stv: (c: Ctx): Frame[] => {
    const { options } = c.e, seats = c.p.seats, quota = Math.floor(c.n / (seats + 1)) + 1, w = c.ballots.map(() => 1), elected: string[] = [], f = [c.uncounted()];
    let hopeful = options, enter = "Count first choices", round = 1;
    const frame = (say: string, tags: Record<string, string>, tally: Record<string, number>): Frame => {
      const base = c.byOption(hopeful, { chip: "Round " + round, enter, say, tags: { ...Object.fromEntries(elected.map((x) => [x, "elected"])), ...tags }, win: elected,
        values: { ...Object.fromEntries(options.map((x) => [x, hopeful.includes(x) ? num(Math.round((tally[x] ?? 0) * 10) / 10) : elected.includes(x) ? "✓" : 0])) },
        state: [["quota", String(quota)], ["elected", arr(elected)], ["tally", obj(Object.fromEntries(Object.entries(tally).map(([k, v]) => [k, Math.round(v * 100) / 100])))]] });
      return { ...base, weight: [...w], line: { dots: quota, label: `quota ${quota}` } };
    };
    while (elected.length < seats && hopeful.length > 0) {
      if (hopeful.length <= seats - elected.length) { const rest = hopeful; f.push(frame(`Only ${and(rest)} ${rest.length > 1 ? "are" : "is"} left for the remaining ${rest.length > 1 ? "seats" : "seat"}, so ${rest.length > 1 ? "they are" : "it is"} elected without reaching the quota.`, {}, {})); elected.push(...rest); break; }
      const tops = c.ballots.map((b) => b.selection.find((x: string) => hopeful.includes(x))), tally = zeroes(hopeful);
      tops.forEach((t, i) => t !== undefined && (tally[t] += w[i]));
      const [leader] = topK(tally, 1);
      if (tally[leader] >= quota) {
        const keep = (tally[leader] - quota) / tally[leader];
        f.push(frame(`${nm(leader)} has ${num(Math.round(tally[leader] * 10) / 10)}, which reaches the quota of ${quota}, and is elected. Those ballots move on at ${Math.round(keep * 100)}% strength, shown as faded dots.`, { [leader]: "reaches quota" }, tally));
        tops.forEach((t, i) => t === leader && (w[i] *= keep)); elected.push(leader); hopeful = hopeful.filter((x) => x !== leader); enter = "Elect " + leader;
      } else {
        const [loser] = topK(Object.fromEntries(hopeful.map((x) => [x, -tally[x]])), 1);
        f.push(frame(`Nobody reaches the quota of ${quota}. ${nm(loser)} has the fewest and is eliminated.`, { [loser]: "fewest" }, tally));
        hopeful = hopeful.filter((x) => x !== loser); enter = "Eliminate " + loser;
      }
      round++;
    }
    c.claim = { result: "winners", winners: elected };
    f.push(c.final(B.seated(c, elected, { chip: "Result", enter, say: "" }), { enter, say: "Dots stand under the highest-ranked winner on each ballot." }));
    return f;
  },

  // ----- party lists -----
  averages: (divisor: (s: number) => number, label: string) => (c: Ctx): Frame[] => {
    const votes = Object.fromEntries(c.e.options.map((o) => [o, 0])); c.e.groups.forEach((g) => (votes[choice(g)] += g.count));
    const won = zeroes(c.e.options), parties = c.e.options.filter((x) => votes[x] > 0), q = (x: string) => votes[x] / divisor(won[x]);
    const cols = (): Frame => c.byOption(c.e.options, { chip: "", enter: "", say: "", top: choice, tags: Object.fromEntries(c.e.options.map((x) => [x, `${won[x]} seat${won[x] === 1 ? "" : "s"}`])) });
    const f = [c.uncounted(), { ...cols(), chip: "Votes", enter: "Count the party votes", say: `Each ballot names one party. ${c.p.seats} seats are handed out one at a time.`, state: [["votes", obj(votes)]] as [string, string][] }];
    for (let i = 0; i < c.p.seats && parties.length; i++) {
      const quot = Object.fromEntries(parties.map((x) => [x, q(x)])), next = parties.reduce((a, b) => (q(b) > q(a) || (q(b) === q(a) && votes[b] > votes[a]) ? b : a));
      const why = `${nm(next)} has the highest quotient: ${votes[next]} ÷ ${num(divisor(won[next]))} = ${Number.isFinite(quot[next]) ? num(quot[next]) : "∞"}.`;
      won[next]++;
      f.push({ ...cols(), chip: "Seat " + (i + 1), enter: `Award seat ${i + 1}`, bars: c.optionBars("Seats so far", { ...won }), say: `Seat ${i + 1}. ${why}`,
        state: [["divisors", label], ["quotients", "{ " + Object.entries(quot).map(([k, v]) => `${k}: ${Number.isFinite(v) ? num(v) : "∞"}`).join(", ") + " }"], ["seats", obj(won)]] });
    }
    c.claim = { result: "seats", seats: won };
    f.push(c.final(cols(), { bars: c.optionBars("Seats", { ...won }), say: `Each party's votes are divided by ${label}; the largest quotients take the seats.`, state: [["seats", obj(won)]] }));
    return f;
  },
  remainder: (c: Ctx): Frame[] => {
    const votes = Object.fromEntries(c.e.options.map((o) => [o, 0])); c.e.groups.forEach((g) => (votes[choice(g)] += g.count));
    const quota = c.n / c.p.seats, won = Object.fromEntries(c.e.options.map((x) => [x, Math.floor(votes[x] / quota)])), rem = Object.fromEntries(c.e.options.map((x) => [x, votes[x] / quota - won[x]]));
    const left = c.p.seats - Object.values(won).reduce((a, b) => a + b, 0), extra = topK(rem, left);
    const cols = (w: Record<string, number>): Frame => c.byOption(c.e.options, { chip: "", enter: "", say: "", top: choice, tags: Object.fromEntries(c.e.options.map((x) => [x, `${w[x]} seat${w[x] === 1 ? "" : "s"}`])) });
    const f = [c.uncounted(), { ...cols(won), chip: "Full quotas", enter: "Award full quotas", bars: c.optionBars("Seats from full quotas", { ...won }), say: `The quota is ${c.n} ÷ ${c.p.seats} = ${num(quota)} votes per seat. Each party gets one seat per full quota.`, state: [["quota", num(quota)], ["seats", obj(won)], ["remainders", obj(rem)]] as [string, string][] }];
    for (const x of extra) won[x]++;
    c.claim = { result: "seats", seats: won };
    f.push(c.final(cols(won), { chip: "Remainders", enter: `Award ${left} leftover seat${left === 1 ? "" : "s"}`, bars: c.optionBars("Seats", { ...won }), say: left ? `${left} seat${left === 1 ? " is" : "s are"} left over and go${left === 1 ? "es" : ""} to the largest remainders: ${and(extra)}.` : "No seats are left over.", state: [["remainders", obj(rem)], ["seats", obj(won)]] }));
    return f;
  },
  mixed: (c: Ctx): Frame[] => {
    const by = (key: "district") => c.per((g) => g[key]!), fill = c.dg.map((i) => choice(c.e.groups[i])), dw: Record<string, string> = c.res.districtWinners;
    const dcols = (tags: boolean): Col[] => DISTRICTS.map((d) => ({ key: d, title: d, value: c.e.groups.filter((g) => g.district === d).reduce((s, g) => s + g.count, 0), tag: tags && dw[d] ? `won by ${dw[d]}` : "" }));
    const list = c.byOption(c.e.options, { chip: "List votes", enter: "Count the party-list votes", say: "The second vote on each ballot is for a party list.", top: choice });
    const dseats = Object.fromEntries(c.e.options.map((o) => [o, Object.values(dw).filter((w) => w === o).length]));
    return [c.uncounted(),
      { chip: "Districts", enter: "Count each district", cols: dcols(false), at: by("district"), fill, say: "Voters are grouped by district. Each dot's colour is the party of the local candidate it voted for.", state: [["districts", String(DISTRICTS.length)]] },
      { chip: "District winners", enter: "Find the district winners", cols: dcols(true), at: by("district"), fill, bars: c.optionBars("District seats", dseats), say: "Each district is first past the post: the candidate with the most votes takes the seat.", state: Object.entries(dw) },
      list,
      c.final({ ...list, bars: c.optionBars("Total seats", c.res.seats) }, { enter: "Add the list seats", say: c.en.key === "mmp" ? `${c.p.seats} list seats top each party up to its proportional share of all seats.` : `${c.p.seats} list seats are shared out by list vote and simply added to the district seats.`, state: [["district seats", obj(dseats)], ["total seats", obj(c.res.seats)]] })];
  },
  biprop: (c: Ctx): Frame[] => {
    const seats: Record<string, Record<string, number>> = c.res.seats, regions = Object.keys(REGIONS), fill = c.dg.map((i) => choice(c.e.groups[i]));
    const total = Object.fromEntries(c.e.options.map((o) => [o, regions.reduce((s, rg) => s + seats[rg][o], 0)]));
    const rcols: Col[] = regions.map((rg) => ({ key: rg, title: rg, value: c.e.groups.filter((g) => g.region === rg).reduce((s, g) => s + g.count, 0), tag: `${REGIONS[rg]} seats` }));
    const party = c.byOption(c.e.options, { chip: "Parties", enter: "Total each party", say: "First each party's share of all seats is fixed from its votes across the whole country.", top: choice, tags: Object.fromEntries(c.e.options.map((o) => [o, `${total[o]} seats`])), bars: c.optionBars("Seats nationwide", total), state: [["party seats", obj(total)]] });
    return [c.uncounted(),
      { chip: "Regions", enter: "Group by region", cols: rcols, at: c.per((g) => g.region!), fill, say: "Each region has a fixed number of seats. Dot colour is the party voted for.", state: regions.map((rg) => [rg, `${REGIONS[rg]} seats`] as [string, string]) },
      party,
      c.final({ chip: "", enter: "", cols: rcols, at: c.per((g) => g.region!), fill, say: "", state: [] }, { enter: "Fit seats to both totals", bars: c.optionBars("Seats nationwide", total), say: "Then region and party divisors are adjusted in turn until every region and every party has exactly its seats.", state: regions.map((rg) => [rg, obj(seats[rg])] as [string, string]) })];
  },
  liquid: (c: Ctx): Frame[] => {
    const resolve = (i: number, seen: number[] = []): string => { const g = c.e.groups[i]; if (!g || !g.count) return "lost"; if (g.choice) return g.choice; return g.delegate === undefined || seen.includes(i) ? "lost" : resolve(g.delegate, [...seen, i]); };
    const direct = c.per((g) => g.choice ?? "deleg"), final = c.per((_, i) => resolve(i)), t1 = c.tally(direct), t2 = c.tally(final);
    const cols = (t: Record<string, number>, extra: Col[]): Col[] => [...c.e.options.map((o) => ({ key: o, title: o, color: o, value: t[o] ?? 0, tone: winnersOf(c.res).includes(o) && extra[0]?.key !== "deleg" ? "win" as const : undefined })), ...extra];
    return [c.uncounted(),
      { chip: "Direct votes", enter: "Count direct votes", cols: cols(t1, [{ key: "deleg", title: "Delegated", value: t1.deleg ?? 0 }]), at: direct, say: `${c.n - (t1.deleg ?? 0)} voters chose an option themselves. ${t1.deleg ?? 0} handed their vote to another voter.`, state: [["direct", obj(Object.fromEntries(c.e.options.map((o) => [o, t1[o] ?? 0])))], ["delegated", String(t1.deleg ?? 0)]] },
      c.final({ chip: "", enter: "", cols: cols(t2, t2.lost ? [{ key: "lost", title: "Lost in a loop", value: t2.lost }] : []), at: final, say: "", state: [] }, { enter: "Follow the delegations", say: `Each delegated vote follows its chain until it reaches someone who voted directly.${t2.lost ? ` ${t2.lost} votes delegate in a circle and are lost.` : ""}`, state: [["resolved", obj(Object.fromEntries(c.e.options.map((o) => [o, t2[o] ?? 0])))], ["lost", String(t2.lost ?? 0)]] })];
  },
};

// method-specific last frame for the head-to-head family
export const DETAIL = {
  copeland: (c: Ctx, d: any): Partial<Frame> => { const o = c.e.options, s = zeroes(o);
    o.forEach((a, i) => o.slice(i + 1).forEach((b) => { if (beats(d, a, b)) s[a]++; else if (beats(d, b, a)) s[b]++; else { s[a] += 0.5; s[b] += 0.5; } }));
    c.claim = best(s); return { bars: c.optionBars("Copeland score", s, winnersOf(c.claim)), say: "Each head-to-head win is worth 1 point and each tie half a point. Most points wins." }; },
  minimax: (c: Ctx, d: any): Partial<Frame> => { const o = c.e.options, s = Object.fromEntries(o.map((x) => [x, Math.max(0, ...o.filter((y) => beats(d, y, x)).map((y) => d[y][x]))]));
    c.claim = lowest(s); return { bars: c.optionBars("Votes against it in its worst defeat", s, winnersOf(c.claim)), say: "For each option, find the matchup it loses with the most ballots against it. The option whose worst defeat is smallest wins; an option that loses to nobody scores 0." }; },
  black: (c: Ctx, d: any): Partial<Frame> => { const cw = condorcetWinner(c.e.options, d), s = bordaScores(c.e.options, c.ballots);
    c.claim = cw ? { result: "winner", winner: cw } : best(s); return cw ? { say: `${nm(cw)} beats every other option head to head.` } : { bars: c.optionBars("Borda score", s, winnersOf(c.claim)), say: "No option beats every other, so the Borda count decides." }; },
  dasguptaMaskin: (c: Ctx, d: any): Partial<Frame> => { const sm = smithSet(c.e.options, d), s = bordaScores(sm, c.ballots);
    c.claim = best(s); return { bars: c.optionBars("Borda score inside the Smith set", s, winnersOf(c.claim)), say: `The Smith set is ${and(sm)}. A Borda count over just those options decides.` }; },
  smith: (c: Ctx, d: any): Partial<Frame> => { const sm = smithSet(c.e.options, d); c.claim = toResult(sm);
    return { say: `The smallest group whose members all beat or tie everyone outside it is ${and(sm)}.${sm.length > 1 ? " A set of more than one is reported as a tie." : ""}` }; },
  schwartz: (): Partial<Frame> => ({ say: "The Schwartz set is the union of the smallest groups that nobody outside beats. It is the Smith set with pairwise ties treated more strictly." }),
  dodgson: (c: Ctx, d: any): Partial<Frame> => { const s = Object.fromEntries(c.e.options.map((x) => [x, dodgsonScore(x, c.e.options, c.ballots, d)]));
    c.claim = lowest(s); const fin = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number.isFinite(v) ? v : 0]));
    return { bars: c.optionBars("Swaps needed to beat everyone", fin, winnersOf(c.claim)), say: "For each option, count the fewest swaps of neighbouring choices on ballots that would make it beat every other option. Fewest swaps wins.", }; },
  kemeny: (c: Ctx, d: any): Partial<Frame> => { const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
    const agree = (p: string[]) => p.reduce((s, a, i) => s + p.slice(i + 1).reduce((t, b) => t + d[a][b], 0), 0), all = perms(c.e.options), top = Math.max(...all.map(agree));
    return { say: "Every possible ranking is scored by how many voter preferences between pairs it agrees with. The top of the best ranking wins.", state: [["best ranking", all.filter((p) => agree(p) === top).map((p) => p.join(" › ")).join("  or  ")], ["agreements", String(top)]] }; },
  rankedPairs: (c: Ctx, d: any): Partial<Frame> => { const o = c.e.options, v = o.flatMap((a) => o.filter((b) => beats(d, a, b)).map((b) => [a, b])).sort((x, y) => d[y[0]][y[1]] - d[y[1]][y[0]] - (d[x[0]][x[1]] - d[x[1]][x[0]]));
    return { say: "Victories are locked in from the largest margin down, skipping any that would contradict ones already locked. The option nobody is locked in over wins.", state: [["by margin", v.map(([a, b]) => `${a} > ${b} (+${d[a][b] - d[b][a]})`).join(", ") || "none"]] }; },
  schulze: (): Partial<Frame> => ({ say: "Each option is compared by its strongest chain of victories to every other. The option whose chains are never beaten wins." }),
  maximalLotteries: (c: Ctx): Partial<Frame> => ({ bars: c.optionBars("Chance of winning", c.res.probabilities, Object.keys(c.res.probabilities).filter((k) => c.res.probabilities[k] > 0.5)), say: "The result is a lottery that no single option beats on average. With a head-to-head winner it puts all the chance on that option." }),
};

export { scoreBallot, byRank, winnersOf };
