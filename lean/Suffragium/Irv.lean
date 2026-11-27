import Suffragium.MajorityLemmas
/-! Instant-runoff voting. Mirrors `src/systems/irv.ts`: until an option holds more than half of all
ballots cast, every option tied for fewest first choices is eliminated. All remaining level is a
tie; a lone survivor short of a majority (exhausted ballots) is no winner. -/
namespace Suffragium.Irv

def count (P : Profile (Ranked n)) : Outcome n := loop (n + 1) (opts n)
where
  /-- `fuel` bounds the rounds; each round removes at least one option, so `n + 1` is enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, _ => .nowinner
    | fuel + 1, remaining =>
      if remaining.isEmpty then .nowinner else
      let first := memo1 (firstChoices P remaining)
      if remaining.any fun o => P.size < 2 * first o then best remaining fun o => first o else
      let low := minNat (remaining.map first)
      let kept := remaining.filter fun o => first o != low
      if kept.isEmpty then toResult (if remaining.length > 1 then remaining else []) else loop fuel kept

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that more than half the voters put first always wins. -/
theorem majority : Majority @run := by
  intro n bs c hm
  obtain ⟨h1, h2⟩ := firstChoices_majority (alive := opts n) (mem_opts c) hm
  have hne : (opts n).isEmpty = false := by
    cases h : opts n with
    | nil => have := mem_opts c; simp [h] at this
    | cons => rfl
  have hany : ((opts n).any fun o => decide ((Profile.of bs).size < 2 * firstChoices (.of bs) (opts n) o)) = true :=
    List.any_eq_true.2 ⟨c, mem_opts c, by simpa using h1⟩
  simp only [run, count, count.loop, hne, memo1_apply, hany, ite_true, Bool.false_eq_true, ite_false]
  exact best_winner_nat (opts_nodup n) (mem_opts c) fun x _ hx => h2 x hx

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Irv
