import Suffragium.Basic
/-! Quota Borda system. Mirrors `src/systems/quotaBorda.ts`: Droop quota. For r = 1, 2, …, voters
whose top r choices are the same set form a coalition; each full quota of them is owed one seat (up
to the size of the set) from that set, filled by Borda score. Seats still empty go to the highest
Borda scores.

This rule takes the ballot list, not a `Profile`, and has no `anonymous` theorem: the library visits
the coalitions of a round in the order their first ballot was cast, and that order decides the order
winners are listed in (and who gets in when seats run out mid-round).

Deliberate difference: the library orders the members of a coalition by option *name* before the
(stable) Borda sort; here they are ordered by ballot-paper position. The two agree when the options
are listed alphabetically, as they are in every test electorate. -/
namespace Suffragium.QuotaBorda

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n :=
  let k := min seats n
  let quota := ballots.length / (seats + 1) + 1
  let borda := memo1 fun c => (bordaScores (.of ballots) (opts n) c : Rat)
  let voted := ballots.filter fun b => !b.isEmpty
  let winners := (List.range' 1 k).foldl (fun ws r =>
    if k ≤ ws.length then ws else
    let keys := voted.map fun b => (b.take r).mergeSort fun x y => decide (x ≤ y)
    keys.eraseDups.foldl (fun ws group =>
      let owed := min group.length (keys.count group / quota) - (group.filter ws.contains).length
      (ws ++ topK (group.filter fun x => !ws.contains x) borda owed).take k) ws) []
  .winners (winners ++ topK ((opts n).filter fun o => !winners.contains o) borda (k - winners.length))

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.QuotaBorda
