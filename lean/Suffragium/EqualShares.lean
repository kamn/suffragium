import Suffragium.Basic
/-! Method of equal shares (approval ballots, every seat costs 1). Mirrors `src/systems/equalShares.ts`:
every voter starts with `budget / voters`; the option whose approvers can pay for a seat with the
smallest equal payment `rho` is elected (voters short of `rho` pay all they have); if seats stay
empty the budget is raised by 1 and the count rerun ("Add1"), and options still missing are filled in
option order.

A voter's remaining budget depends only on what their ballot says, so budgets are a function of the
ballot. The TypeScript sorts each option's approvers by budget; a `Profile` cannot list voters, so the
count carries the list of budget values currently held (`levels`) and walks those in ascending order,
asking how many approvers hold each. Voters with the same budget are interchangeable in that walk, so
the payment found is the same. Comparisons are exact (the TypeScript allows 1e-9). -/
namespace Suffragium.EqualShares

/-- The smallest payment per approver of `c` that adds up to `left`, with `remaining` approvers not yet
accounted for. `levels` are the budget values still to consider, lowest first, without repeats. -/
def rho (P : Profile (Ranked n)) (budget : Ranked n → Rat) (c : Fin n) : List Rat → Rat → Nat → Option Rat
  | [], _, _ => none
  | v :: vs, left, remaining =>
    let m := P.count fun b => b.contains c && budget b == v
    if m == 0 then rho P budget c vs left remaining
    else if left ≤ v * (remaining : Rat) then some (left / (remaining : Rat))
    else rho P budget c vs (left - (m : Rat) * v) (remaining - m)

/-- One count with a given total budget. -/
def spend (seats : Nat) (P : Profile (Ranked n)) (total : Rat) : List (Fin n) :=
  loop seats [] (fun _ => total / (P.size : Rat)) [total / (P.size : Rat)]
where
  /-- One seat per unit of fuel. -/
  loop : Nat → List (Fin n) → (Ranked n → Rat) → List Rat → List (Fin n)
    | 0, winners, _, _ => winners
    | fuel + 1, winners, budget, levels =>
      let price := memo1 fun c =>
        if (P.sum fun b => if b.contains c then budget b else 0) < 1 then none
        else rho P budget c levels 1 (P.count fun b => b.contains c)
      match ((opts n).filter fun o => !winners.contains o).filterMap fun c => (price c).map fun r => (c, r) with
      | [] => winners
      | p :: ps =>
        let pick := ps.foldl (fun a q => if q.2 < a.2 then q else a) p
        let budget' := fun b => if b.contains pick.1 then (if budget b ≤ pick.2 then 0 else budget b - pick.2) else budget b
        let held := (0 :: levels ++ levels.map (· - pick.2)).eraseDups.filter fun v => 0 < P.count fun b => budget' b == v
        loop fuel (winners ++ [pick.1]) budget' (held.mergeSort fun a b => decide (a ≤ b))

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  let winners := add1 (P.size + 1) 0 []
  .winners (winners ++ ((opts n).filter fun o => !winners.contains o).take (min seats n - winners.length))
where
  /-- Rerun with budgets `seats`, `seats + 1`, … `seats + voters` until the seats are filled. -/
  add1 : Nat → Nat → List (Fin n) → List (Fin n)
    | 0, _, winners => winners
    | fuel + 1, extra, winners =>
      if winners.length < min seats n then add1 fuel (extra + 1) (spend seats P ((seats + extra : Nat) : Rat)) else winners

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.EqualShares
