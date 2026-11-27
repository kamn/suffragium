import Suffragium.MajorityLemmas
/-! Contingent vote. Mirrors `src/systems/contingent.ts`: an option with more than half of all
ballots as first choices wins outright; otherwise the top two go to a runoff counted from the same
ballots. When a tie allows several pairs of finalists (any two of those level in first place, or the
leader with each of those level in second), every pair's runoff is run, and the options that win or
tie at least one of them are the result: one alone wins, several tie. -/
namespace Suffragium.Contingent

def count (P : Profile (Ranked n)) : Outcome n :=
  if n < 2 then toResult (opts n) else
  let first := memo1 (firstChoices P (opts n))
  let counts := ((opts n).map first).mergeSort fun a b => decide (b ≤ a)
  if P.size < 2 * counts.headD 0 then best (opts n) fun o => first o else
  let top := (opts n).filter fun o => first o == counts.headD 0
  let pairs := match top with
    | [t] => ((opts n).filter fun o => first o == counts.getD 1 0).map fun o => [t, o]
    | _ => combinations top 2
  let winners := pairs.flatMap fun pair =>
    let runoff := memo1 (firstChoices P pair)
    match best pair fun o => runoff o with
    | .winner w => [w]
    | .tie ws => ws
    | _ => []
  toResult ((opts n).filter fun o => winners.contains o)

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that more than half the voters put first always wins. -/
theorem majority : Majority @run := by
  intro n bs c hm
  obtain ⟨h1, h2⟩ := firstChoices_majority (alive := opts n) (mem_opts c) hm
  by_cases hn : n < 2
  · have : n = 1 := by have := c.isLt; omega
    subst this
    have : opts 1 = [c] := by simp [opts, List.finRange_succ]; omega
    simp [run, count, this, toResult]
  · have hhead := le_head_sorted (List.mem_map.2 ⟨c, mem_opts c, rfl⟩ : firstChoices (.of bs) (opts n) c ∈ (opts n).map (firstChoices (.of bs) (opts n)))
    have hlt : (Profile.of bs).size < 2 * (((opts n).map (firstChoices (.of bs) (opts n))).mergeSort fun a b => decide (b ≤ a)).headD 0 := by omega
    simp only [run, count, hn, ite_false, memo1_eq, hlt, ite_true]
    exact best_winner_nat (opts_nodup n) (mem_opts c) fun x _ hx => h2 x hx

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Contingent
