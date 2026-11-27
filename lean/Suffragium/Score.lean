import Suffragium.Basic
/-! Score voting. Mirrors `src/systems/score.ts`: add up each option's scores; the highest total
wins and equal top totals tie. The score cap is enforced when a ballot is cast, not in the count. -/
namespace Suffragium.Score

def total (P : Profile Scores) (c : Fin n) : Nat := P.total fun b => Scores.of b c

def count (P : Profile Scores) : Outcome n :=
  let t := memo1 (total P)
  best (opts n) fun c => (t c : Rat)

def run (ballots : List Scores) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.scores).text

end Suffragium.Score
