import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
import Suffragium.Irv
/-! Condorcet–IRV. Mirrors `src/systems/condorcetIrv.ts`: the Condorcet winner if there is one,
otherwise the instant-runoff result (`Irv.lean`) on the same ballots. -/
namespace Suffragium.CondorcetIrv

def count (P : Profile (Ranked n)) : Outcome n :=
  match condorcetWinner (opts n) (pairwise P) with
  | some w => .winner w
  | none => Irv.count P

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that beats every other head to head wins. -/
theorem condorcet_of_winner {P : Profile (Ranked n)} {w : Fin n} (h : condorcetWinner (opts n) (pairwise P) = some w) :
    count P = .winner w := by simp [count, h]
/-- Without a Condorcet winner the result is instant runoff's. -/
theorem fallback {P : Profile (Ranked n)} (h : condorcetWinner (opts n) (pairwise P) = none) :
    count P = Irv.count P := by simp [count, h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun _ c h =>
  condorcet_of_winner (condorcetWinner_of_dominates (mem_opts c) (dominates_of h))

def check (i : Input) : String := (run i.ranked).text

end Suffragium.CondorcetIrv
