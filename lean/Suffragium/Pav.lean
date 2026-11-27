import Suffragium.Thiele
/-! Proportional approval voting. Mirrors `src/systems/pav.ts`: Thiele's rule with the harmonic
weights 1, 1/2, 1/3, … (one per option). -/
namespace Suffragium.Pav

def harmonic (n : Nat) : List Rat := (List.range n).map fun i => 1 / ((i + 1 : Nat) : Rat)

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n := Thiele.count seats (harmonic n) P

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

/-- The committee has exactly `min seats n` members. -/
theorem count_length (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length = min seats n :=
  ⟨_, rfl, Thiele.bestCommittee_length seats (harmonic n) P⟩

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.Pav
