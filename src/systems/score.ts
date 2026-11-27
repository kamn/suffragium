// https://en.wikipedia.org/wiki/Score_voting
import { ElectionResult } from "../generic";
import { dedup, startElection as start, castWith, validScores, zeroes, best, Definition, Election, ScoreBallot } from "./helpers";

export type ScoreDefinition = Definition & { maxScore: number };
export type ScoreElection = Election<ScoreDefinition, ScoreBallot>;
// Scores run from 0 to maxScore.
export const createDefinition = (options: Array<string>, maxScore = 10): ScoreDefinition => ({ options: dedup(options), maxScore });
export const startElection = (definition: ScoreDefinition): ScoreElection => start<ScoreDefinition, ScoreBallot>(definition);
export const castBallot = castWith((d: ScoreDefinition, b: ScoreBallot) => validScores(d, b, d.maxScore));

// Highest total score wins.
export const getElectionResults = (election: ScoreElection): ElectionResult => {
  const totals = zeroes(election.definition.options);
  for (const b of election.ballots) for (const v of b.selection) totals[v.selection] += v.score;
  return best(totals);
};
