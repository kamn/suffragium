// https://en.wikipedia.org/wiki/Biproportional_apportionment
import { RegionSeatResult } from "../generic";
import { dedup, validSeats, startElection as start, castWith, zeroes, allocateSeats, Definition, Election } from "./helpers";

export type BiproportionalDefinition = Definition & { regions: Record<string, number> };
export type BiproportionalBallot = { selection: string; region: string };
export type BiproportionalElection = Election<BiproportionalDefinition, BiproportionalBallot>;

// Options are parties; regions maps each region to its seat count.
export const createDefinition = (parties: Array<string>, regions: Record<string, number>): BiproportionalDefinition => ({
  options: dedup(parties),
  regions: Object.fromEntries(Object.entries(regions).map(([r, seats]) => [r, validSeats(seats)])),
});
export const startElection = (definition: BiproportionalDefinition): BiproportionalElection =>
  start<BiproportionalDefinition, BiproportionalBallot>(definition);
export const castBallot = castWith(
  (d: BiproportionalDefinition, b: BiproportionalBallot) => d.options.includes(b.selection) && b.region in d.regions
);

// Find D with sum(round(value / D)) === target by bisection (sum only falls as D grows).
const fitDivisor = (values: Array<number>, target: number) => {
  let [lo, hi] = [1e-9, values.reduce((a, b) => a + b, 0) * 2 + 1];
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const seats = values.reduce((s, v) => s + Math.round(v / mid), 0);
    if (seats === target) return mid;
    if (seats > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

// Party totals come from Sainte-Laguë over the whole country; then region and party divisors are
// adjusted in turn until every region and every party has exactly its seats (Sainte-Laguë rounding).
// A rounding tie can leave totals off by one whatever the divisors, so the table is then repaired (see `repair`).
// ponytail: alternating scaling in floats, capped at 1000 rounds; which side of an exact tie wins follows option order
export const getElectionResults = (election: BiproportionalElection): RegionSeatResult => {
  const parties = election.definition.options;
  const regionSeats = election.definition.regions;
  const regions = Object.keys(regionSeats);
  const votes = Object.fromEntries(regions.map((r) => [r, zeroes(parties)]));
  for (const b of election.ballots) votes[b.region][b.selection]++;
  const partyVotes = zeroes(parties);
  for (const r of regions) for (const p of parties) partyVotes[p] += votes[r][p];
  const totalSeats = Object.values(regionSeats).reduce((a, b) => a + b, 0);
  const partySeats = allocateSeats(partyVotes, totalSeats, (s) => 2 * s + 1);
  const rd = Object.fromEntries(regions.map((r) => [r, 1]));
  const pd = Object.fromEntries(parties.map((p) => [p, 1]));
  const seatsAt = (r: string, p: string) => Math.round(votes[r][p] / (rd[r] * pd[p]));
  const balanced = () =>
    regions.every((r) => parties.reduce((s, p) => s + seatsAt(r, p), 0) === regionSeats[r]) &&
    parties.every((p) => regions.reduce((s, r) => s + seatsAt(r, p), 0) === partySeats[p]);
  for (let i = 0; i < 1000 && !balanced(); i++) {
    for (const r of regions) rd[r] = fitDivisor(parties.map((p) => votes[r][p] / pd[p]), regionSeats[r]);
    for (const p of parties) pd[p] = fitDivisor(regions.map((r) => votes[r][p] / rd[r]), partySeats[p]);
  }
  const seats = Object.fromEntries(regions.map((r) => [r, Object.fromEntries(parties.map((p) => [p, seatsAt(r, p)]))]));
  if (!balanced()) repair(seats, regions, parties, regionSeats, partySeats, (r, p) => (votes[r][p] > 0 ? votes[r][p] / (rd[r] * pd[p]) : null));
  return { result: "seats-by-region", seats };
};

// Make every region and party total exact by moving single seats across the nearest rounding boundary.
// Taking a seat from a cell lowers its region and party by one; giving one raises both. Each pass finds
// the cheapest chain of such moves from a total that is too high to one that is too low (Bellman–Ford),
// where a move costs how far the cell's exact share is from the boundary it crosses. At a true tie that
// cost is zero, so this picks a valid biproportional table; `share` is null where a party has no votes.
const repair = (
  seats: Record<string, Record<string, number>>,
  regions: Array<string>,
  parties: Array<string>,
  regionSeats: Record<string, number>,
  partySeats: Record<string, number>,
  share: (r: string, p: string) => number | null
) => {
  const R = regions.length;
  const total = (xs: Array<number>) => xs.reduce((a, b) => a + b, 0);
  // surplus > 0: a region with too many seats or a party with too few (so a seat "flows" region → party when removed)
  const surplus = () => [
    ...regions.map((r) => total(parties.map((p) => seats[r][p])) - regionSeats[r]),
    ...parties.map((p) => partySeats[p] - total(regions.map((r) => seats[r][p]))),
  ];
  for (let pass = 0; pass < 1000; pass++) {
    const s = surplus();
    if (s.every((v) => v === 0)) return;
    const dist = s.map((v) => (v > 0 ? 0 : Infinity));
    const from: Array<number> = s.map(() => -1);
    for (let round = 0; round < s.length; round++)
      regions.forEach((r, i) =>
        parties.forEach((p, j) => {
          const q = share(r, p);
          const take = seats[r][p] > 0 ? (q ?? 0) - (seats[r][p] - 0.5) : Infinity; // region i → party j
          const give = q === null ? Infinity : seats[r][p] + 0.5 - q; // party j → region i
          if (dist[i] + take < dist[R + j] - 1e-12) [dist[R + j], from[R + j]] = [dist[i] + take, i];
          if (dist[R + j] + give < dist[i] - 1e-12) [dist[i], from[i]] = [dist[R + j] + give, R + j];
        })
      );
    const end = s.reduce((best, v, i) => (v < 0 && dist[i] < (best < 0 ? Infinity : dist[best]) ? i : best), -1);
    if (end < 0) return; // no chain of moves can fix it (a party with votes in too few regions, say)
    for (let at = end, steps = 0; from[at] >= 0 && steps <= s.length; at = from[at], steps++) {
      const [i, j] = at < R ? [at, from[at] - R] : [from[at], at - R];
      seats[regions[i]][parties[j]] += at < R ? 1 : -1;
      if (s[from[at]] > 0) break; // reached a total that was too high
    }
  }
};
