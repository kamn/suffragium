import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Copeland's method. Mirrors `src/systems/copeland.ts`: 1 point per pairwise win, 1/2 per pairwise
tie; most points wins, level top scores tie. -/
namespace Suffragium.Copeland

def score (d : Fin n → Fin n → Nat) (x : Fin n) : Rat :=
  ((opts n).map fun y => if x == y then (0 : Rat) else if beats d x y then 1 else if beats d y x then 0 else 1 / 2).sum

def count (P : Profile (Ranked n)) : Outcome n := best (opts n) (memo1 (score (pairwise P)))

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun bs c h => by
  have hd := dominates_of h
  simp only [run, count]
  apply best_unique nodup_opts (mem_opts c)
  intro a _ hac
  simp only [memo1_apply, score]
  have := hd a hac
  apply ratSum_lt (a := a) _ (mem_opts a)
  · simp [beats, Ne.symm hac, this]; decide
  · intro y _
    by_cases hy : y = c
    · subst hy; simp [beats, hac, Nat.lt_asymm this, this]
    · have := hd y hy
      simp only [beats, beq_iff_eq, Ne.symm hy, this, decide_true, ite_false, ite_true]
      split
      · decide
      · by_cases h1 : pairwise (.of bs) y a < pairwise (.of bs) a y
        · simp [h1]
        · by_cases h2 : pairwise (.of bs) a y < pairwise (.of bs) y a
          · simp [h1, h2]; decide
          · simp [h1, h2]; grind

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Copeland
