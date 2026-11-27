import Suffragium.RandomJs
/-! Multiple random ballots. Mirrors `src/systems/multipleRandomBallots.ts`: ballots are drawn with
random-js's `pick` (one seeded Mersenne Twister for the whole count) from those not naming someone
already elected, until `seats` different options have come up or no such ballots remain. The draws
index the ballots in the order cast, so the ballot list is taken directly and there is no
`anonymous` theorem. -/
namespace Suffragium.MultipleRandomBallots

def run (seed seats : Nat) (ballots : List (Fin n)) : Outcome n := .winners (loop seats [] (RandomJs.seed seed))
where
  /-- Each round elects one more option, so `seats` rounds are enough. -/
  loop : Nat → List (Fin n) → RandomJs.Engine → List (Fin n)
    | 0, winners, _ => winners
    | fuel + 1, winners, e =>
      match RandomJs.pick (ballots.filter fun b => !winners.contains b) e with
      | (some w, e) => loop fuel (winners ++ [w]) e
      | (none, _) => winners

/-- No more winners than seats. -/
theorem loop_length (ballots : List (Fin n)) (fuel : Nat) (winners : List (Fin n)) (e : RandomJs.Engine) :
    (run.loop ballots fuel winners e).length ≤ winners.length + fuel := by
  induction fuel generalizing winners e with
  | zero => simp [run.loop]
  | succ k ih =>
    simp only [run.loop]
    split
    · rename_i w e2 _; have := ih (winners ++ [w]) e2; simp at this; omega
    · omega

def check (i : Input) : String := (run i.seed i.seats i.single).text

end Suffragium.MultipleRandomBallots
