// https://en.wikipedia.org/wiki/Borda_count
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, bordaScores, best, Definition, Election, RankedBallot } from "./helpers";

export { createDefinition, startElection };
export type BordaElectionDefinition = Definition;
export type BordaBallot = RankedBallot;
export type BordaElection = Election<Definition, RankedBallot>;
export const castBallot = castWith(validRanked);

// n points for first, n-1 for second, ...; unranked options get 0. Highest total wins.
export const getElectionResults = (election: BordaElection): ElectionResult =>
  best(bordaScores(election.definition.options, election.ballots));
