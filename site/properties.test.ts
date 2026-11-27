// Property tests for every system on random electorates (see properties.ts).
// HOLDS is the baseline: each system with the properties no random election has broken. One of these
// starting to fail is a regression, or a newly found counterexample that deserves a look before the line is edited.
import { test, expect } from "bun:test";
import { CATALOG, byKey } from "./catalog";
import { PROPS, propsFor, hunt, canBePartial } from "./properties";

const HOLDS: Record<string, string> = {
  fptp: "wellFormed anonymity neutrality homogeneity majority monotone",
  antiPlurality: "wellFormed anonymity neutrality homogeneity monotone",
  approval: "wellFormed anonymity neutrality homogeneity monotone clones",
  positional: "wellFormed anonymity neutrality homogeneity monotone",
  irv: "wellFormed anonymity neutrality homogeneity majority loser",
  contingent: "wellFormed anonymity neutrality homogeneity majority loser",
  supplementary: "wellFormed anonymity neutrality homogeneity majority",
  bucklin: "wellFormed anonymity neutrality homogeneity majority loser monotone",
  coombs: "wellFormed anonymity neutrality homogeneity majority loser",
  borda: "wellFormed anonymity neutrality homogeneity loser monotone",
  dowdall: "wellFormed anonymity neutrality homogeneity monotone",
  baldwin: "wellFormed anonymity neutrality homogeneity majority condorcet loser",
  nanson: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
  copeland: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
  kemeny: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
  minimax: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone clones",
  rankedPairs: "wellFormed anonymity homogeneity majority condorcet loser monotone clones",
  schulze: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone clones",
  black: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
  tideman: "wellFormed anonymity neutrality homogeneity majority condorcet loser",
  condorcetIrv: "wellFormed anonymity neutrality homogeneity majority condorcet loser",
  dasguptaMaskin: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
  smith: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone clones",
  schwartz: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone clones",
  score: "wellFormed anonymity neutrality homogeneity monotone clones",
  stars: "wellFormed anonymity neutrality homogeneity loser monotone clones",
  majorityJudgment: "wellFormed anonymity neutrality homogeneity loser monotone clones",
  graduatedMajorityJudgment: "wellFormed anonymity neutrality homogeneity loser monotone clones",
  threeTwoOne: "wellFormed anonymity homogeneity majority",
  combinedApproval: "wellFormed anonymity neutrality homogeneity loser monotone",
  quadratic: "wellFormed anonymity neutrality homogeneity loser monotone",
  stv: "wellFormed fills anonymity quotaFirst",
  cpoStv: "wellFormed fills anonymity quotaFirst",
  schulzeStv: "wellFormed fills anonymity homogeneity quotaFirst",
  quotaBorda: "wellFormed fills anonymity quotaFirst",
  kBorda: "wellFormed fills anonymity homogeneity committeeMonotone",
  expandingApprovals: "wellFormed fills anonymity quotaFirst",
  limited: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  sntv: "wellFormed fills anonymity homogeneity committeeMonotone quotaFirst",
  block: "wellFormed fills anonymity homogeneity",
  blockApproval: "wellFormed fills anonymity homogeneity committeeMonotone",
  cumulative: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  satisfactionApproval: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  thiele: "wellFormed fills anonymity homogeneity jr",
  pav: "wellFormed fills anonymity homogeneity jr",
  spav: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  phragmen: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  equalShares: "wellFormed fills anonymity jr",
  minimaxApproval: "wellFormed fills anonymity homogeneity",
  rrv: "wellFormed fills anonymity homogeneity committeeMonotone jr",
  dhondt: "wellFormed fills anonymity homogeneity houseMonotone order majorityPreserved",
  sainteLague: "wellFormed fills anonymity homogeneity houseMonotone order",
  huntingtonHill: "wellFormed fills anonymity homogeneity houseMonotone order",
  largestRemainder: "wellFormed fills anonymity homogeneity quotaRule order",
  biproportional: "wellFormed anonymity",
  parallel: "wellFormed fills anonymity homogeneity",
  mmp: "wellFormed fills anonymity homogeneity",
  sortition: "wellFormed fills repeatable",
  randomBallot: "wellFormed repeatable",
  multipleRandomBallots: "wellFormed repeatable",
  maximalLotteries: "wellFormed anonymity homogeneity majority condorcet loser",
  fractionalApproval: "wellFormed anonymity neutrality homogeneity loser",
  liquidDemocracy: "wellFormed anonymity neutrality homogeneity",
  dodgson: "wellFormed anonymity neutrality homogeneity majority condorcet loser monotone",
};
const TRIES: Record<string, number> = { dodgson: 25, schulzeStv: 60, cpoStv: 100 }; // these enumerate committees or search swaps, so fewer elections

test("every system has a baseline", () => {
  expect(Object.keys(HOLDS).sort()).toEqual(CATALOG.map((e) => e.key).sort());
  for (const en of CATALOG) for (const k of HOLDS[en.key].split(" ")) expect(propsFor(en).map((p) => p.key)).toContain(k);
});

for (const en of CATALOG)
  test(`${en.key} keeps its properties`, () => {
    for (const prop of propsFor(en).filter((p) => HOLDS[en.key].split(" ").includes(p.key)))
      for (const partial of canBePartial(en) ? [false, true] : [false]) expect(hunt(en, prop, 0, TRIES[en.key] ?? 150, partial).counter?.why).toBeUndefined();
  }, 60000);

// the search is only worth trusting if it finds the failures voting theory says are there
test("textbook failures are found", () => {
  for (const [key, prop] of [["irv", "monotone"], ["fptp", "clones"], ["borda", "majority"], ["fptp", "condorcet"], ["largestRemainder", "houseMonotone"], ["sainteLague", "majorityPreserved"], ["stv", "committeeMonotone"], ["block", "jr"]])
    expect(hunt(byKey(key)!, PROPS.find((p) => p.key === prop)!, 0, 400).counter).toBeDefined();
});
