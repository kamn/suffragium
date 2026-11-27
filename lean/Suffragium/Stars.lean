import Suffragium.Score
/-! STAR voting. Mirrors `src/systems/stars.ts`: the two highest score totals go to a runoff won by
the finalist more ballots scored higher; a level runoff goes to the higher total (a tie if those are
level too). Every option whose total reaches the second-highest total is a finalist, and three or
more finalists are reported as a tie with no runoff. Fewer than two options: the lone option wins. -/
namespace Suffragium.Stars

def count (P : Profile Scores) : Outcome n :=
  if n < 2 then toResult (opts n) else
  let t := memo1 fun c => (Score.total P c : Rat)
  -- the second-highest total, counting repeats
  match topK (opts n) t 2 with
  | [_, second] =>
    match (opts n).filter fun o => t second ≤ t o with
    | [a, b] =>
      let ra := P.count fun s => Scores.of s b < Scores.of s a
      let rb := P.count fun s => Scores.of s a < Scores.of s b
      if ra == rb then best [a, b] t else best [a, b] fun o => if o == a then ra else rb
    | finalists => toResult finalists
  | _ => toResult (opts n)

def run (ballots : List Scores) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.scores).text

end Suffragium.Stars
