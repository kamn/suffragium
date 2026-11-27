import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Schwartz set. Mirrors `src/systems/schwartz.ts`: the options that reach, by a chain of pairwise
wins, every option that reaches them; more than one is returned as a tie. -/
namespace Suffragium.Schwartz

def count (P : Profile (Ranked n)) : Outcome n :=
  let reach := closure (opts n) (beats (pairwise P))
  toResult ((opts n).filter fun a => (opts n).all fun b => !reach b a || reach a b)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun bs c h => by
  have hd := dominates_of h
  have hin : ∀ a, beats (pairwise (.of bs)) a c = true → a = c := fun a ha => by
    by_cases hac : a = c
    · exact hac
    · have := hd a hac; simp [beats] at ha; omega
  have hf : ((opts _).filter fun a => (opts _).all fun b =>
      !closure (opts _) (beats (pairwise (.of bs))) b a || closure (opts _) (beats (pairwise (.of bs))) a b) = [c] := by
    apply filter_unique nodup_opts (mem_opts c)
    intro a _
    constructor
    · intro ha
      by_cases hac : a = c
      · exact hac
      · have := List.all_eq_true.1 ha c (mem_opts c)
        have hca : closure (opts _) (beats (pairwise (.of bs))) c a = true :=
          closure_of_rel _ (by simpa [beats] using hd a hac)
        simp only [hca, Bool.not_true, Bool.false_or] at this
        exact closure_into _ hin this
    · rintro rfl
      refine List.all_eq_true.2 fun b _ => ?_
      by_cases hb : b = a
      · subst hb; cases closure (opts _) (beats (pairwise (.of bs))) b b <;> rfl
      · simp [closure_of_rel (opts _) (rel := beats (pairwise (.of bs))) (i := a) (j := b) (by simpa [beats] using hd b hb)]
  simp [run, count, hf, toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Schwartz
