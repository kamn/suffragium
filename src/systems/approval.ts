// https://en.wikipedia.org/wiki/Approval_voting
import { ElectionResult } from "../generic";
import { createDefinition, startElection, castWith, validRanked, zeroes, best, Definition, Election, RankedBallot } from "./helpers";

export { createDefinition, startElection };
export type ApprovalElectionDefinition = Definition;
export type ApprovalBallot = RankedBallot;
export type ApprovalElection = Election<Definition, RankedBallot>;
// Each ballot lists the options the voter approves of (each at most once).
export const castBallot = castWith(validRanked);

// Most approvals wins.
export const getElectionResults = (election: ApprovalElection): ElectionResult => {
  const totals = zeroes(election.definition.options);
  for (const b of election.ballots) for (const x of b.selection) totals[x]++;
  return best(totals);
};
