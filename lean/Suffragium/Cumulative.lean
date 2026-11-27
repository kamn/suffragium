import Suffragium.Score
/-! Cumulative voting. Mirrors `src/systems/cumulative.ts`: each ballot spreads points over the
options; the `seats` highest totals win, ties at the cut going to option order. The points budget
is enforced when a ballot is cast, not in the count. -/
namespace Suffragium.Cumulative

def elected (seats : Nat) (P : Profile Scores) : List (Fin n) :=
  let t := memo1 (Score.total P)
  topK (opts n) (fun c => (t c : Rat)) seats

def count (seats : Nat) (P : Profile Scores) : Outcome n := .winners (elected seats P)

def run (seats : Nat) (ballots : List Scores) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List Scores} (h : a.Perm b) : run (n := n) seats a = run seats b := by simp [run, Profile.of_perm h]

/-- Every seat is filled, unless there are fewer options than seats. -/
theorem elected_length (seats : Nat) (P : Profile Scores) : (elected (n := n) seats P).length = min seats n := by
  simp [elected, topK_length, opts]
/-- Nobody is elected twice. -/
theorem elected_nodup (seats : Nat) (P : Profile Scores) : (elected (n := n) seats P).Nodup :=
  topK_nodup (List.nodup_finRange n) _ _

def check (i : Input) : String := (run (n := i.n) i.seats i.scores).text

end Suffragium.Cumulative
