import { Result, ElectionResult } from "../generic";

export const dedup = <T>(xs: Array<T>): Array<T> => {
  return [...new Set(xs)];
};

export type Definition = { options: Array<string> };
export type SeatsDefinition = Definition & { seats: number };
export type Election<D, B> = { definition: D; ballots: Array<B> };

export type SingleBallot = { selection: string };
export type RankedBallot = { selection: Array<string> };
export type ScoreBallot = { selection: Array<{ selection: string; score: number }> };

// Seat counts must be whole and non-negative; anything else is a programming error, so throw.
export const validSeats = (seats: number): number => {
  if (!Number.isInteger(seats) || seats < 0) throw new RangeError(`seats must be a non-negative integer, got ${seats}`);
  return seats;
};

export const createDefinition = (options: Array<string>): Definition => ({
  options: dedup(options),
});

export const startElection = <D, B = RankedBallot>(definition: D): Election<D, B> => ({
  definition,
  ballots: [],
});

export const castWith =
  <D, B>(isValid: (definition: D, ballot: B) => boolean) =>
  (election: Election<D, B>, ballot: B): Result<Election<D, B>> =>
    isValid(election.definition, ballot)
      ? { result: "success", data: { ...election, ballots: [...election.ballots, ballot] } }
      : { result: "failure" };

export const validSingle = (d: Definition, b: SingleBallot) => d.options.includes(b.selection);

export const validRanked = (d: Definition, b: RankedBallot) =>
  b.selection.every((x) => d.options.includes(x)) && dedup(b.selection).length === b.selection.length;

export const validScores = (d: Definition, b: ScoreBallot, max = Infinity) =>
  validRanked(d, { selection: b.selection.map((v) => v.selection) }) &&
  b.selection.every((v) => Number.isFinite(v.score) && v.score >= 0 && v.score <= max);

export const scoreOf = (b: ScoreBallot, option: string) =>
  b.selection.find((v) => v.selection === option)?.score ?? 0;

export const zeroes = (options: Array<string>): Record<string, number> =>
  Object.fromEntries(options.map((o) => [o, 0]));

export const toResult = (winners: Array<string>): ElectionResult =>
  winners.length === 0
    ? { result: "nowinner" }
    : winners.length === 1
    ? { result: "winner", winner: winners[0] }
    : { result: "tie", ties: winners };

const EPSILON = 1e-9; // fractional scores (Dowdall, STV weights) must still tie

// Highest score wins; several sharing the top score is a tie.
export const best = (scores: Record<string, number>, sign = 1): ElectionResult => {
  const entries = Object.entries(scores);
  if (entries.length === 0) return { result: "nowinner" };
  const top = Math.max(...entries.map(([, s]) => s * sign));
  return toResult(entries.filter(([, s]) => Math.abs(s * sign - top) < EPSILON).map(([o]) => o));
};

export const lowest = (scores: Record<string, number>) => best(scores, -1);

// ponytail: ties at the cut are broken by option order; no random/lot tie-break
// Scores within EPSILON count as level, so float rounding from the order ballots were added can't reorder them.
export const topK = (scores: Record<string, number>, k: number): Array<string> =>
  Object.keys(scores)
    .sort((a, b) => (Math.abs(scores[b] - scores[a]) < EPSILON ? 0 : scores[b] - scores[a]))
    .slice(0, k);

// Count each ballot for its highest-ranked option still in `remaining`.
export const firstChoices = (remaining: Array<string>, ballots: Array<RankedBallot>) => {
  const counts = zeroes(remaining);
  for (const b of ballots) {
    const top = b.selection.find((x) => remaining.includes(x));
    if (top !== undefined) counts[top]++;
  }
  return counts;
};

// Borda over `remaining`: n points for first, n-1 for second, ...; unranked get 0.
export const bordaScores = (remaining: Array<string>, ballots: Array<RankedBallot>) => {
  const scores = zeroes(remaining);
  for (const b of ballots) {
    b.selection.filter((x) => remaining.includes(x)).forEach((x, i) => (scores[x] += remaining.length - i));
  }
  return scores;
};

// Borda where the options a ballot leaves unranked share the points left over between them. A score is then
// half the option's pairwise margins plus a constant, which is what Baldwin and Nanson need to stay Condorcet methods.
export const sharedBordaScores = (remaining: Array<string>, ballots: Array<RankedBallot>) => {
  const scores = zeroes(remaining);
  for (const b of ballots) {
    const listed = b.selection.filter((x) => remaining.includes(x));
    listed.forEach((x, i) => (scores[x] += remaining.length - i));
    for (const x of remaining) if (!listed.includes(x)) scores[x] += (remaining.length - listed.length + 1) / 2;
  }
  return scores;
};

export type Pairwise = Record<string, Record<string, number>>;

// d[a][b] = ballots ranking a above b. Ranked options beat unranked ones.
export const pairwise = (options: Array<string>, ballots: Array<RankedBallot>): Pairwise => {
  const d: Pairwise = Object.fromEntries(options.map((a) => [a, zeroes(options)]));
  for (const { selection } of ballots) {
    const rank = (o: string) => (selection.includes(o) ? selection.indexOf(o) : Infinity);
    for (const a of options) for (const b of options) if (rank(a) < rank(b)) d[a][b]++;
  }
  return d;
};

export const beats = (d: Pairwise, a: string, b: string) => d[a][b] > d[b][a];

export const condorcetWinner = (options: Array<string>, d: Pairwise) =>
  options.find((a) => options.every((b) => a === b || beats(d, a, b)));

// Transitive closure of a relation (Floyd–Warshall).
export const closure = (options: Array<string>, rel: (a: string, b: string) => boolean) => {
  const r = Object.fromEntries(options.map((a) => [a, Object.fromEntries(options.map((b) => [b, rel(a, b)]))]));
  for (const k of options) for (const i of options) for (const j of options) r[i][j] ||= r[i][k] && r[k][j];
  return r;
};

// Highest-averages seat allocation (D'Hondt, Sainte-Laguë).
export const allocateSeats = (
  votes: Record<string, number>,
  seats: number,
  divisor: (seatsSoFar: number) => number
): Record<string, number> => {
  const won = zeroes(Object.keys(votes));
  const parties = Object.keys(votes).filter((p) => votes[p] > 0); // no votes, no seats
  if (parties.length === 0) return won;
  const quotient = (p: string) => votes[p] / divisor(won[p]); // divisor 0 → Infinity
  for (let i = 0; i < seats; i++) {
    // Equal quotients (incl. several at Infinity) go to the party with more votes, then option order.
    const next = parties.reduce((a, b) => (quotient(b) > quotient(a) || (quotient(b) === quotient(a) && votes[b] > votes[a]) ? b : a));
    won[next]++;
  }
  return won;
};

export const combinations = <T>(xs: Array<T>, k: number): Array<Array<T>> =>
  k === 0 ? [[]] : xs.flatMap((x, i) => combinations(xs.slice(i + 1), k - 1).map((c) => [x, ...c]));

// Smallest set whose members all beat-or-tie everyone outside it.
export const smithSet = (options: Array<string>, d: Pairwise) => {
  const reach = closure(options, (a, b) => d[a][b] >= d[b][a]);
  return options.filter((a) => options.every((b) => reach[a][b]));
};

// Schulze widest-path winners. strength(a, b) is the link a→b (0 = no link).
export const schulzeWinners = (items: Array<string>, strength: (a: string, b: string) => number) => {
  const p = Object.fromEntries(items.map((a) => [a, Object.fromEntries(items.map((b) => [b, a === b ? 0 : strength(a, b)]))]));
  for (const i of items)
    for (const j of items)
      for (const k of items)
        if (i !== j && j !== k && i !== k) p[j][k] = Math.max(p[j][k], Math.min(p[j][i], p[i][k]));
  return items.filter((a) => items.every((b) => p[a][b] >= p[b][a]));
};
