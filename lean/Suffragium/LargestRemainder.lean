import Suffragium.Basic
/-! Largest remainder method. Mirrors `src/systems/largestRemainder.ts`: each party gets one seat per
full quota; leftover seats go to the largest remainders, and if a small quota (Imperiali) hands out
too many, seats are taken back from the smallest remainders among parties holding one. Ties go to
ballot-paper order. Arithmetic is exact where the TypeScript uses floats with a tolerance.
With the Hare quota and 0 seats the TypeScript quota is `Infinity` (nobody gets anything); that case
is spelled out here because `Rat` has no infinity. -/
namespace Suffragium.LargestRemainder

inductive Quota where
  | hare | droop | hagenbachBischoff | imperiali
  deriving DecidableEq, Repr

/-- The quota for `total` votes and `seats` seats (`seats > 0` for Hare). -/
def Quota.of : Quota → Nat → Nat → Rat
  | .hare, total, seats => (total : Rat) / seats
  | .droop, total, seats => ((total / (seats + 1) + 1 : Nat) : Rat)
  | .hagenbachBischoff, total, seats => (total : Rat) / ((seats + 1 : Nat) : Rat)
  | .imperiali, total, seats => (total : Rat) / ((seats + 2 : Nat) : Rat)

def count (quota : Quota) (seats : Nat) (P : Profile (Fin n)) : Outcome n :=
  if P.size = 0 || (quota = .hare && seats = 0) then .seats ((opts n).map fun _ => 0) else
  let q := quota.of P.size seats
  let share := memo1 fun c : Fin n => (P.count (· == c) : Rat) / q
  let won := memo1 fun c : Fin n => (share c).floor.toNat
  let rem := fun c : Fin n => share c - won c
  let given := ((opts n).map won).sum
  if given ≤ seats then
    let up := topK (opts n) rem (seats - given)
    .seats ((opts n).map fun c => won c + if up.contains c then 1 else 0)
  else
    let down := topK ((opts n).filter fun c => 0 < won c) (fun c => -rem c) (given - seats)
    .seats ((opts n).map fun c => won c - if down.contains c then 1 else 0)

def run (quota : Quota) (seats : Nat) (ballots : List (Fin n)) : Outcome n := count quota seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Fin n)} (h : a.Perm b) : run quota seats a = run quota seats b := by
  simp [run, Profile.of_perm h]

/-- The Hare-quota rule as a function of the vote totals alone: the profile of `votes[c]` ballots for each party `c`. -/
def allocate (seats : Nat) (votes : List Nat) : List Nat :=
  let v := fun c : Fin votes.length => votes.getD c.val 0
  match count .hare seats ⟨fun w => ((opts _).map fun c => v c * w c).sum, fun w => ((opts _).map fun c => (v c : Rat) * w c).sum⟩ with
  | .seats s => s
  | _ => []

/-- The catalog exercises the default (Hare) quota. -/
def check (i : Input) : String := (run .hare i.seats i.single).text

end Suffragium.LargestRemainder
