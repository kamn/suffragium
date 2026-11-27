import Suffragium.Basic
/-! Single transferable vote. Mirrors `src/systems/stv.ts`: Droop quota; each round the leader at or
over the quota is elected and every ballot that elected them carries on at `surplus / total` of its
weight; otherwise the lowest is eliminated. Ties go to ballot-paper order. A ballot's weight depends
only on what the ballot says, so weights are a function of the ballot. -/
namespace Suffragium.Stv

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (loop ((P.size / (seats + 1) + 1 : Nat) : Rat) (n + 1) (opts n) [] fun _ => 1)
where
  loop (quota : Rat) : Nat → List (Fin n) → List (Fin n) → (Ranked n → Rat) → List (Fin n)
    | 0, _, elected, _ => elected
    | fuel + 1, hopeful, elected, weight =>
      if seats ≤ elected.length || hopeful.isEmpty then elected else
      if hopeful.length ≤ seats - elected.length then elected ++ hopeful else
      let tally := memo1 fun c => P.sum fun b => if top hopeful b == some c then weight b else 0
      match topK hopeful tally 1 with
      | [] => elected
      | leader :: _ =>
        if quota ≤ tally leader then
          let keep := (tally leader - quota) / tally leader
          loop quota fuel (hopeful.filter (· != leader)) (elected ++ [leader])
            fun b => if top hopeful b == some leader then weight b * keep else weight b
        else match topK hopeful (fun c => -tally c) 1 with
          | [] => elected
          | loser :: _ => loop quota fuel (hopeful.filter (· != loser)) elected weight

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.Stv
