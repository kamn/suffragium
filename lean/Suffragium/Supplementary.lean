import Suffragium.Contingent
/-! Supplementary vote. Mirrors `src/systems/supplementary.ts`: the contingent vote's count,
unchanged. The library only differs at casting time, where it refuses ballots ranking more than two. -/
namespace Suffragium.Supplementary

def count (P : Profile (Ranked n)) : Outcome n := Contingent.count P

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- The count is the contingent vote's, on any ballots. -/
theorem run_eq_contingent (ballots : List (Ranked n)) : run ballots = Contingent.run ballots := rfl

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Supplementary
