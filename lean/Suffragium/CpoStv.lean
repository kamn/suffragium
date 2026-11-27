import Suffragium.Basic
/-! CPO-STV. Mirrors `src/systems/cpoStv.ts`: every committee of the right size is compared with
every other. To compare A and B, everyone in neither is dropped, votes go to the next preference
among A ∪ B, and surpluses over the Droop quota of candidates in both are transferred; a committee
scores the votes its members hold. The Schulze winner over the score margins is elected (the first,
in the library's committee order, if several are level). A ballot's weight depends only on what the
ballot says, so weights are a function of the ballot. Margins are exact here; the library rounds
them to a 1e-9 grid to remove float noise. -/
namespace Suffragium.CpoStv

def rmax (x y : Rat) : Rat := if x < y then y else x
def rmin (x y : Rat) : Rat := if y < x then y else x

/-- A function of two indices stored as a table, so each entry is worked out once. (`memo2` hands
back a function, and compiled Lean rebuilds its table on every lookup.) -/
def tabulate (m : Nat) (f : Fin m → Fin m → Rat) : Array (Array Rat) := Array.ofFn fun i => Array.ofFn fun j => f i j
def look (t : Array (Array Rat)) (i j : Fin m) : Rat := (t.getD i.val #[]).getD j.val 0

/-- Schulze widest-path winners among `0 … m-1`, as `schulzeWinners` in `helpers.ts`.
`strength a b` is the link a→b (0 = no link). -/
def schulze (m : Nat) (strength : Fin m → Fin m → Rat) : List (Fin m) :=
  let p := (opts m).foldl
    (fun p i => tabulate m fun j k =>
      if i != j && j != k && i != k then rmax (look p j k) (rmin (look p j i) (look p i k)) else look p j k)
    (tabulate m fun a b => if a == b then 0 else strength a b)
  (opts m).filter fun a => (opts m).all fun b => look p b a ≤ look p a b

/-- Score of committee `a` minus score of committee `b` when the two are compared.
`capped` are the shared candidates whose surplus has been moved on; they hold exactly a quota. -/
def margin (P : Profile (Ranked n)) (quota : Rat) (a b : List (Fin n)) : Rat :=
  loop ((a.filter b.contains).length + 1) [] fun _ => 1
where
  loop : Nat → List (Fin n) → (Ranked n → Rat) → Rat
    | fuel, capped, weight =>
      let alive := (a ++ b).filter fun x => !capped.contains x
      let tallies := Array.ofFn fun c : Fin n => P.sum fun v => if top alive v == some c then weight v else 0
      let tally := fun (c : Fin n) => tallies.getD c.val 0
      let score := fun (c : List (Fin n)) => (c.map fun x => if capped.contains x then quota else tally x).sum
      match fuel, (a.filter b.contains).find? fun x => !capped.contains x && quota < tally x with
      | fuel + 1, some over =>
        let keep := (tally over - quota) / tally over
        loop fuel (over :: capped) fun v => if top alive v == some over then weight v * keep else weight v
      | _, _ => score a - score b

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  let cs := (combinations (opts n) (min seats n)).toArray
  let quota : Rat := ((P.size / (seats + 1) + 1 : Nat) : Rat)
  let upper := tabulate cs.size fun i j => if i < j then margin P quota cs[i] cs[j] else 0
  let m := fun (i j : Fin cs.size) => if i < j then look upper i j else -look upper j i
  match schulze cs.size fun x y => rmax 0 (m x y) with
  | w :: _ => .winners cs[w]
  | [] => .winners []

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.CpoStv
