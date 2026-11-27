// Writes lean/Suffragium/Counterexamples.lean: every criterion failure the property tests find for a
// system whose criterion is stated in Criteria.lean becomes a theorem `¬ Criterion rule`, proved by
// that one election. Run with `bun lean/counterexamples.ts` (build.sh does), then `lake build` checks them.
import { CATALOG } from "../site/catalog";
import { Entry, Electorate, rank, run, choice } from "../site/model";
import { PROPS, hunt, canBePartial, Counter } from "../site/properties";
import { pairwise, beats } from "../src/systems/helpers";

const TRIES: Record<string, number> = { dodgson: 25 };
const Name = (mod: string) => mod[0].toUpperCase() + mod.slice(1);
// how a module's counting function becomes a rule on ranked ballots, where it is not simply `run`
const RULE: Record<string, string> = { fptp: "(fun bs => Fptp.run (bs.filterMap List.head?))", positional: "(Positional.run [3, 1])" };
const ranked = (en: Entry) => en.scen === "single" && !en.random && en.cat !== "Probabilistic" && (en.kind === "ranked" || en.key === "fptp")
  && en.key !== "supplementary"; // its ballots show only two choices, so criteria about the voters' full rankings cannot be stated on them
const CRITERIA: Record<string, [string, string]> = { majority: ["Majority", "the majority criterion"], condorcet: ["Condorcet", "the Condorcet criterion"], loser: ["CondorcetLoser", "the Condorcet loser criterion"], monotone: ["Monotone", "monotonicity"],
  houseMonotone: ["HouseMonotone", "house monotonicity"], quotaRule: ["QuotaRule", "the quota rule"], majorityPreserved: ["KeepsMajority", "majority preservation"] };

const ballots = (en: Entry, e: Electorate) => e.groups.filter((g) => g.count).map((g) => ({ count: g.count, r: (en.kind === "ranked" ? (en.ballot(g, 0, 0, e, { seats: 1, seed: 7 }).selection as string[]) : rank(g)).map((o) => e.options.indexOf(o)) }));
const list = (en: Entry, e: Electorate) => "(" + ballots(en, e).map((b) => (b.count === 1 ? `[[${b.r}]]` : `List.replicate ${b.count} [${b.r}]`)).join(" ++ ") + ` : List (Ranked ${e.options.length}))`;
const votes = (e: Electorate) => `[${e.options.map((o) => e.groups.reduce((s, g) => s + (choice(g) === o ? g.count : 0), 0))}]`;

function proof(en: Entry, key: string, c: Counter): string | null {
  const [a, b] = c.cases, e = a.e, n = e.options.length, at = (o: string) => e.options.indexOf(o);
  if (en.scen === "party") { const v = e.options.map((o) => e.groups.reduce((s, g) => s + (choice(g) === o ? g.count : 0), 0)), V = v.reduce((x, y) => x + y, 0), s = run(en, e, { seats: a.seats, seed: 7 }).seats;
    if (key === "houseMonotone") { const s2 = run(en, e, { seats: a.seats + 1, seed: 7 }).seats; return `absurd (h ${a.seats} ${votes(e)} ${e.options.findIndex((o) => s2[o] < s[o])}) (by native_decide)`; }
    if (key === "quotaRule") return `absurd (h ${a.seats} ${votes(e)} ${e.options.findIndex((o, i) => !(v[i] * a.seats < s[o] * V + V && s[o] * V < v[i] * a.seats + V))} (by decide)) (by native_decide)`;
    return `absurd (h ${a.seats} ${votes(e)} ${v.findIndex((x) => 2 * x > V)} (by decide)) (by native_decide)`; }
  const bs = ballots(en, e), d = pairwise(e.options, bs.flatMap((x) => Array(x.count).fill({ selection: x.r.map((i) => e.options[i]) })));
  if (key === "majority") { const first: Record<number, number> = {}; for (const x of bs) if (x.r.length) first[x.r[0]] = (first[x.r[0]] ?? 0) + x.count;
    const c = Object.keys(first).find((k) => 2 * first[+k] > bs.reduce((t, x) => t + x.count, 0)); return c === undefined ? null : `absurd (h (n := ${n}) ${list(en, e)} ${c} (by decide)) (by native_decide)`; }
  if (key === "condorcet") { const w = e.options.find((x) => e.options.every((y) => x === y || beats(d, x, y))); return w === undefined ? null : `absurd (h (n := ${n}) ${list(en, e)} ${at(w)} (by decide)) (by native_decide)`; }
  if (key === "loser") { const l = e.options.find((x) => e.options.every((y) => x === y || beats(d, y, x))); return l === undefined ? null : `absurd (by native_decide) (h (n := ${n}) ${list(en, e)} ${at(l)} (by decide) (by decide))`; }
  const w = run(en, e, { seats: 1, seed: 7 }).winner; // monotone: the same ballots before and after the winner is moved up on some
  return `absurd (h (n := ${n}) ${list(en, e)} ${list(en, b.e)} ${at(w)} (by native_decide) (by decide)) (by native_decide)`;
}

const out: string[] = [], imports = new Set<string>();
for (const en of CATALOG) {
  if (!(ranked(en) || en.scen === "party")) continue;
  const rule = en.scen === "party" ? `${Name(en.mod)}.allocate` : RULE[en.mod] ?? `@${Name(en.mod)}.run`;
  for (const prop of PROPS.filter((p) => p.fits(en) && CRITERIA[p.key])) {
    let r = hunt(en, prop, 0, TRIES[en.key] ?? 400), partial = false;
    if (!r.counter && canBePartial(en)) { r = hunt(en, prop, 0, TRIES[en.key] ?? 400, true); partial = true; }
    const p = r.counter && proof(en, prop.key, r.counter); if (!p) continue;
    imports.add(Name(en.mod));
    out.push(`/-- ${en.name} fails ${CRITERIA[prop.key][1]}${partial ? " once ballots may leave options unranked" : ""}. ${r.counter!.why.replace(/[“”]/g, '"')}. -/\ntheorem ${Name(en.mod)}.not_${prop.key} : ¬ ${CRITERIA[prop.key][0]} ${rule} := fun h =>\n  ${p}\n`);
  }
}
await Bun.write(`${import.meta.dir}/Suffragium/Counterexamples.lean`, `import Suffragium.Criteria\n${[...imports].map((m) => `import Suffragium.${m}`).join("\n")}\n/-!\nGenerated by \`lean/counterexamples.ts\` from the property tests; do not edit by hand.\nEach theorem refutes a criterion for one system with a single election. The premises are checked by\nthe kernel (\`decide\`); the results of running the count are evaluated by compiled code (\`native_decide\`).\n-/\nnamespace Suffragium\n\n${out.join("\n")}\nend Suffragium\n`);
console.log(`${out.length} counterexample theorems for ${imports.size} systems`);
