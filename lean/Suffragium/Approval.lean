import Suffragium.Basic
/-! Approval voting. Mirrors `src/systems/approval.ts`: a ballot lists the approved options; most
approvals wins, equal top totals tie. -/
namespace Suffragium.Approval

def count (P : Profile (Ranked n)) : Outcome n :=
  let totals := memo1 fun c => P.total fun b => b.count c
  best (opts n) fun c => totals c

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Approval
