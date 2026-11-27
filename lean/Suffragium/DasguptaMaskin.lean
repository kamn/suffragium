import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Dasgupta–Maskin. Mirrors `src/systems/dasguptaMaskin.ts`: a Borda count restricted to the Smith
set; level top scores tie. -/
namespace Suffragium.DasguptaMaskin

def count (P : Profile (Ranked n)) : Outcome n :=
  let smith := smithSet (opts n) (pairwise P)
  let s := memo1 (bordaScores P smith)
  best smith fun c => s c

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun _ c h => by
  simp [run, count, smithSet_of_dominates nodup_opts (mem_opts c) (dominates_of h), best, maxRat, toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.DasguptaMaskin
