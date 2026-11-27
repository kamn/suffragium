import Suffragium.Basic
/-! Majority judgment. Mirrors `src/systems/majorityJudgment.ts`: each option's grades give a
sequence of medians (take the lower median, remove it, repeat); the option whose sequence is
greatest at the first place they differ wins, and equal sequences tie.

The TypeScript sorts each option's list of grades. Here the grades are read through the profile as
a histogram (how many ballots gave each grade), and the medians are taken from the histogram. -/
namespace Suffragium.MajorityJudgment

/-- The highest grade on any ballot. The sum of every ballot's highest grade bounds the search. -/
def maxGrade (P : Profile Scores) : Nat := go (P.total fun b => b.foldl max 0) 0
where
  go : Nat → Nat → Nat
    | 0, g => g
    | fuel + 1, g => if P.count (fun b => g < b.foldl max 0) == 0 then g else go fuel (g + 1)

/-- For option `c`: how many ballots gave grade `0`, grade `1`, … up to `top`. -/
def histogram (P : Profile Scores) (top : Nat) (c : Fin n) : List Nat :=
  (List.range (top + 1)).map fun g => P.count fun b => Scores.of b c == g

/-- The grade at position `k` (from 0) of the sorted grades described by a histogram starting at grade `g`. -/
def nth : List Nat → Nat → Nat → Nat
  | [], g, _ => g
  | c :: cs, g, k => if k < c then g else nth cs (g + 1) (k - c)

/-- Medians in removal order, for `len` grades with histogram `h`. -/
def medians : Nat → List Nat → List Nat
  | 0, _ => []
  | len + 1, h => let m := nth h 0 (len / 2); m :: medians len (h.modify m (· - 1))

/-- Compare at the first place the sequences differ. -/
def cmp : List Nat → List Nat → Ordering
  | x :: xs, y :: ys => if x < y then .lt else if y < x then .gt else cmp xs ys
  | _, _ => .eq

def count (P : Profile Scores) : Outcome n :=
  let top := maxGrade P
  let seq := memo1 fun c => medians P.size (histogram P top c)
  toResult <| (opts n).foldl (fun acc o =>
    match acc with
    | [] => [o]
    | t :: _ => match cmp (seq o) (seq t) with
      | .gt => [o]
      | .eq => acc ++ [o]
      | .lt => acc) []

def run (ballots : List Scores) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.scores).text

end Suffragium.MajorityJudgment
