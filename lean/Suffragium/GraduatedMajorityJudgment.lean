import Suffragium.MajorityJudgment
/-! Graduated majority judgment. Mirrors `src/systems/graduatedMajorityJudgment.ts`: an option's
score is `median + (above - below) / (2 (1 - above - below))`, where `above`/`below` are the shares
of its grades strictly above/below its median (the mean of the two middle grades when the number
of ballots is even). If every grade is off the median the score is the median. Highest score wins.

Grades are read through the profile as a histogram, as in `MajorityJudgment`. Scores are exact
fractions; the TypeScript treats floats within 1e-9 as level. -/
namespace Suffragium.GraduatedMajorityJudgment
open MajorityJudgment (maxGrade histogram nth)

/-- The score of an option whose `len` grades have histogram `h`. -/
def score (len : Nat) (h : List Nat) : Rat :=
  if len = 0 then 0 else
  let median : Rat := if len % 2 = 1 then nth h 0 (len / 2) else ((nth h 0 (len / 2 - 1) : Rat) + nth h 0 (len / 2)) / 2
  let share (q : Rat → Bool) : Rat := ((h.zipIdx.filter fun (_, g) => q g).map (·.1)).sum / len
  let above := share fun g => median < g
  let below := share fun g => g < median
  if 1 ≤ above + below then median else median + (above - below) / (2 * (1 - above - below))

def count (P : Profile Scores) : Outcome n :=
  let top := maxGrade P
  let s := memo1 fun c => score P.size (histogram P top c)
  best (opts n) s

def run (ballots : List Scores) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run (n := i.n) i.scores).text

end Suffragium.GraduatedMajorityJudgment
