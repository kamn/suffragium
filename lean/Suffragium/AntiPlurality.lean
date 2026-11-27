import Suffragium.Basic
/-! Anti-plurality. Mirrors `src/systems/antiPlurality.ts`: each ballot names the option it votes
against; fewest votes against wins, equal lowest totals tie. -/
namespace Suffragium.AntiPlurality

def count (P : Profile (Fin n)) : Outcome n :=
  let against := memo1 fun c => P.count (· == c)
  lowest (opts n) fun c => against c

def run (ballots : List (Fin n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Fin n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.single).text

end Suffragium.AntiPlurality
