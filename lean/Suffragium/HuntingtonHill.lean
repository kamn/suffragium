import Suffragium.Criteria
/-! Huntington–Hill method. Mirrors `src/systems/huntingtonHill.ts`: highest averages with divisor
`√(s(s+1))`. The TypeScript compares `v / √(s(s+1))` in floating point; here the squares
`v² / (s(s+1))` are compared exactly, which orders quotients the same way without a square root.
A party with no seat yet has divisor 0, an infinitely large quotient, so every party with votes
gets a first seat before anyone gets a second. -/
namespace Suffragium.HuntingtonHill

/-- Votes per party, in ballot-paper order. -/
def votes (P : Profile (Fin n)) : List Nat := (opts n).map fun c => P.count (· == c)
def allocate (seats : Nat) (votes : List Nat) : List Nat := highestAverages (fun v s => (v * v, s * (s + 1))) votes seats
def count (seats : Nat) (P : Profile (Fin n)) : Outcome n := .seats (allocate seats (votes P))
def run (seats : Nat) (ballots : List (Fin n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Fin n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]
/-- Exactly the seats asked for are awarded whenever any party has a vote. -/
theorem fills (seats : Nat) (votes : List Nat) (h : ∃ x ∈ votes, 0 < x) : (allocate seats votes).sum = seats :=
  highestAverages_sum _ votes seats h

/-- Adding a seat to the house never costs a party a seat (no Alabama paradox). -/
theorem houseMonotone : HouseMonotone allocate := fun seats votes i => highestAverages_mono _ votes seats i

def check (i : Input) : String := (run i.seats i.single).text

end Suffragium.HuntingtonHill
