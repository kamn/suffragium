import Suffragium.Basic
/-! k-Borda. Mirrors `src/systems/kBorda.ts`: the `seats` highest Borda scores win, ties at the cut
going to ballot-paper order. -/
namespace Suffragium.KBorda

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (topK (opts n) (memo1 fun c => (bordaScores P (opts n) c : Rat)) seats)

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

/-- Every seat is filled while there are options left to fill it. -/
theorem count_length (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length = min seats n := ⟨_, rfl, by simp [topK_length, opts]⟩

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.KBorda
