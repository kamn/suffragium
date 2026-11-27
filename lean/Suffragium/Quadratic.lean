import Suffragium.CombinedApproval
/-! Quadratic voting. Mirrors `src/systems/quadratic.ts`: a ballot casts a whole number of votes for
(negative: against) each option; the highest total wins and equal top totals tie. The credit budget
(n votes cost n² credits) is enforced when a ballot is cast, not in the count, so the count is the
same signed sum as combined approval. -/
namespace Suffragium.Quadratic

def count (P : Profile (List Int)) : Outcome n := CombinedApproval.count P

def run (ballots : List (List Int)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (List Int)} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.ballots).text

end Suffragium.Quadratic
