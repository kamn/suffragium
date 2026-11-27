import Suffragium.Basic
/-! Fractional approval voting (conditional utilitarian rule). Mirrors
`src/systems/fractionalApproval.ts`: each voter who approves anything controls an equal share of the
probability and splits it evenly among the options they approve that have the most approvals overall.
Chances are exact fractions. -/
namespace Suffragium.FractionalApproval

def count (P : Profile (Ranked n)) : Outcome n :=
  let approvals := memo1 fun c => P.total fun b => b.count c
  let voting := P.count fun b => !b.isEmpty
  let favourites := fun (b : Ranked n) =>
    let top := (b.map approvals).foldl max 0
    b.filter fun x => approvals x == top
  .lottery ((opts n).map fun c => P.sum fun b =>
    (((favourites b).count c : Nat) : Rat) / (voting : Rat) / ((favourites b).length : Rat))

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- One chance per option. -/
theorem count_length (P : Profile (Ranked n)) : ∃ p, count P = .lottery p ∧ p.length = n :=
  ⟨_, rfl, by simp [opts]⟩

def check (i : Input) : String := (run i.ranked).text

end Suffragium.FractionalApproval
