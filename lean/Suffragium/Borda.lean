import Suffragium.Basic
/-! Borda count. Mirrors `src/systems/borda.ts`: with `n` options a first choice is worth `n`
points, the next `n-1`, …; unranked options get nothing. Highest total wins, level tops tie. -/
namespace Suffragium.Borda

def count (P : Profile (Ranked n)) : Outcome n :=
  let scores := memo1 (bordaScores P (opts n))
  best (opts n) fun c => scores c

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Borda
