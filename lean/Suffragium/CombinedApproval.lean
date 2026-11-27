import Suffragium.Basic
/-! Combined approval voting. Mirrors `src/systems/combinedApproval.ts`: each ballot gives every
option +1, 0 or -1; the highest total wins and equal top totals tie. A ballot is a signed score per
option by position (missing positions count 0). -/
namespace Suffragium.CombinedApproval

def total (P : Profile (List Int)) (c : Fin n) : Rat := P.sum fun b => (b.getD c.val 0 : Int)

def count (P : Profile (List Int)) : Outcome n := best (opts n) (memo1 (total P))

def run (ballots : List (List Int)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (List Int)} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.ballots).text

end Suffragium.CombinedApproval
