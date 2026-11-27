import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Ranked pairs (Tideman). Mirrors `src/systems/rankedPairs.ts`: pairwise victories are locked in
from the largest margin down (equal margins in option order), skipping any that would close a cycle;
the options nobody is locked in over win. The library walks the locked graph to test for a cycle;
here the same test is a transitive closure of the locked victories. -/
namespace Suffragium.RankedPairs

/-- Every pairwise victory `(winner, loser)`, largest margin first; equal margins keep option order. -/
def victories (d : Fin n → Fin n → Nat) : List (Fin n × Fin n) :=
  ((opts n).flatMap fun a => ((opts n).filter fun b => beats d a b).map fun b => (a, b)).mergeSort
    fun x y => decide (d y.1 y.2 - d y.2 y.1 ≤ d x.1 x.2 - d x.2 x.1)

/-- The victories that get locked in (latest first). -/
def locked (d : Fin n → Fin n → Nat) : List (Fin n × Fin n) :=
  (victories d).foldl (fun l v => if closure (opts n) (fun x y => l.contains (x, y)) v.2 v.1 then l else v :: l) []

def count (P : Profile (Ranked n)) : Outcome n :=
  let l := locked (pairwise P)
  toResult ((opts n).filter fun o => !l.any fun v => v.2 == o)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Locking in more victories never unlocks one, and never locks a victory over an option that no
victory is over. -/
theorem locked_fold {c : Fin n} (vs : List (Fin n × Fin n)) (l : List (Fin n × Fin n))
    (hvs : ∀ v ∈ vs, v.2 ≠ c) (hl : ∀ v ∈ l, v.2 ≠ c) :
    let r := vs.foldl (fun l v => if closure (opts n) (fun x y => l.contains (x, y)) v.2 v.1 then l else v :: l) l
    (∀ v ∈ r, v.2 ≠ c) ∧ (∀ v ∈ l, v ∈ r) ∧ ∀ a, (c, a) ∈ vs → a ≠ c → (c, a) ∈ r := by
  induction vs generalizing l with
  | nil => exact ⟨hl, fun _ h => h, by simp⟩
  | cons v vs ih =>
    simp only [List.foldl_cons]
    have hv := hvs v (by simp)
    have hvs' : ∀ v ∈ vs, v.2 ≠ c := fun w hw => hvs w (by simp [hw])
    split
    · rename_i hcl
      have ⟨h1, h2, h3⟩ := ih l hvs' hl
      refine ⟨h1, h2, fun a ha hac => ?_⟩
      rcases List.mem_cons.1 ha with rfl | ha
      · exact absurd (closure_into (opts n) (rel := fun x y => l.contains (x, y)) (c := c) (a := a)
          (fun x hx => absurd rfl (hl (x, c) (by simpa using hx))) hcl) hac
      · exact h3 a ha hac
    · have ⟨h1, h2, h3⟩ := ih (v :: l) hvs' (fun w hw => by
        rcases List.mem_cons.1 hw with rfl | hw
        · exact hv
        · exact hl w hw)
      refine ⟨h1, fun w hw => h2 w (by simp [hw]), fun a ha hac => ?_⟩
      rcases List.mem_cons.1 ha with rfl | ha
      · exact h2 _ (by simp)
      · exact h3 a ha hac

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun {n} bs c h => by
  have hd := dominates_of h
  have hmem : ∀ v, v ∈ victories (pairwise (.of bs)) ↔ beats (pairwise (.of bs)) v.1 v.2 = true := fun v => by
    simp [victories, (List.mergeSort_perm _ _).mem_iff, opts, Prod.ext_iff]
  have ⟨h1, _, h3⟩ := locked_fold (c := c) (victories (pairwise (.of bs))) []
    (fun v hv e => by
      have hb := (hmem v).1 hv
      rw [e] at hb
      by_cases hvc : v.1 = c
      · simp [beats, hvc] at hb
      · have := hd _ hvc; simp [beats] at hb; omega)
    (by simp)
  have hf : ((opts n).filter fun o => !(locked (pairwise (.of bs))).any fun v => v.2 == o) = [c] := by
    apply filter_unique nodup_opts (mem_opts c)
    intro a _
    constructor
    · intro ha
      by_cases hac : a = c
      · exact hac
      · have := h3 a ((hmem (c, a)).2 (by simpa [beats] using hd a hac)) hac
        simp at ha
        exact absurd rfl (ha c a this)
    · rintro rfl
      simp
      exact fun x y hxy => h1 (x, y) hxy
  simp [run, count, hf, toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.RankedPairs
