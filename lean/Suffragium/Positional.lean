import Suffragium.Basic
/-! Positional voting. Mirrors `src/systems/positional.ts`: the option ranked `i+1`-th on a ballot
gets `weights[i]` points (nothing past the end of the table); highest total wins, level tops tie.
`countWith` takes the point table as a function of the position so `Dowdall` can reuse it. -/
namespace Suffragium.Positional

/-- Points ballot `b` gives option `c` when position `i` (from 0) is worth `w i`. -/
def points (w : Nat → Rat) (b : Ranked n) (c : Fin n) : Rat :=
  (b.zipIdx.map fun (x, i) => if x == c then w i else 0).sum

def countWith (w : Nat → Rat) (P : Profile (Ranked n)) : Outcome n :=
  let scores := memo1 fun c => P.sum fun b => points w b c
  best (opts n) scores

def count (weights : List Int) (P : Profile (Ranked n)) : Outcome n := countWith (fun i => (weights.getD i 0 : Int)) P

def run (weights : List Int) (ballots : List (Ranked n)) : Outcome n := count weights (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {weights : List Int} {a b : List (Ranked n)} (h : a.Perm b) : run weights a = run weights b := by
  simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.extra i.ranked).text

end Suffragium.Positional
