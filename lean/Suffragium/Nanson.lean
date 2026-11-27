import Suffragium.Baldwin
/-! Nanson's method. Mirrors `src/systems/nanson.ts`: while more than one option remains, drop
every option whose Borda score (recounted among those remaining) is below the average; stop when
nobody is below it. Whoever is left wins or ties. The scores are the shared Borda scores of
`Baldwin.lean` (unranked options share a ballot's leftover points), kept doubled. "Below average" is
compared without dividing, as in the library: `score * remaining < sum`. -/
namespace Suffragium.Nanson

def count (P : Profile (Ranked n)) : Outcome n := loop n (opts n)
where
  /-- Each round that continues removes at least one option, so `n` rounds are enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, remaining => toResult remaining
    | fuel + 1, remaining =>
      if remaining.length ≤ 1 then toResult remaining else
      let scores := memo1 (Baldwin.sharedBorda2 P remaining)
      let sum := (remaining.map scores).sum
      let kept := remaining.filter fun o => sum ≤ scores o * remaining.length
      if kept.length == remaining.length then toResult remaining else loop fuel kept

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Nanson
