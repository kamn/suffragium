// https://en.wikipedia.org/wiki/Instant-runoff_voting
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, firstChoices, best, toResult, Definition, Election, RankedBallot } from "./helpers";

export { createDefinition, startElection };
export type IrvElectionDefinition = Definition;
export type IrvBallot = RankedBallot;
export type IrvElection = Election<Definition, RankedBallot>;
export const castBallot = castWith(validRanked);

// Until someone holds a majority of all ballots cast, eliminate the fewest first choices
// (options tied for fewest all go). If everyone left is tied, that's a tie.
// ponytail: majority is of all ballots, so a lone survivor short of it (exhausted ballots) is "nowinner"
export const getElectionResults = (election: IrvElection): ElectionResult => {
  const { ballots } = election;
  let remaining = election.definition.options;
  while (remaining.length > 0) {
    const first = firstChoices(remaining, ballots);
    if (remaining.some((o) => first[o] > ballots.length / 2)) return best(first);
    const low = Math.min(...Object.values(first));
    const kept = remaining.filter((o) => first[o] !== low);
    if (kept.length === 0) return toResult(remaining.length > 1 ? remaining : []);
    remaining = kept;
  }
  return toResult([]);
};
