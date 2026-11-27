import Suffragium.Positional
/-! Dowdall system. Mirrors `src/systems/dowdall.ts`: a ballot's k-th choice is worth `1/k`.
Totals are exact fractions here; the TypeScript adds floats and treats totals within 1e-9 as level. -/
namespace Suffragium.Dowdall

def count (P : Profile (Ranked n)) : Outcome n := Positional.countWith (fun i => 1 / ((i + 1 : Nat) : Rat)) P

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Dowdall
