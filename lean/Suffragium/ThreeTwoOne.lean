import Suffragium.Basic
/-! 3-2-1 voting. Mirrors `src/systems/threeTwoOne.ts`: ratings are 2 (good), 1 (OK), 0 (bad).
The three options with the most "good" are semifinalists, the two of those with the fewest "bad"
are finalists, and the finalist rated higher on more ballots wins. Ties at each cut go to option
order; a level runoff is a tie, listed in finalist order. Fewer than two options: the lone option wins. -/
namespace Suffragium.ThreeTwoOne

def count (P : Profile Scores) : Outcome n :=
  let rated (r : Nat) := memo1 fun c : Fin n => P.count fun s => Scores.of s c == r
  let good := rated 2
  let bad := rated 0
  let semis := topK (opts n) (fun c => (good c : Rat)) 3
  match topK semis (fun c => -(bad c : Rat)) 2 with
  | [a, b] =>
    let ra := P.count fun s => Scores.of s b < Scores.of s a
    let rb := P.count fun s => Scores.of s a < Scores.of s b
    best [a, b] fun o => if o == a then ra else rb
  | _ => toResult (opts n)

def run (ballots : List Scores) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.scores).text

end Suffragium.ThreeTwoOne
