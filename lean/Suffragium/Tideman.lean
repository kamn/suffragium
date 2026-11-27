import Suffragium.Basic
import Suffragium.Criteria
import Suffragium.CondorcetLemmas
/-! Tideman's alternative method. Mirrors `src/systems/tideman.ts`: cut to the Smith set, eliminate
every option tied for fewest first choices, repeat. A lone Smith member wins; if everyone left would
be eliminated together they tie. -/
namespace Suffragium.Tideman

def count (P : Profile (Ranked n)) : Outcome n := loop (n + 1) (opts n)
where
  /-- `fuel` bounds the rounds; each round removes at least one option, so `n + 1` is enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, remaining => toResult remaining
    | fuel + 1, remaining =>
      if remaining.length ≤ 1 then toResult remaining else
      let smith := smithSet remaining (pairwise P)
      if smith.length == 1 then toResult smith else
      let first := memo1 (firstChoices P smith)
      let low := minNat (smith.map first)
      let kept := smith.filter fun o => first o != low
      if kept.isEmpty then toResult smith else loop fuel kept

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- Meets the Condorcet criterion: an option that beats every other head to head always wins. -/
theorem condorcet : Condorcet @run := fun {n} bs c h => by
  have hs := smithSet_of_dominates nodup_opts (mem_opts c) (dominates_of h)
  simp only [run, count, count.loop]
  split
  · rename_i hl
    have hc := mem_opts c
    match ho : opts n, hl, hc with
    | [x], _, hc => simp at hc; simp [toResult, hc]
    | [], _, hc => simp at hc
    | _ :: _ :: _, hl, _ => simp at hl
  · simp [hs, toResult]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Tideman
