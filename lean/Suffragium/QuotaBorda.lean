import Suffragium.Basic
/-! Quota Borda system. Mirrors `src/systems/quotaBorda.ts`: Droop quota. For r = 1, 2, …, voters
whose top r choices are the same set form a coalition; each full quota of them is owed one seat (up
to the size of the set) from that set, filled by Borda score. Seats still empty go to the highest
Borda scores. The coalitions of one round are served largest first, then in lexicographic order of
their members' option numbers.

The library collects the coalitions from the ballots. A `Profile` cannot list ballots, so here every
set of 1 to r options is asked how many ballots have exactly it as their top r choices, and the sets
nobody has are dropped. That is the same list provided no ballot names an option twice, which the
library refuses at casting time. -/
namespace Suffragium.QuotaBorda

/-- `a` comes before `b` in dictionary order of option numbers (a list comes after its own beginnings). -/
def lexLt : List (Fin n) → List (Fin n) → Bool
  | _, [] => false
  | [], _ :: _ => true
  | x :: xs, y :: ys => x < y || (x == y && lexLt xs ys)

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  let k := min seats n
  let quota := P.size / (seats + 1) + 1
  let borda := memo1 fun c => (bordaScores P (opts n) c : Rat)
  let winners := (List.range' 1 k).foldl (fun ws r =>
    if k ≤ ws.length then ws else
    let sets := (List.range' 1 r).flatMap fun s => combinations (opts n) s
    let sized := (sets.map fun g => (g, P.count fun b => ((b.take r).mergeSort fun x y => decide (x ≤ y)) == g)).filter fun x => 0 < x.2
    let inOrder := sized.mergeSort fun x y => y.2 < x.2 || (x.2 == y.2 && !lexLt y.1 x.1)
    inOrder.foldl (fun ws (group, size) =>
      let owed := min group.length (size / quota) - (group.filter ws.contains).length
      (ws ++ topK (group.filter fun x => !ws.contains x) borda owed).take k) ws) []
  .winners (winners ++ topK ((opts n).filter fun o => !winners.contains o) borda (k - winners.length))

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.QuotaBorda
