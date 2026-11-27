import Suffragium.SainteLague
/-! Biproportional apportionment. Mirrors `src/systems/biproportional.ts`: party totals come from
Sainte-Laguë over the whole country; then a divisor per region and per party is fitted in turn
(regions first, then parties, up to 1000 rounds) until `round(votes / (regionDivisor × partyDivisor))`
gives every region and every party exactly its seats. Each divisor is found by the same 200-step
bisection as the TypeScript, stopping at the first midpoint that fits; halves round up, as
`Math.round` does. Rounding ties can make the targets unreachable by scaling. The library then repairs
the table by moving single seats across the nearest rounding boundary until every total is met;
this file models the scaling loop only, without that repair, so its result can miss some region or
party total where the library's does not.
Deliberate differences:
* All arithmetic is exact (`Rat`), where the TypeScript uses floats.
* Bisection starts from `[10⁻⁹, ⌈2·Σvalues + 1⌉]`; the TypeScript's upper end is `2·Σvalues + 1`
  itself. Rounding it up to a whole number keeps every divisor a fraction of bounded size
  (denominator at most `10⁹·2²⁰¹`). Without that the exact divisors grow about sixfold in length
  every round and more than a handful of rounds cannot be computed.
* The count also stops when a round leaves every divisor unchanged. Later rounds would repeat it, so
  this changes no result; it only avoids running out the 1000 rounds. -/
namespace Suffragium.Biproportional

/-- Party, region. -/
abbrev Ballot (n : Nat) := Fin n × Nat

/-- `Math.round`: nearest whole number, halves up. -/
def round (q : Rat) : Int := (q + 1 / 2).floor

/-- A divisor `D` with `Σ round(value / D) = target`, by bisection (the sum only falls as `D` grows). -/
def fitDivisor (values : List Rat) (target : Int) : Rat := go 200 (1 / 1000000000) (-(-(values.sum * 2 + 1)).floor : Int)
where
  go : Nat → Rat → Rat → Rat
    | 0, lo, hi => (lo + hi) / 2
    | fuel + 1, lo, hi =>
      let mid := (lo + hi) / 2
      let seats := (values.map fun v => round (v / mid)).sum
      if seats = target then mid else if seats > target then go fuel mid hi else go fuel lo mid

def intSum (xs : List Int) : Int := xs.foldl (· + ·) 0

/-- `votes`: one row per region, one entry per party. Returns seats in the same shape. -/
def apportion (votes : List (List Nat)) (regionSeats partySeats : List Nat) : List (List Nat) :=
  let parties := List.range partySeats.length
  loop parties 1000 (votes.map fun _ => 1) (parties.map fun _ => 1)
where
  seatsAt (rd pd : List Rat) : List (List Int) :=
    votes.zipIdx.map fun (row, r) => row.zipIdx.map fun (v, p) => round ((v : Rat) / (rd.getD r 1 * pd.getD p 1))
  loop (parties : List Nat) : Nat → List Rat → List Rat → List (List Nat)
    | 0, rd, pd => (seatsAt rd pd).map (·.map Int.toNat)
    | fuel + 1, rd, pd =>
      let s := seatsAt rd pd
      let balanced := s.map intSum == regionSeats.map Int.ofNat &&
        parties.map (fun p => intSum (s.map (·.getD p 0))) == partySeats.map Int.ofNat
      if balanced then s.map (·.map Int.toNat) else
      let rd' := votes.zipIdx.map fun (row, r) => fitDivisor (row.zipIdx.map fun (v, p) => (v : Rat) / pd.getD p 1) (regionSeats.getD r 0)
      let pd' := parties.map fun p => fitDivisor (votes.zipIdx.map fun (row, r) => (row.getD p 0 : Rat) / rd'.getD r 1) (partySeats.getD p 0)
      if rd' == rd && pd' == pd then s.map (·.map Int.toNat) else loop parties fuel rd' pd'

def count (regionSeats : List Nat) (P : Profile (Ballot n)) : Outcome n :=
  let votes := (List.range regionSeats.length).map fun r => (opts n).map fun c => P.count fun b => b.1 == c && b.2 == r
  let partyVotes := (opts n).map fun c => P.count fun b => b.1 == c && b.2 < regionSeats.length
  .regions (apportion votes regionSeats (SainteLague.allocate regionSeats.sum partyVotes))

def run (regionSeats : List Nat) (ballots : List (Ballot n)) : Outcome n := count regionSeats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ballot n)} (h : a.Perm b) : run regionSeats a = run regionSeats b := by
  simp [run, Profile.of_perm h]

/-- `extra` is the seats of each region; a ballot is `[party, region]`. -/
def check (i : Input) : String :=
  let ballots : List (Ballot i.n) := i.ballots.filterMap fun b =>
    match b with
    | [p, r] => do pure (← toFin? i.n p, r.toNat)
    | _ => none
  (run (i.extra.map Int.toNat) ballots).text

end Suffragium.Biproportional
