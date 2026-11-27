import Suffragium.Basic
/-! Baldwin's method. Mirrors `src/systems/baldwin.ts`: while more than one option remains, drop
every option with the lowest Borda score (recounted among those remaining); if that would drop
everyone, they tie. -/
namespace Suffragium.Baldwin

def count (P : Profile (Ranked n)) : Outcome n := loop n (opts n)
where
  /-- Each round removes at least one option, so `n` rounds are enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, remaining => toResult remaining
    | fuel + 1, remaining =>
      if remaining.length ≤ 1 then toResult remaining else
      let scores := memo1 (bordaScores P remaining)
      let low := minNat (remaining.map scores)
      let kept := remaining.filter fun o => scores o != low
      if kept.isEmpty then toResult remaining else loop fuel kept

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Baldwin
