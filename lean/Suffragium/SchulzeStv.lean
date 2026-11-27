import Suffragium.CpoStv
/-! Schulze STV. Mirrors `src/systems/schulzeStv.ts`: committees A and B that differ by one candidate
(B has `out` where A does not) are linked with strength the largest z such that every member of A
can be given z votes from voters who rank that member above `out` — by Hall's theorem the minimum
over non-empty subsets T of A of (voters preferring some member of T to `out`) / |T|. The Schulze
winner over these links is elected; if several are level, the one whose members are the first choice
of the most ballots, and of those the first in the library's committee order. As in the library there is no proportional completion: unranked is below every ranked option.
Uses `schulze` from `CpoStv.lean`. -/
namespace Suffragium.SchulzeStv
open CpoStv (schulze rmin tabulate look)

def strength (P : Profile (Ranked n)) (a b : List (Fin n)) : Rat :=
  match b.find? fun x => !a.contains x with
  | none => 0
  | some out =>
    let sizes := (List.range a.length).flatMap fun s => (combinations a (s + 1)).map fun t =>
      ((P.count fun v => t.any fun c => prefers v c out : Nat) : Rat) / (t.length : Rat)
    match sizes with
    | [] => 0
    | x :: xs => xs.foldl rmin x

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  let cs := (combinations (opts n) (min seats n)).toArray
  let links := tabulate cs.size fun i j =>
    if i != j && (cs[i].filter fun x => !cs[j].contains x).length == 1 then strength P cs[i] cs[j] else 0
  let link := look (m := cs.size) links
  match schulze cs.size fun x y => if link y x < link x y then link x y else 0 with
  | w :: ws =>
    let first := memo1 fun i : Fin cs.size => P.count fun v => match v.head? with
      | some x => cs[i].contains x
      | none => false
    .winners cs[ws.foldl (fun a b => if first a < first b then b else a) w]
  | [] => .winners []

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.SchulzeStv
