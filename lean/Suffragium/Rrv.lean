import Suffragium.Basic
/-! Reweighted range voting. Mirrors `src/systems/rrv.ts`: seats are filled one at a time by the
highest weighted score total, where a ballot weighs `1 / (1 + (its scores for the winners so far) / maxScore)`.
Level totals go to option order. Weights are exact fractions; the TypeScript uses floats and treats
totals within 1e-9 as level. -/
namespace Suffragium.Rrv

/-- A ballot's weight once `winners` are elected: a function of the ballot's content only. -/
def weight (maxScore : Nat) (winners : List (Fin n)) (b : Scores) : Rat :=
  1 / (1 + (((winners.map (Scores.of b)).sum : Nat) : Rat) / maxScore)

def count (seats maxScore : Nat) (P : Profile Scores) : Outcome n := .winners (loop (min seats n) [])
where
  /-- One seat per unit of fuel. -/
  loop : Nat → List (Fin n) → List (Fin n)
    | 0, winners => winners
    | fuel + 1, winners =>
      let rest := (opts n).filter fun o => !winners.contains o
      let score := memo1 fun c => P.sum fun b => weight maxScore winners b * Scores.of b c
      match topK rest score 1 with
      | w :: _ => loop fuel (winners ++ [w])
      | [] => winners

def run (seats maxScore : Nat) (ballots : List Scores) : Outcome n := count seats maxScore (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) seats maxScore a = run seats maxScore b := by
  simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.seats (i.extra.headD 0).toNat i.scores).text

end Suffragium.Rrv
