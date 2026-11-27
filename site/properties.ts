// Property tests for every page: random electorates, criteria from voting theory, and a shrinker that
// turns a failure into the smallest election that still shows it. Pure, so it runs in `bun test` and in the browser.
import { Entry, Electorate, Group, Params, run, rank, choice, winnersOf, verdict, CITIES, PEOPLE, PARTIES, DISTRICTS, REGIONS } from "./model";

export type Case = { label: string; e: Electorate; seats: number };
export type Counter = { why: string; cases: Case[] };
type T = { en: Entry; e: Electorate; p: Params; res: any; n: number; go: (e: Electorate, seats?: number) => any };
// check returns a Counter when the property is broken, true when it applied and held, false when it did not apply
export type Prop = { key: string; name: string; says: string; fits: (en: Entry) => boolean; check: (t: T) => Counter | boolean };

// ---------- reading results and ballots ----------
const total = (e: Electorate) => e.groups.reduce((s, g) => s + g.count, 0);
export const plain = (res: any) => verdict(res).replace(/<[^>]+>/g, "").replace(/\.$/, "") || JSON.stringify(res);
const set = (res: any): string[] => (res.result === "lottery" ? Object.keys(res.probabilities).filter((k) => res.probabilities[k] > 1e-9) : winnersOf(res));
const sole = (res: any) => ((res.result === "winner" || res.result === "lottery") && set(res).length === 1 ? set(res)[0] : undefined);
// same result whatever order names come back in; floats compared to six places
const norm = (res: any, ordered = false) => JSON.stringify(res, (_k, v) => (!ordered && Array.isArray(v) && v.every((x) => typeof x === "string") ? [...v].sort() : typeof v === "number" ? Math.round(v * 1e6) / 1e6
  : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const prefers = (g: Group, a: string, b: string) => { if (g.scores) return (g.scores[a] ?? 0) > (g.scores[b] ?? 0); const r = rank(g), ia = r.indexOf(a), ib = r.indexOf(b); return ia >= 0 && (ib < 0 || ia < ib); };
const votesFor = (e: Electorate, a: string, b: string) => e.groups.reduce((s, g) => s + (prefers(g, a, b) ? g.count : 0), 0);
const firstOf = (g: Group, options: string[]) => options.find((a) => options.every((b) => b === a || prefers(g, a, b)));
const partyVotes = (e: Electorate) => Object.fromEntries(e.options.map((o) => [o, e.groups.reduce((s, g) => s + (choice(g) === o ? g.count : 0), 0)]));
const supports = (t: T, g: Group): string[] => { const s = t.en.ballot(g, 0, 0, t.e, t.p).selection; return typeof s === "string" ? [s] : s.flatMap((x: any) => (typeof x === "string" ? [x] : x.score > 0 ? [x.selection] : [])); };
// does this page's ballot read the group's own approvals or scores, or derive them from the ranking?
const reads = (en: Entry, extra: Partial<Group>) => { const g = { count: 1, ranking: ["a", "b", "c"] }, at = (x: Group) => JSON.stringify(en.ballot(x, 0, 0, { key: "", name: "", options: ["a", "b", "c"], groups: [] }, { seats: 2, seed: 1 }));
  try { return at(g) !== at({ ...g, ...extra }); } catch { return false; } };

const named = (e: Electorate): Electorate => ({ ...e, key: "counterexample", name: "Counterexample" });
const fail = (why: string, ...cases: [string, Electorate, number][]): Counter => ({ why, cases: cases.map(([label, e, seats]) => ({ label, e: named(e), seats })) });
const same = (t: T, e2: Electorate, label: string, what: string, ordered = false) => { const r2 = t.go(e2); // ordered: winners must also come back in the same order
  return norm(r2, ordered) === norm(t.res, ordered) || fail(`${what} the result changes from “${plain(t.res)}” to “${plain(r2)}”`, ["These ballots", t.e, t.p.seats], [label, e2, t.p.seats]); };

// ---------- ways to change an electorate ----------
const raises = (g: Group, w: string): Group[] => { // every way this group could support the winner more
  if (g.scores) { const s = g.scores[w] ?? 0; return [...new Set([s + 1, 5])].filter((v) => v > s && v <= 5).map((v) => ({ ...g, scores: { ...g.scores, [w]: v } })); }
  if (g.approve) return g.approve.includes(w) ? [] : [{ ...g, approve: [...g.approve, w], ranking: [...g.approve, w, ...rank(g).filter((x) => x !== w && !g.approve!.includes(x))] }];
  const r = rank(g), i = r.indexOf(w), rest = r.filter((x) => x !== w);
  return Array.from({ length: i < 0 ? r.length + 1 : i }, (_, j) => ({ ...g, ranking: [...rest.slice(0, j), w, ...rest.slice(j)] }));
};
const cloneOf = (e: Electorate, x: string, x2: string, split: boolean): Electorate => ({ ...e, options: e.options.flatMap((o) => (o === x ? [x, x2] : [o])),
  groups: e.groups.map((g, i) => ({ ...g, ranking: rank(g).flatMap((o) => (o === x ? (split && i % 2 ? [x2, x] : [x, x2]) : [o])),
    ...(g.approve ? { approve: g.approve.flatMap((o) => (o === x ? [x, x2] : [o])) } : {}), ...(g.scores ? { scores: { ...g.scores, [x2]: g.scores[x] ?? 0 } } : {}) })) });

// ---------- the properties ----------
const single = (en: Entry) => en.scen === "single" && !en.random;
const committee = (en: Entry) => en.scen === "committee" && !en.random;
const counted = (en: Entry) => !en.random && en.kind !== "pool";
export const PROPS: Prop[] = [
  { key: "wellFormed", name: "A well-formed result", says: "Only real options win, nobody wins twice, seat counts are whole numbers, and chances add up to 1.", fits: () => true,
    check: (t) => { const { e, p, res, n } = t, bad = (why: string) => fail(`${why}: “${plain(res)}”`, ["Load it", e, p.seats]);
      const real = (xs: string[]) => new Set(xs).size === xs.length && xs.every((x) => e.options.includes(x)), sum = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
      const whole = (s: Record<string, number>) => Object.keys(s).every((k) => e.options.includes(k)) && Object.values(s).every((v) => Number.isInteger(v) && v >= 0);
      if (res.result === "winner") return e.options.includes(res.winner) || bad("The winner is not one of the options");
      if (res.result === "tie") return (real(res.ties) && res.ties.length !== 1) || bad("The tie does not list two or more real options");
      if (res.result === "winners") return !real(res.winners) ? bad("The winners are not distinct real options") : res.winners.length <= p.seats || bad(`${p.seats} seats were asked for but ${res.winners.length} were filled`);
      if (res.result === "seats") return !whole(res.seats) ? bad("Seats are not whole numbers for real parties") : true;
      if (res.result === "mixed") return whole(res.seats) || bad("Seats are not whole numbers for real parties");
      if (res.result === "seats-by-region") return Object.keys(REGIONS).every((rg) => whole(res.seats[rg])) || bad("Seats are not whole numbers for real parties");
      if (res.result === "lottery") { const v = Object.values(res.probabilities as Record<string, number>); return (v.every((x) => x >= -1e-9) && Math.abs(v.reduce((a, b) => a + b, 0) - 1) < 1e-6) || bad("The chances do not add up to 1"); }
      return true; } },
  { key: "fills", name: "Every seat is filled", says: "Exactly the seats asked for are awarded whenever there are enough candidates.", fits: (en) => !!en.seats || en.scen === "biprop",
    check: (t) => { const { e, p, res, n } = t, sum = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0), bad = (why: string) => fail(`${why}: “${plain(res)}”`, ["Load it", e, p.seats]);
      if (res.result === "winners") return res.winners.length === Math.min(p.seats, e.options.length) || bad(`${p.seats} seats were asked for but ${res.winners.length} ${res.winners.length === 1 ? "was" : "were"} filled`);
      if (!n) return false;
      if (res.result === "seats") return sum(res.seats) === p.seats || bad(`${p.seats} seats were asked for but ${sum(res.seats)} were awarded`);
      if (res.result === "mixed") return (t.en.key === "mmp" ? sum(res.seats) >= DISTRICTS.length + p.seats : sum(res.seats) === Object.keys(res.districtWinners).length + p.seats) || bad(`The seats do not add up to the districts won plus ${p.seats} list seats`);
      if (Object.keys(REGIONS).some((rg) => !e.groups.some((g) => g.region === rg && g.count))) return false; // a region nobody voted in cannot be given seats
      const off = Object.keys(REGIONS).find((rg) => sum(res.seats[rg]) !== REGIONS[rg]); return off === undefined || bad(`${off} should get exactly ${REGIONS[off]} seats`); } },
  { key: "anonymity", name: "Ballot order does not matter", says: "Counting the same ballots in a different order gives the same result.", fits: counted,
    check: (t) => t.e.groups.length > 1 && same(t, { ...t.e, groups: [...t.e.groups].reverse().map((g) => (g.delegate === undefined ? g : { ...g, delegate: t.e.groups.length - 1 - g.delegate })) }, "Same ballots, reversed", "When the same ballots are counted in the opposite order", true) },
  { key: "neutrality", name: "Option order does not matter", says: "Listing the options in a different order on the ballot paper gives the same result.", fits: counted,
    check: (t) => same(t, { ...t.e, options: [...t.e.options].reverse() }, "Options listed in reverse", "When the options are listed in the opposite order") },
  { key: "homogeneity", name: "Scale does not matter", says: "Doubling every group of voters gives the same result.", fits: counted,
    check: (t) => same(t, { ...t.e, groups: t.e.groups.map((g) => ({ ...g, count: g.count * 2 })) }, "Every group doubled", "When every group of voters is doubled") },
  { key: "majority", name: "Majority criterion", says: "An option that more than half the voters put first always wins.", fits: (en) => single(en) && en.kind !== "liquid",
    check: (t) => { const w = t.e.options.find((o) => 2 * t.e.groups.reduce((s, g) => s + (firstOf(g, t.e.options) === o ? g.count : 0), 0) > t.n);
      return w !== undefined && (sole(t.res) === w || fail(`More than half the voters put ${w} first, but the result is “${plain(t.res)}”`, ["Load it", t.e, 1])); } },
  { key: "condorcet", name: "Condorcet criterion", says: "An option that beats every other head to head always wins.", fits: (en) => single(en) && en.kind !== "liquid",
    check: (t) => { const o = t.e.options, w = o.find((a) => o.every((b) => a === b || votesFor(t.e, a, b) > votesFor(t.e, b, a)));
      return w !== undefined && (sole(t.res) === w || fail(`${w} beats every other option head to head, but the result is “${plain(t.res)}”`, ["Load it", t.e, 1])); } },
  { key: "loser", name: "Condorcet loser criterion", says: "An option that loses to every other head to head never wins.", fits: (en) => single(en) && en.kind !== "liquid",
    check: (t) => { const o = t.e.options, l = o.find((a) => o.every((b) => a === b || votesFor(t.e, a, b) < votesFor(t.e, b, a)));
      return l !== undefined && (sole(t.res) !== l || fail(`${l} loses to every other option head to head, and still wins`, ["Load it", t.e, 1])); } },
  { key: "monotone", name: "Monotonicity", says: "Moving the winner up on some ballots never makes it lose.", fits: (en) => single(en) && en.kind !== "liquid" && en.cat !== "Probabilistic",
    check: (t) => { const w = t.res.result === "winner" ? t.res.winner : undefined; if (!w) return false; let tried = false;
      for (const [gi, g] of t.e.groups.entries()) for (const up of raises(g, w)) for (const k of new Set([g.count, Math.ceil(g.count / 2), 1])) {
        const e2 = { ...t.e, groups: t.e.groups.flatMap((x, i) => (i !== gi ? [x] : [{ ...up, count: k }, { ...g, count: g.count - k }].filter((y) => y.count > 0))) }, r2 = t.go(e2); tried = true;
        if (!set(r2).includes(w)) return fail(`${w} wins. Then ${k} voter${k > 1 ? "s" : ""} from “${t.en.text(g)}” move${k > 1 ? "" : "s"} ${w} up to “${t.en.text(up)}”, and the result becomes “${plain(r2)}”`, ["Before", t.e, 1], [`After ${w} gains support`, e2, 1]);
      }
      return tried; } },
  { key: "clones", name: "Independence of clones", says: "Adding a near-identical copy of an option never changes which side wins.", fits: (en) => single(en) && en.kind !== "liquid" && en.cat !== "Probabilistic",
    check: (t) => { const w = t.res.result === "winner" ? t.res.winner : undefined; if (!w) return false; let tried = false;
      for (const x of t.e.options) for (const split of [false, true]) { const x2 = x + " II", e2 = cloneOf(t.e, x, x2, split), r2 = t.go(e2); if (r2.result !== "winner") continue; tried = true;
        if (w === x ? r2.winner !== x && r2.winner !== x2 : r2.winner !== w) return fail(`${w} wins. Add ${x2}, ranked next to ${x} on every ballot, and ${r2.winner} wins instead`, ["Before", t.e, 1], [`With ${x2} standing`, e2, 1]);
      }
      return tried; } },
  { key: "committeeMonotone", name: "Committee monotonicity", says: "Adding a seat never removes someone already elected.", fits: committee,
    check: (t) => { if (t.p.seats + 1 > t.e.options.length) return false; const a: string[] = t.res.winners, b: string[] = t.go(t.e, t.p.seats + 1).winners, lost = a.find((x) => !b.includes(x));
      return lost === undefined || fail(`${lost} is elected with ${t.p.seats} seats but not with ${t.p.seats + 1}`, [`${t.p.seats} seats`, t.e, t.p.seats], [`${t.p.seats + 1} seats`, t.e, t.p.seats + 1]); } },
  { key: "quotaFirst", name: "A quota of first choices wins a seat", says: "A candidate who is the first choice of more than voters ÷ (seats + 1) is always elected.", fits: (en) => committee(en) && (en.kind === "ranked" || en.kind === "single"),
    check: (t) => { const first = Object.fromEntries(t.e.options.map((o) => [o, t.e.groups.reduce((s, g) => s + (rank(g)[0] === o ? g.count : 0), 0)])), owed = t.e.options.filter((o) => first[o] * (t.p.seats + 1) > t.n), left = owed.find((o) => !t.res.winners.includes(o));
      return owed.length > 0 && (left === undefined || fail(`${left} is the first choice of ${first[left]} of ${t.n} voters, more than a quota for ${t.p.seats} seats, and is not elected`, ["Load it", t.e, t.p.seats])); } },
  { key: "jr", name: "Justified representation", says: "No group of at least voters ÷ seats who all support one candidate is left with nobody they support.", fits: (en) => committee(en) && (en.kind === "approval" || en.kind === "scores"),
    check: (t) => { const w: string[] = t.res.winners; if (!t.p.seats) return false;
      for (const c of t.e.options) { if (w.includes(c)) continue; const size = t.e.groups.reduce((s, g) => { const sup = supports(t, g); return s + (sup.includes(c) && !sup.some((x) => w.includes(x)) ? g.count : 0); }, 0);
        if (size > 0 && size * t.p.seats >= t.n) return fail(`${size} of ${t.n} voters support ${c}, enough for one of ${t.p.seats} seats, and none of them supports anyone elected`, ["Load it", t.e, t.p.seats]); }
      return true; } },
  { key: "quotaRule", name: "Quota rule", says: "Every party's seats are its exact share rounded down or up.", fits: (en) => en.scen === "party",
    check: (t) => { const v = partyVotes(t.e), s = t.res.seats, off = t.e.options.find((o) => { const x = (v[o] * t.p.seats) / t.n; return s[o] < Math.floor(x + 1e-9) || s[o] > Math.ceil(x - 1e-9); });
      return off === undefined || fail(`${off} has ${v[off]} of ${t.n} votes, an exact share of ${Math.round(((v[off] * t.p.seats) / t.n) * 100) / 100} seats, and gets ${s[off]}`, ["Load it", t.e, t.p.seats]); } },
  { key: "houseMonotone", name: "House monotonicity", says: "Adding a seat to the house never costs a party a seat.", fits: (en) => en.scen === "party",
    check: (t) => { const a = t.res.seats, b = t.go(t.e, t.p.seats + 1).seats, lost = t.e.options.find((o) => b[o] < a[o]);
      return lost === undefined || fail(`${lost} has ${a[lost]} seats in a house of ${t.p.seats} but ${b[lost]} in a house of ${t.p.seats + 1}`, [`${t.p.seats} seats`, t.e, t.p.seats], [`${t.p.seats + 1} seats`, t.e, t.p.seats + 1]); } },
  { key: "order", name: "More votes, no fewer seats", says: "A party with more votes than another never gets fewer seats.", fits: (en) => en.scen === "party",
    check: (t) => { const v = partyVotes(t.e), s = t.res.seats; for (const a of t.e.options) for (const b of t.e.options) if (v[a] > v[b] && s[a] < s[b]) return fail(`${a} has more votes than ${b} (${v[a]} to ${v[b]}) but fewer seats (${s[a]} to ${s[b]})`, ["Load it", t.e, t.p.seats]);
      return true; } },
  { key: "majorityPreserved", name: "A majority keeps its majority", says: "A party with more than half the votes gets at least half the seats.", fits: (en) => en.scen === "party",
    check: (t) => { const v = partyVotes(t.e), big = t.e.options.find((o) => 2 * v[o] > t.n);
      return big !== undefined && (2 * t.res.seats[big] >= t.p.seats || fail(`${big} has ${v[big]} of ${t.n} votes but only ${t.res.seats[big]} of ${t.p.seats} seats`, ["Load it", t.e, t.p.seats])); } },
  { key: "repeatable", name: "Repeatable draw", says: "The same seed and ballots always give the same draw.", fits: (en) => !!en.random,
    check: (t) => norm(t.go(t.e)) === norm(t.res) || fail("Counting the same ballots with the same seed gave two different draws", ["Load it", t.e, t.p.seats]) },
];
export const propsFor = (en: Entry) => PROPS.filter((x) => x.fits(en));

// ---------- random electorates ----------
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const canBePartial = (en: Entry) => en.kind === "ranked";
// `partial` lets ranked ballots stop before ranking every option, which several textbook guarantees quietly assume never happens
export function electorate(en: Entry, i: number, partial = false): { e: Electorate; seats: number } {
  const r = rng(i * 7919 + 13), int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)), big = r() < 0.6 ? 15 : 4; // small counts make ties common
  const shuffle = <X>(xs: X[]) => { const a = [...xs]; for (let k = a.length - 1; k > 0; k--) { const j = int(0, k); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const make = (options: string[], groups: Group[], seats = 1) => ({ e: { key: "random", name: "Random", options, groups }, seats });
  if (en.scen === "party") { const v = PARTIES.map(() => int(0, big * 3)); if (r() < 0.3) v[int(0, 4)] = v.reduce((a, b) => a + b, 0) + int(1, big); return make(PARTIES, PARTIES.map((p, k) => ({ count: v[k], choice: p })), int(1, 12)); }
  if (en.scen === "mixed") return make(PARTIES.slice(0, 3), DISTRICTS.flatMap((district) => PARTIES.slice(0, 3).map((p) => ({ count: int(0, big), district, choice: p }))), int(1, 5));
  if (en.scen === "biprop") return make(PARTIES.slice(0, 3), Object.keys(REGIONS).flatMap((region) => PARTIES.slice(0, 3).map((p) => ({ count: int(0, big * 2), region, choice: p }))));
  if (en.scen === "pool") return make(Array.from({ length: 100 }, (_, k) => `Citizen ${k + 1}`), [{ count: 100 }], int(1, 10));
  if (en.scen === "liquid") { const k = int(2, 6); return make(CITIES, Array.from({ length: k }, (_, at) => { const to = int(0, k - 2); return r() < 0.6 ? { count: int(1, big), choice: CITIES[int(0, 3)] } : { count: int(1, big), delegate: to + (to >= at ? 1 : 0) }; })); }
  const options = en.scen === "committee" ? PEOPLE : CITIES, approve = reads(en, { approve: ["a"] }), scores = reads(en, { scores: { a: 1 } });
  return make(options, Array.from({ length: int(2, 5) }, () => {
    const ranking = shuffle(options).slice(0, partial && r() < 0.6 ? int(1, options.length - 1) : options.length), g: Group = { count: int(1, big), ranking };
    if (approve) g.approve = ranking.slice(0, int(1, ranking.length - 1));
    if (scores) { const s = ranking.map(() => int(0, 5)).sort((a, b) => b - a); g.scores = Object.fromEntries(ranking.map((o, k) => [o, s[k]])); }
    return g;
  }), en.scen === "committee" ? int(1, 4) : 1);
}

// ---------- searching and shrinking ----------
const evaluate = (en: Entry, prop: Prop, e: Electorate, seats: number): Counter | boolean => {
  try { const p = { seats, seed: 7 }; return prop.check({ en, e, p, res: run(en, e, p), n: total(e), go: (e2, s2 = seats) => run(en, e2, { seats: s2, seed: 7 }) }); }
  catch { return false; } // the library refused this electorate, so the property says nothing about it
};
function shrink(en: Entry, prop: Prop, e: Electorate, seats: number, found: Counter): Counter {
  for (let budget = 200, moved = true; moved && budget > 0; ) {
    moved = false;
    const edits = [
      ...(en.kind === "liquid" || e.groups.length < 2 ? [] : e.groups.map((_, i) => e.groups.filter((_, j) => j !== i))), // delegation refers to groups by position, so keep them
      ...[(c: number) => Math.ceil(c / 2), (c: number) => c - 1].flatMap((f) => e.groups.flatMap((g, i) => (g.count > 1 ? [e.groups.map((x, j) => (j === i ? { ...x, count: f(x.count) } : x))] : []))),
    ];
    for (const groups of edits) { const r = evaluate(en, prop, { ...e, groups }, seats); budget--;
      if (typeof r === "object") { e = { ...e, groups }; found = r; moved = true; break; } if (budget <= 0) break; }
  }
  return found;
}
// Check random electorates number `from` up to `to`. Electorates depend only on their number, so a search can be resumed or repeated.
export function hunt(en: Entry, prop: Prop, from: number, to: number, partial = false): { applied: number; counter?: Counter } {
  let applied = 0;
  for (let i = from; i < to; i++) { const { e, seats } = electorate(en, i, partial), r = evaluate(en, prop, e, seats);
    if (r === true) applied++; else if (r) return { applied, counter: shrink(en, prop, e, seats, r) }; }
  return { applied };
}
