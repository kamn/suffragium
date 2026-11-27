import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Smith set. Mirrors `src/systems/smith.ts`: the smallest set whose members all beat or tie
everyone outside it; more than one member is returned as a tie. -/
namespace Suffragium.Smith

def count (P : Profile (Ranked n)) : Outcome n := toResult (smithSet (opts n) (pairwise P))

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun _ c h => by
  simp [run, count, smithSet_of_dominates nodup_opts (mem_opts c) (dominates_of h), toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Smith
