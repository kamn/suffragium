import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Kemeny–Young. Mirrors `src/systems/kemeny.ts`: score every ranking of the options by the number
of voter pairwise preferences it agrees with; the options that head a best-scoring ranking win
(several is a tie, listed in option order). Brute force over all `n!` rankings, as in the library. -/
namespace Suffragium.Kemeny

/-- Every ordering of `xs` (`fuel` ≥ its length), in the order the library generates them. -/
def permutations : Nat → List (Fin n) → List (List (Fin n))
  | 0, _ => [[]]
  | fuel + 1, xs => if xs.isEmpty then [[]] else xs.flatMap fun x => (permutations fuel (xs.erase x)).map (x :: ·)

/-- Ballot preferences `a over b` that the ranking agrees with, over all pairs it orders. -/
def agreement (d : Fin n → Fin n → Nat) : List (Fin n) → Nat
  | [] => 0
  | a :: rest => (rest.map (d a)).sum + agreement d rest

def count (P : Profile (Ranked n)) : Outcome n :=
  let d := pairwise P
  let scored := (permutations n (opts n)).map fun p => (p.head?, agreement d p)
  let top := (scored.map (·.2)).foldl max 0
  toResult ((opts n).filter fun x => scored.any fun (h, s) => h == some x && s == top)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- `permutations` lists exactly the orderings of `xs`. -/
theorem mem_permutations (fuel : Nat) (xs l : List (Fin n)) (h : xs.length ≤ fuel) :
    l ∈ permutations fuel xs ↔ l.Perm xs := by
  induction fuel generalizing xs l with
  | zero =>
    have : xs = [] := List.length_eq_zero_iff.1 (by omega)
    simp [permutations, this]
  | succ fuel ih =>
    simp only [permutations]
    split
    · rename_i he
      have : xs = [] := by simpa using he
      simp [this]
    · simp only [List.mem_flatMap, List.mem_map]
      constructor
      · rintro ⟨x, hx, l', hl', rfl⟩
        have := (ih (xs.erase x) l' (by rw [List.length_erase_of_mem hx]; omega)).1 hl'
        exact (this.cons x).trans (List.perm_cons_erase hx).symm
      · intro hp
        cases l with
        | nil => rename_i he; simp [hp.symm.eq_nil] at he
        | cons x l' =>
          have hx : x ∈ xs := hp.subset (by simp)
          refine ⟨x, hx, l', (ih (xs.erase x) l' (by rw [List.length_erase_of_mem hx]; omega)).2 ?_, rfl⟩
          exact (List.cons_perm_iff_perm_erase.1 hp).2

/-- Moving an option that beats every other to the front never lowers a ranking's score. -/
theorem agreement_front {d : Fin n → Fin n → Nat} {c : Fin n} (hd : Dominates d c) (l : List (Fin n)) (hc : c ∈ l) :
    agreement d l ≤ agreement d (c :: l.erase c) ∧ (l.head? ≠ some c → agreement d l < agreement d (c :: l.erase c)) := by
  induction l with
  | nil => simp at hc
  | cons x r ih =>
    by_cases hx : x = c
    · subst hx; simp
    · have hcr : c ∈ r := by
        rcases List.mem_cons.1 hc with rfl | h
        · exact absurd rfl hx
        · exact h
      have h1 := (ih hcr).1
      have h2 : (r.map (d x)).sum = d x c + ((r.erase c).map (d x)).sum := by
        simpa using ((List.perm_cons_erase hcr).map (d x)).sum_nat
      have h3 := hd x hx
      have : agreement d (x :: r) < agreement d (c :: (x :: r).erase c) := by
        simp [agreement, hx] at h1 ⊢
        omega
      exact ⟨Nat.le_of_lt this, fun _ => this⟩

theorem foldl_max (l : List Nat) (a : Nat) :
    (∀ x ∈ l, x ≤ l.foldl max a) ∧ a ≤ l.foldl max a ∧ (l.foldl max a = a ∨ l.foldl max a ∈ l) := by
  induction l generalizing a with
  | nil => simp
  | cons x xs ih =>
    have ⟨h1, h2, h3⟩ := ih (max a x)
    simp only [List.foldl_cons, List.mem_cons]
    refine ⟨fun y hy => ?_, by omega, ?_⟩
    · rcases hy with rfl | hy
      · omega
      · exact h1 y hy
    · rcases h3 with h3 | h3
      · rw [h3]; omega
      · exact .inr (.inr h3)

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun {n} bs c h => by
  have hd := dominates_of h
  have hmem := fun l => mem_permutations n (opts n) l (by simp [opts])
  -- every ranking not headed by `c` is strictly beaten by one in the list
  have hK : ∀ p ∈ permutations n (opts n), p.head? ≠ some c →
      ∃ q ∈ permutations n (opts n), agreement (pairwise (.of bs)) p < agreement (pairwise (.of bs)) q := fun p hp hh => by
    have hcp : c ∈ p := ((hmem p).1 hp).symm.subset (mem_opts c)
    exact ⟨c :: p.erase c, (hmem _).2 ((List.perm_cons_erase hcp).symm.trans ((hmem p).1 hp)), (agreement_front hd p hcp).2 hh⟩
  have ⟨hmax, _, hatt⟩ := foldl_max ((permutations n (opts n)).map (agreement (pairwise (.of bs)))) 0
  have hbest : ∀ p ∈ permutations n (opts n),
      agreement (pairwise (.of bs)) p = ((permutations n (opts n)).map (agreement (pairwise (.of bs)))).foldl max 0 →
      p.head? = some c := fun p hp he => by
    by_cases hh : p.head? = some c
    · exact hh
    · obtain ⟨q, hq, hlt⟩ := hK p hp hh
      have := hmax _ (List.mem_map.2 ⟨q, hq, rfl⟩)
      omega
  have hex : ∃ p ∈ permutations n (opts n),
      agreement (pairwise (.of bs)) p = ((permutations n (opts n)).map (agreement (pairwise (.of bs)))).foldl max 0 := by
    rcases hatt with h0 | hin
    · have hp : c :: (opts n).erase c ∈ permutations n (opts n) := (hmem _).2 (List.perm_cons_erase (mem_opts c)).symm
      refine ⟨_, hp, ?_⟩
      have := hmax _ (List.mem_map.2 ⟨_, hp, rfl⟩)
      omega
    · obtain ⟨p, hp, he⟩ := List.mem_map.1 hin
      exact ⟨p, hp, he⟩
  have hf : ((opts n).filter fun x => ((permutations n (opts n)).map fun p => (p.head?, agreement (pairwise (.of bs)) p)).any
      fun (hd, s) => hd == some x && s == (((permutations n (opts n)).map fun p => (p.head?, agreement (pairwise (.of bs)) p)).map (·.2)).foldl max 0) = [c] := by
    have hmap : (((permutations n (opts n)).map fun p => (p.head?, agreement (pairwise (.of bs)) p)).map (·.2)) =
        (permutations n (opts n)).map (agreement (pairwise (.of bs))) := by simp [Function.comp_def]
    rw [hmap]
    apply filter_unique nodup_opts (mem_opts c)
    intro a _
    simp only [List.any_map, List.any_eq_true, Function.comp_apply, Bool.and_eq_true, beq_iff_eq]
    constructor
    · rintro ⟨p, hp, hh, he⟩
      have := hbest p hp he
      rw [hh] at this
      exact Option.some.inj this
    · rintro rfl
      obtain ⟨p, hp, he⟩ := hex
      exact ⟨p, hp, hbest p hp he, he⟩
  simp only [run, count]
  rw [hf]
  rfl

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Kemeny
