import Suffragium.Basic
/-! Minimax (Simpson–Kramer). Mirrors `src/systems/minimax.ts`: an option's score is the largest
number of ballots any opponent has over it; the smallest score wins, level scores tie. -/
namespace Suffragium.Minimax

/-- The most ballots any option has against `x`. -/
def worst (d : Fin n → Fin n → Nat) (x : Fin n) : Nat := ((opts n).map fun y => d y x).foldl max 0

def count (P : Profile (Ranked n)) : Outcome n :=
  let w := memo1 (worst (pairwise P))
  lowest (opts n) fun x => w x

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Minimax
