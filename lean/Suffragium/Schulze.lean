import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Schulze (beatpath). Mirrors `src/systems/schulze.ts` and `schulzeWinners` in `helpers.ts`: the
strength of a path of pairwise wins is its weakest link; an option wins if no other option has a
stronger path to it than it has back. -/
namespace Suffragium.Schulze

/-- A table of numbers for every pair of options, and reading it back. The path strengths are kept
as a table, not a function, so each pass is computed once. -/
def tab (f : Fin n → Fin n → Nat) : Array (Array Nat) := Array.ofFn fun i : Fin n => Array.ofFn fun j : Fin n => f i j
def get (t : Array (Array Nat)) (i j : Fin n) : Nat := (t.getD i.val #[]).getD j.val 0

/-- Widest-path strengths over `items`, where `strength a b` is the direct link (0 = none).
The library updates one table in place; within the pass for intermediate `i` it only reads row and
column `i`, which that pass never changes, so a fresh table per pass gives the same numbers. -/
def paths (items : List (Fin n)) (strength : Fin n → Fin n → Nat) : Array (Array Nat) :=
  items.foldl (fun p i => tab fun j k => if i != j && j != k && i != k then max (get p j k) (min (get p j i) (get p i k)) else get p j k)
    (tab fun a b => if a == b then 0 else strength a b)

/-- `schulzeWinners` from `helpers.ts`. -/
def schulzeWinners (items : List (Fin n)) (strength : Fin n → Fin n → Nat) : List (Fin n) :=
  let p := paths items strength
  items.filter fun a => items.all fun b => get p b a ≤ get p a b

def count (P : Profile (Ranked n)) : Outcome n :=
  let d := pairwise P
  toResult (schulzeWinners (opts n) fun a b => if beats d a b then d a b else 0)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

theorem get_tab (f : Fin n → Fin n → Nat) (i j : Fin n) : get (tab f) i j = f i j := by simp [get, tab]

/-- A pass never weakens a path. -/
theorem paths_ge (items : List (Fin n)) (strength : Fin n → Fin n → Nat) (j k : Fin n) :
    (if j == k then 0 else strength j k) ≤ get (paths items strength) j k := by
  have : ∀ (p : Array (Array Nat)) (m : Nat), m ≤ get p j k → m ≤ get (items.foldl (fun p i => tab fun j k =>
      if i != j && j != k && i != k then max (get p j k) (min (get p j i) (get p i k)) else get p j k) p) j k := by
    induction items with
    | nil => intro p m h; exact h
    | cons i items ih =>
      intro p m h
      apply ih
      rw [get_tab]
      split <;> omega
  exact this _ _ (by rw [get_tab]; exact Nat.le_refl _)

/-- If nothing has a direct link into `c`, nothing has a path into `c`. -/
theorem paths_into (items : List (Fin n)) {strength : Fin n → Fin n → Nat} {c : Fin n} (h : ∀ a, a ≠ c → strength a c = 0)
    (a : Fin n) : get (paths items strength) a c = 0 := by
  have : ∀ (p : Array (Array Nat)), (∀ a, get p a c = 0) → ∀ a, get (items.foldl (fun p i => tab fun j k =>
      if i != j && j != k && i != k then max (get p j k) (min (get p j i) (get p i k)) else get p j k) p) a c = 0 := by
    induction items with
    | nil => intro p h; exact h
    | cons i items ih =>
      intro p h
      apply ih
      intro a
      rw [get_tab]
      have h1 := h a
      have h2 := h i
      split <;> omega
  refine this _ (fun a => ?_) a
  rw [get_tab]
  by_cases hac : a = c
  · simp [hac]
  · simp [hac, h a hac]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun bs c h => by
  have hd := dominates_of h
  have hin : ∀ a, a ≠ c → (if beats (pairwise (.of bs)) a c then pairwise (.of bs) a c else 0) = 0 := fun a hac => by
    have := hd a hac
    simp [beats]; omega
  have hf : schulzeWinners (opts _) (fun a b => if beats (pairwise (.of bs)) a b then pairwise (.of bs) a b else 0) = [c] := by
    apply filter_unique nodup_opts (mem_opts c)
    intro a _
    constructor
    · intro ha
      by_cases hac : a = c
      · exact hac
      · have h1 := List.all_eq_true.1 ha c (mem_opts c)
        have h2 := paths_ge (opts _) (fun a b => if beats (pairwise (.of bs)) a b then pairwise (.of bs) a b else 0) c a
        have h3 := hd a hac
        simp [paths_into (opts _) (strength := fun a b => if beats (pairwise (.of bs)) a b then pairwise (.of bs) a b else 0) hin a] at h1
        have hb : beats (pairwise (.of bs)) c a = true := by simp [beats, h3]
        simp only [beq_iff_eq, Ne.symm hac, ite_false, hb, ite_true] at h2
        omega
    · rintro rfl
      exact List.all_eq_true.2 fun b _ => by simp [paths_into (opts _) (strength := fun a b => if beats (pairwise (.of bs)) a b then pairwise (.of bs) a b else 0) hin b]
  simp [run, count, hf, toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Schulze
