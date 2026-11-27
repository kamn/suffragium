import Suffragium.Basic
/-! Sequential proportional approval voting. Mirrors `src/systems/spav.ts`: seats are filled one at a
time; a ballot that already has `k` approved winners counts `1/(k+1)` toward each remaining option it
approves. Level scores go to option order (exactly level here, within 1e-9 in the TypeScript). -/
namespace Suffragium.Spav

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n := .winners (loop (min seats n) [])
where
  /-- One seat per unit of fuel. -/
  loop : Nat → List (Fin n) → List (Fin n)
    | 0, winners => winners
    | fuel + 1, winners =>
      let score := memo1 fun c => P.sum fun b => ((b.count c : Nat) : Rat) / ((1 + (b.filter winners.contains).length : Nat) : Rat)
      match topK ((opts n).filter fun o => !winners.contains o) score 1 with
      | [] => winners
      | next :: _ => loop fuel (winners ++ [next])

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

theorem loop_length_le (P : Profile (Ranked n)) (fuel : Nat) (winners : List (Fin n)) :
    (count.loop P fuel winners).length ≤ winners.length + fuel := by
  induction fuel generalizing winners with
  | zero => simp [count.loop]
  | succ k ih =>
    simp only [count.loop]
    split
    · omega
    · exact Nat.le_trans (ih _) (by simp; omega)

/-- Never more winners than seats, or than options. -/
theorem count_length_le (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length ≤ min seats n :=
  ⟨_, rfl, by simpa using loop_length_le P (min seats n) []⟩

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.Spav
