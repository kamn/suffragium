import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Dodgson's method. Mirrors `src/systems/dodgson.ts`: an option's score is the fewest swaps of
neighbouring choices, over all ballots, that make it beat every other option; the lowest score wins,
level scores tie. Only lifting the option helps, so each ballot chooses how many places to lift it,
and the search is the library's table over "wins still needed against each rival".

Deliberate differences, neither changing the result:
* The library walks the ballots one by one. Here the count asks the profile how many ballots have
  each possible list of options above `c`, and feeds the table that many copies; the minimum does
  not depend on the order.
* The table is an array indexed by the needs written as one mixed-radix number, not a string map.

An option that can never beat some rival (no ballot separates them) has no score. If no option has a
score there is no winner, as in the library (where every score is `Infinity`). -/
namespace Suffragium.Dodgson

/-- The options a ballot ranks above `c`: all it ranks, if it does not rank `c`. -/
def above (c : Fin n) (b : Ranked n) : List (Fin n) := b.takeWhile (· != c)

/-- Every list of distinct members of `xs`, of every length (`fuel` ≥ the length of `xs`). -/
def arrangements : Nat → List (Fin n) → List (List (Fin n))
  | 0, _ => [[]]
  | fuel + 1, xs => [] :: xs.flatMap fun x => (arrangements fuel (xs.erase x)).map (x :: ·)

/-- Record `cost` for state `k` if it is cheaper than what is there. -/
def improve (table : Array (Option Nat)) (k cost : Nat) : Array (Option Nat) :=
  match table.getD k none with
  | some c => if cost < c then table.setIfInBounds k (some cost) else table
  | none => table.setIfInBounds k (some cost)

/-- From state `k` at `cost`, lift past the rivals in `lifts` one after another (nearest first),
recording each stopping point. A rival is given as its `(stride, radix)` in the state number. -/
def lift (table : Array (Option Nat)) (k cost : Nat) : List (Nat × Nat) → Array (Option Nat)
  | [] => table
  | (stride, radix) :: rest =>
    let k' := if 0 < (k / stride) % radix then k - stride else k
    lift (improve table k' (cost + 1)) k' (cost + 1) rest

/-- One more ballot with these rivals above `c`. -/
def step (lifts : List (Nat × Nat)) (states : Array (Option Nat)) : Array (Option Nat) :=
  (List.range states.size).foldl (fun next k => match states.getD k none with
    | some cost => lift next k cost lifts
    | none => next) states

/-- Fewest swaps that make `c` beat every rival, if any number does. -/
def score (P : Profile (Ranked n)) (d : Fin n → Fin n → Nat) (c : Fin n) : Option Nat :=
  let rivals := (opts n).filter (· != c)
  let need := fun y => if d y c < d c y then 0 else (d y c - d c y) / 2 + 1
  let (dims, size) := rivals.foldl (fun (acc, s) y => ((y, s, need y + 1) :: acc, s * (need y + 1))) ([], 1)
  let dim := fun y => match dims.find? (·.1 == y) with
    | some (_, s, r) => (s, r)
    | none => (0, 1)
  -- every need at its start value is the largest state number
  let start := (Array.replicate size (none : Option Nat)).setIfInBounds (size - 1) (some 0)
  let final := (arrangements rivals.length rivals).foldl (fun states arr =>
    if arr.isEmpty then states else Nat.repeat (step (arr.reverse.map dim)) (P.count fun b => above c b == arr) states) start
  final.getD 0 none

def count (P : Profile (Ranked n)) : Outcome n :=
  let s := memo1 (score P (pairwise P))
  lowest ((opts n).filter fun c => (s c).isSome) fun c => ((s c).getD 0 : Nat)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-! ### Condorcet criterion
An option that already beats every rival needs no swaps: its table has the single state "nothing
needed" at cost 0, and stays that way. Any other option needs a win against it, so its table starts
elsewhere than state 0 and every entry written later costs at least one swap. -/

theorem improve_one (k cost : Nat) : improve #[some 0] k cost = #[some 0] := by
  cases k <;> simp [improve]
theorem lift_one (k cost : Nat) (lifts : List (Nat × Nat)) : lift #[some 0] k cost lifts = #[some 0] := by
  induction lifts generalizing k cost with
  | nil => rfl
  | cons l ls ih => obtain ⟨s, r⟩ := l; simp [lift, improve_one, ih]
theorem step_one (lifts : List (Nat × Nat)) : step lifts #[some 0] = #[some 0] := by
  simp [step, List.range_succ, lift_one]
theorem repeat_one (lifts : List (Nat × Nat)) (m : Nat) : Nat.repeat (step lifts) m #[some 0] = #[some 0] := by
  induction m with
  | zero => rfl
  | succ m ih => simp [Nat.repeat, ih, step_one]

/-- State 0 has not been reached for free. -/
def Paid (t : Array (Option Nat)) : Prop := t.getD 0 none ≠ some 0

theorem improve_paid {t : Array (Option Nat)} (h : Paid t) (k cost : Nat) : Paid (improve t k (cost + 1)) := by
  have hset : Paid (t.setIfInBounds k (some (cost + 1))) := by
    unfold Paid at *
    simp only [Array.getD_eq_getD_getElem?, Array.getElem?_setIfInBounds] at *
    split
    · split <;> simp
    · exact h
  unfold improve
  split
  · split
    · exact hset
    · exact h
  · exact hset
theorem lift_paid {t : Array (Option Nat)} (h : Paid t) (k cost : Nat) (lifts : List (Nat × Nat)) : Paid (lift t k cost lifts) := by
  induction lifts generalizing t k cost with
  | nil => exact h
  | cons l ls ih => obtain ⟨s, r⟩ := l; exact ih (improve_paid h _ _) _ _
theorem step_paid (lifts : List (Nat × Nat)) {t : Array (Option Nat)} (h : Paid t) : Paid (step lifts t) := by
  unfold step
  have : ∀ (ks : List Nat) (next : Array (Option Nat)), Paid next → Paid (ks.foldl (fun next k => match t.getD k none with
      | some cost => lift next k cost lifts
      | none => next) next) := by
    intro ks
    induction ks with
    | nil => exact fun _ h => h
    | cons k ks ih =>
      intro next hn
      apply ih
      dsimp only
      split
      · exact lift_paid hn _ _ _
      · exact hn
  exact this _ _ h
theorem repeat_paid (lifts : List (Nat × Nat)) (m : Nat) {t : Array (Option Nat)} (h : Paid t) : Paid (Nat.repeat (step lifts) m t) := by
  induction m with
  | zero => exact h
  | succ m ih => exact step_paid _ ih

theorem size_fold (need : Fin n → Nat) (rivals : List (Fin n)) (acc : List (Fin n × Nat × Nat)) (s : Nat) :
    (rivals.foldl (fun x y => ((y, x.2, need y + 1) :: x.1, x.2 * (need y + 1))) (acc, s)).2 =
      rivals.foldl (fun s y => s * (need y + 1)) s := by
  induction rivals generalizing acc s with
  | nil => rfl
  | cons y ys ih => simp [ih]
theorem size_one (need : Fin n → Nat) (rivals : List (Fin n)) (h : ∀ y ∈ rivals, need y = 0) (s : Nat) :
    rivals.foldl (fun s y => s * (need y + 1)) s = s := by
  induction rivals generalizing s with
  | nil => rfl
  | cons y ys ih => simp [h y (by simp), ih (fun z hz => h z (by simp [hz]))]
theorem size_ge (need : Fin n → Nat) (rivals : List (Fin n)) (s : Nat) :
    s ≤ rivals.foldl (fun s y => s * (need y + 1)) s := by
  induction rivals generalizing s with
  | nil => exact Nat.le_refl _
  | cons y ys ih => exact Nat.le_trans (Nat.le_mul_of_pos_right s (by omega)) (ih _)
theorem size_two (need : Fin n → Nat) (rivals : List (Fin n)) {c : Fin n} (hc : c ∈ rivals) (h : 0 < need c) (s : Nat) (hs : 0 < s) :
    2 ≤ rivals.foldl (fun s y => s * (need y + 1)) s := by
  induction rivals generalizing s with
  | nil => simp at hc
  | cons y ys ih =>
    simp only [List.foldl_cons]
    rcases List.mem_cons.1 hc with rfl | hc
    · refine Nat.le_trans ?_ (size_ge need ys _)
      have : s * 2 ≤ s * (need c + 1) := Nat.mul_le_mul_left s (by omega)
      omega
    · exact ih hc _ (Nat.mul_pos hs (by omega))

theorem score_winner {P : Profile (Ranked n)} {d : Fin n → Fin n → Nat} {c : Fin n} (h : Dominates d c) :
    score P d c = some 0 := by
  simp only [score]
  rw [size_fold (fun y => if d y c < d c y then 0 else (d y c - d c y) / 2 + 1),
    size_one (fun y => if d y c < d c y then 0 else (d y c - d c y) / 2 + 1) _ (fun y hy => by
      have := h y (by simpa using (List.mem_filter.1 hy).2)
      simp [this])]
  have : ∀ (arrs : List (List (Fin n))) (f : List (Fin n) → List (Nat × Nat)),
      arrs.foldl (fun states arr => if arr.isEmpty then states else
        Nat.repeat (step (f arr)) (P.count fun b => above c b == arr) states) #[some 0] = #[some 0] := by
    intro arrs f
    induction arrs with
    | nil => rfl
    | cons a as ih => simp only [List.foldl_cons]; split <;> simp only [repeat_one, ih]
  have h0 : (Array.replicate 1 (none : Option Nat)).setIfInBounds (1 - 1) (some 0) = #[some 0] := by decide
  rw [h0]
  rw [this]; rfl

theorem score_other {P : Profile (Ranked n)} {d : Fin n → Fin n → Nat} {c a : Fin n} (h : Dominates d c) (hac : a ≠ c) :
    score P d a ≠ some 0 := by
  simp only [score]
  rw [size_fold (fun y => if d y a < d a y then 0 else (d y a - d a y) / 2 + 1)]
  have hs := size_two (fun y => if d y a < d a y then 0 else (d y a - d a y) / 2 + 1)
    ((opts n).filter (· != a)) (c := c) (by simp [mem_opts, Ne.symm hac]) (by
      have := h a hac
      simp [Nat.lt_asymm this]) 1 (by omega)
  generalize List.foldl (fun s y => s * ((if d y a < d a y then 0 else (d y a - d a y) / 2 + 1) + 1)) 1 _ = size at hs ⊢
  have : ∀ (arrs : List (List (Fin n))) (f : List (Fin n) → List (Nat × Nat)) (t : Array (Option Nat)), Paid t →
      Paid (arrs.foldl (fun states arr => if arr.isEmpty then states else
        Nat.repeat (step (f arr)) (P.count fun b => above a b == arr) states) t) := by
    intro arrs f
    induction arrs with
    | nil => exact fun _ h => h
    | cons x xs ih =>
      intro t ht
      simp only [List.foldl_cons]
      apply ih
      split
      · exact ht
      · exact repeat_paid _ _ ht
  refine this _ _ _ ?_
  unfold Paid
  have : ¬ size - 1 = 0 := by omega
  have h0 : 0 < size := by omega
  simp [Array.getD_eq_getD_getElem?, this, h0]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun {n} bs c h => by
  have hd := dominates_of h
  simp only [run, count, lowest]
  apply best_unique ((List.filter_sublist).nodup nodup_opts)
  · simp [mem_opts, score_winner hd]
  · intro a ha hac
    have h1 := score_other (P := .of bs) hd hac
    have h2 := (List.mem_filter.1 ha).2
    simp only [memo1_apply] at h2 ⊢
    rw [score_winner hd]
    obtain ⟨k, hk⟩ := Option.isSome_iff_exists.1 h2
    rw [hk] at h1 ⊢
    have : 0 < k := Nat.pos_of_ne_zero fun e => h1 (by rw [e])
    have := Rat.natCast_pos.2 this
    simp
    grind

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Dodgson
