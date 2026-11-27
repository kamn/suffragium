import Suffragium.Basic
/-! Phragmén's sequential rule. Mirrors `src/systems/phragmen.ts`: each seat costs one unit of load
shared by the winner's approvers; the option whose approvers would end with the lowest load is elected
and their loads are raised to that level. Options nobody approves have infinite load and come last, in
option order. A voter's load depends only on what their ballot says (ballots that say the same are
always raised together), so loads are a function of the ballot. Level loads go to option order
(exactly level here, within 1e-9 in the TypeScript). -/
namespace Suffragium.Phragmen

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n := .winners (loop (min seats n) [] fun _ => 0)
where
  /-- One seat per unit of fuel. -/
  loop : Nat → List (Fin n) → (Ranked n → Rat) → List (Fin n)
    | 0, winners, _ => winners
    | fuel + 1, winners, load =>
      let rest := (opts n).filter fun o => !winners.contains o
      let approvers := memo1 fun c => P.count fun b => b.contains c
      let newLoad := memo1 fun c => (1 + P.sum fun b => if b.contains c then load b else 0) / (approvers c : Rat)
      match topK (rest.filter fun c => 0 < approvers c) (fun c => -newLoad c) 1 with
      | next :: _ =>
        let level := newLoad next
        loop fuel (winners ++ [next]) fun b => if b.contains next then level else load b
      | [] => match rest with
        | next :: _ => loop fuel (winners ++ [next]) load
        | [] => winners

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

theorem loop_length_le (P : Profile (Ranked n)) (fuel : Nat) (winners : List (Fin n)) (load : Ranked n → Rat) :
    (count.loop P fuel winners load).length ≤ winners.length + fuel := by
  induction fuel generalizing winners load with
  | zero => simp [count.loop]
  | succ k ih =>
    simp only [count.loop]
    split
    · exact Nat.le_trans (ih _ _) (by simp; omega)
    · split
      · exact Nat.le_trans (ih _ _) (by simp; omega)
      · omega

/-- Never more winners than seats, or than options. -/
theorem count_length_le (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length ≤ min seats n :=
  ⟨_, rfl, by simpa using loop_length_le P (min seats n) [] _⟩

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.Phragmen
