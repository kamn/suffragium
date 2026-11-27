import Suffragium.Basic
/-! Expanding approvals rule. Mirrors `src/systems/expandingApprovals.ts`: Droop quota
`⌊ballots / (seats + 1)⌋ + 1`. Looking at each ballot's top 1, then top 2, … choices, whenever the best-supported
unelected option has (weighted) support of at least the quota it is elected and its supporters keep
`1 - quota / support` of their weight. Seats still empty at the end go to the best-supported options
in the last tally taken. A ballot's weight depends only on what the ballot says, so weights are a
function of the ballot. Support is compared with the quota exactly (within 1e-9 in the library). -/
namespace Suffragium.ExpandingApprovals

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (loop (min seats n) ((P.size / (seats + 1) + 1 : Nat) : Rat) (n + min seats n + 2) 1 [] (fun _ => 1) fun _ => 0)
where
  /-- Each step either elects an option or looks one rank deeper, so `n + k + 2` steps are enough.
  `support` is the last tally taken, which fills any seats left over. -/
  loop (k : Nat) (quota : Rat) : Nat → Nat → List (Fin n) → (Ranked n → Rat) → (Fin n → Rat) → List (Fin n)
    | 0, _, winners, _, support => finish k winners support
    | fuel + 1, depth, winners, weight, support =>
      if n < depth || k ≤ winners.length then finish k winners support else
      let hopeful := (opts n).filter fun o => !winners.contains o
      let tally := memo1 fun c => P.sum fun b => ((b.take depth).count c : Rat) * weight b
      match topK hopeful tally 1 with
      | [] => loop k quota fuel (depth + 1) winners weight tally
      | leader :: _ =>
        if tally leader < quota || tally leader == 0 then loop k quota fuel (depth + 1) winners weight tally else
        let keep := 1 - quota / tally leader
        loop k quota fuel depth (winners ++ [leader])
          (fun b => if (b.take depth).contains leader then weight b * keep else weight b) tally
  finish (k : Nat) (winners : List (Fin n)) (support : Fin n → Rat) : List (Fin n) :=
    winners ++ topK ((opts n).filter fun o => !winners.contains o) support (k - winners.length)

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.ExpandingApprovals
