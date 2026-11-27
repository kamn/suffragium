import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Black's method. Mirrors `src/systems/black.ts`: the Condorcet winner if there is one, otherwise
the Borda winner (level Borda scores tie). -/
namespace Suffragium.Black

def count (P : Profile (Ranked n)) : Outcome n :=
  match condorcetWinner (opts n) (pairwise P) with
  | some w => .winner w
  | none => let s := memo1 (bordaScores P (opts n)); best (opts n) fun c => s c

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that beats every other head to head wins. -/
theorem condorcet_of_winner {P : Profile (Ranked n)} {w : Fin n} (h : condorcetWinner (opts n) (pairwise P) = some w) :
    count P = .winner w := by simp [count, h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun _ c h =>
  condorcet_of_winner (condorcetWinner_of_dominates (mem_opts c) (dominates_of h))

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Black
