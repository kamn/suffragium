import Suffragium.CondorcetLemmas
/-! Minimax (Simpson–Kramer), winning votes. Mirrors `src/systems/minimax.ts`: an option's score is
its worst defeat, the most ballots any opponent that beats it head to head has over it (0 if nothing
beats it); the smallest score wins, level scores tie. -/
namespace Suffragium.Minimax

/-- The most ballots any option that beats `x` has against `x`. -/
def worst (d : Fin n → Fin n → Nat) (x : Fin n) : Nat :=
  (((opts n).filter fun y => beats d y x).map fun y => d y x).foldl max 0

def count (P : Profile (Ranked n)) : Outcome n :=
  let w := memo1 (worst (pairwise P))
  lowest (opts n) fun x => w x

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

theorem le_foldl_max (xs : List Nat) (x : Nat) : x ≤ xs.foldl max x ∧ ∀ y ∈ xs, y ≤ xs.foldl max x := by
  induction xs generalizing x with
  | nil => simp
  | cons a as ih =>
    have := ih (max x a)
    simp only [List.foldl_cons, List.mem_cons]
    grind

/-- An option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := by
  intro n bs c h
  have hd := dominates_of h
  have hc : worst (pairwise (.of bs)) c = 0 := by
    have : ((opts n).filter fun y => beats (pairwise (.of bs)) y c) = [] := by
      apply List.filter_eq_nil_iff.2
      intro y _
      by_cases hy : y = c
      · simp [hy, beats]
      · have := hd y hy; simp [beats]; omega
    simp [worst, this]
  have ha : ∀ a, a ≠ c → 0 < worst (pairwise (.of bs)) a := by
    intro a hac
    have h1 := hd a hac
    have h2 := (le_foldl_max (((opts n).filter fun y => beats (pairwise (.of bs)) y a).map fun y => pairwise (.of bs) y a) 0).2
      (pairwise (.of bs) c a) (List.mem_map.2 ⟨c, List.mem_filter.2 ⟨mem_opts c, by simp [beats]; omega⟩, rfl⟩)
    simp only [worst]; omega
  simp only [run, count, lowest, memo1_apply]
  apply best_unique nodup_opts (mem_opts c)
  intro a _ hac
  have := ha a hac
  rw [hc]
  have : (0 : Rat) < (worst (pairwise (Profile.of bs)) a : Rat) := by exact_mod_cast this
  grind

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Minimax
