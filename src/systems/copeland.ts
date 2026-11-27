// https://en.wikipedia.org/wiki/Copeland%27s_method
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, pairwise, beats, zeroes, best, Definition, Election, RankedBallot } from "./helpers";

export { createDefinition, startElection };
export type CopelandElectionDefinition = Definition;
export type CopelandBallot = RankedBallot;
export type CopelandElection = Election<Definition, RankedBallot>;
export const castBallot = castWith(validRanked);

export const getAllOptionPairs = (options: Array<string>): Array<[string, string]> =>
  options.flatMap((a, i) => options.slice(i + 1).map((b): [string, string] => [a, b]));

// 1 point per pairwise win, 1/2 per pairwise tie; most points wins.
export const getElectionResults = (election: CopelandElection): ElectionResult => {
  const { options } = election.definition;
  const d = pairwise(options, election.ballots);
  const scores = zeroes(options);
  for (const [a, b] of getAllOptionPairs(options)) {
    if (beats(d, a, b)) scores[a]++;
    else if (beats(d, b, a)) scores[b]++;
    else (scores[a] += 0.5), (scores[b] += 0.5);
  }
  return best(scores);
};
