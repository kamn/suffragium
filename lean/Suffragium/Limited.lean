import Suffragium.Basic
/-! Limited voting. Mirrors `src/systems/limited.ts`, which also covers SNTV, block voting and block
approval: those differ only in `votesPerBallot`, the most options a ballot may list. Each listed
option gets one vote; the `seats` highest totals win, ties at the cut going to ballot-paper order.
`votesPerBallot` is enforced when a ballot is cast (`cast`), not in the count, as in the library. -/
namespace Suffragium.Limited

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (topK (opts n) (memo1 fun c => ((P.total fun b => b.count c : Nat) : Rat)) seats)

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

/-- Every seat is filled while there are options left to fill it. -/
theorem count_length (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length = min seats n := ⟨_, rfl, by simp [topK_length, opts]⟩

/-- `castBallot`: a ballot listing more than `votesPerBallot` options is rejected. -/
def cast (votesPerBallot : Nat) (ballots : List (Ranked n)) : List (Ranked n) := ballots.filter (·.length ≤ votesPerBallot)

def check (i : Input) : String :=
  (run i.seats (match i.extra with | v :: _ => cast v.toNat i.ranked | [] => i.ranked)).text

end Suffragium.Limited
