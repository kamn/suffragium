import Suffragium.MajorityLemmas
/-! Coombs' method. Mirrors `src/systems/coombs.ts`: until an option holds more than half of all
ballots as first choices, every option tied for most last places is eliminated. A ballot's last
place is the lowest remaining option it lists. If everyone left would go, the first choices decide. -/
namespace Suffragium.Coombs

def count (P : Profile (Ranked n)) : Outcome n := loop (n + 1) (opts n)
where
  /-- Each round removes at least one option, so `n + 1` rounds are enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, _ => .nowinner
    | fuel + 1, remaining =>
      if remaining.isEmpty then .nowinner else
      let first := memo1 (firstChoices P remaining)
      if remaining.any fun o => P.size < 2 * first o then best remaining fun o => first o else
      let last := memo1 fun c => P.count fun b => (b.filter fun x => remaining.contains x).getLast? == some c
      let most := (remaining.map last).foldl max 0
      let kept := remaining.filter fun o => last o != most
      if kept.isEmpty then best remaining fun o => first o else loop fuel kept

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

end Suffragium.Coombs
