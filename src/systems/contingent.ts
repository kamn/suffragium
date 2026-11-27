// https://en.wikipedia.org/wiki/Contingent_vote (instant two-round system)
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, Definition, Election, RankedBallot } from "./helpers";
import { firstChoices, best, toResult, combinations } from "./helpers";

export { createDefinition, startElection };
export const castBallot = castWith(validRanked);
export type ContingentElection = Election<Definition, RankedBallot>;

// Majority of first preferences wins outright; otherwise everyone but the top two is eliminated at
// once and the finalists face a runoff. When a tie leaves more than one possible pair of finalists,
// every such runoff is run: an option that wins them all wins, otherwise those who could win tie.
export const getElectionResults = (election: ContingentElection): ElectionResult => {
  const { options } = election.definition;
  if (options.length < 2) return toResult(options);
  const first = firstChoices(options, election.ballots);
  const counts = Object.values(first).sort((a, b) => b - a);
  if (counts[0] > election.ballots.length / 2) return best(first);
  const top = options.filter((o) => first[o] === counts[0]);
  const pairs = top.length > 1 ? combinations(top, 2) : options.filter((o) => first[o] === counts[1]).map((o) => [top[0], o]);
  const winners = pairs.flatMap((pair) => {
    const runoff = best(firstChoices(pair, election.ballots));
    return runoff.result === "winner" ? [runoff.winner] : runoff.result === "tie" ? runoff.ties : [];
  });
  return toResult(options.filter((o) => winners.includes(o)));
};
