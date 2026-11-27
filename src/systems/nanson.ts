// https://en.wikipedia.org/wiki/Nanson%27s_method
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, Definition, Election, RankedBallot } from "./helpers";
import { sharedBordaScores, toResult } from "./helpers";

export { createDefinition, startElection };
export const castBallot = castWith(validRanked);
export type NansonElection = Election<Definition, RankedBallot>;

// Repeatedly drop every option with a below-average Borda score.
// Options a ballot leaves unranked share its leftover points, so a head-to-head winner is never eliminated.
export const getElectionResults = (election: NansonElection): ElectionResult => {
  let remaining = election.definition.options;
  while (remaining.length > 1) {
    const scores = sharedBordaScores(remaining, election.ballots);
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    const kept = remaining.filter((o) => scores[o] * remaining.length >= total); // at or above average, without dividing
    if (kept.length === remaining.length) break;
    remaining = kept;
  }
  return toResult(remaining);
};
