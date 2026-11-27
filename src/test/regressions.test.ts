import { test, expect } from "bun:test";
import { run } from "./helpers";
import * as S from "../index";

const winner = (w: string) => ({ result: "winner" as const, winner: w });
const ranked = (s: string) => ({ selection: s.split("") });

test("IRV - tie after eliminations is a tie, not nowinner", () => {
  const r = run(S.irv, S.irv.createDefinition(["A", "B", "C"]), [[ranked("A"), 2], [ranked("B"), 2], [ranked("C"), 1]]);
  expect(r).toEqual({ result: "tie", ties: ["A", "B"] });
});

test("Ranked/approval ballots reject duplicate entries", () => {
  for (const sys of [S.approval, S.borda, S.bucklin, S.irv, S.copeland]) {
    const e = sys.startElection(sys.createDefinition(["A", "B"]));
    expect(sys.castBallot(e, ranked("AA")).result).toBe("failure");
  }
});

test("Score and STAR - scores are capped, non-negative, one per option", () => {
  const ballot = (...scores: Array<[string, number]>) => ({ selection: scores.map(([selection, score]) => ({ selection, score })) });
  const s = S.score.startElection(S.score.createDefinition(["A", "B"], 5));
  expect(S.score.castBallot(s, ballot(["A", 6])).result).toBe("failure");
  expect(S.score.castBallot(s, ballot(["A", 5])).result).toBe("success");
  const st = S.stars.startElection(S.stars.createDefinition(["A", "B"]));
  expect(S.stars.castBallot(st, ballot(["A", 6])).result).toBe("failure");
  expect(S.stars.castBallot(st, ballot(["A", -1])).result).toBe("failure");
  expect(S.stars.castBallot(st, ballot(["A", 5], ["A", 5])).result).toBe("failure");
  expect(S.stars.castBallot(st, ballot(["A", 5], ["B", 0])).result).toBe("success");
});

test("Copeland - ranked beats unranked; pairwise ties score a half", () => {
  const def = S.copeland.createDefinition(["A", "B", "C", "D"]);
  expect(run(S.copeland, def, [[ranked("A"), 2], [ranked("B"), 1]])).toEqual(winner("A"));
  // A beats C, ties B (1.5). B ties A, ties C (1). C loses to A, ties B (0.5).
  const abc = S.copeland.createDefinition(["A", "B", "C"]);
  expect(run(S.copeland, abc, [[ranked("ABC"), 1], [ranked("BAC"), 1], [ranked("ACB"), 1], [ranked("CBA"), 1]])).toEqual(winner("A"));
});

test("Seat allocation - no votes means no seats; scarce first seats go to the most votes", () => {
  expect(run(S.dhondt, S.dhondt.createDefinition(["A", "B"], 3), []).seats).toEqual({ A: 0, B: 0 });
  expect(run(S.dhondt, S.dhondt.createDefinition(["A", "B"], 3), [[{ selection: "B" }, 1]]).seats).toEqual({ A: 0, B: 3 });
  const hh = run(S.huntingtonHill, S.huntingtonHill.createDefinition(["A", "B"], 1), [[{ selection: "A" }, 1], [{ selection: "B" }, 100]]);
  expect(hh.seats).toEqual({ A: 0, B: 1 });
  const mmp = run(S.mixed, S.mixed.createMmpDefinition(["P", "Q"], { d1: { x: "P", y: "Q" } }, 2), []);
  expect(mmp).toEqual({ result: "mixed", districtWinners: {}, seats: { P: 0, Q: 0 } });
});

test("Seat counts must be non-negative integers", () => {
  for (const sys of [S.stv, S.cpoStv, S.schulzeStv, S.pav, S.spav, S.phragmen, S.equalShares, S.kBorda, S.quotaBorda,
    S.expandingApprovals, S.minimaxApproval, S.satisfactionApproval, S.dhondt, S.sainteLague, S.huntingtonHill, S.largestRemainder]) {
    expect(() => sys.createDefinition(["A", "B", "C"], -1)).toThrow(RangeError);
    expect(() => sys.createDefinition(["A", "B", "C"], 1.5)).toThrow(RangeError);
    expect(sys.createDefinition(["A", "B", "C"], 2).seats).toBe(2);
  }
  expect(() => S.thiele.createDefinition(["A"], -1, [1])).toThrow(RangeError);
  expect(() => S.limited.createDefinition(["A"], 0.5, 1)).toThrow(RangeError);
  expect(() => S.cumulative.createDefinition(["A"], -1, 3)).toThrow(RangeError);
  expect(() => S.rrv.createDefinition(["A"], -1, 5)).toThrow(RangeError);
  expect(() => S.multipleRandomBallots.createDefinition(1, ["A"], -1)).toThrow(RangeError);
  expect(() => S.mixed.createParallelDefinition(["P"], {}, -1)).toThrow(RangeError);
  expect(() => S.biproportional.createDefinition(["P"], { r1: 1.5 })).toThrow(RangeError);
});
