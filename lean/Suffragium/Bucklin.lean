import Suffragium.MajorityLemmas
/-! Bucklin voting. Mirrors `src/systems/bucklin.ts`: round `r` adds every ballot's `r+1`-th choice
to the running totals; at the first round where some option exceeds half of all ballots, the highest
running total wins (level tops tie). No such round within `n` rounds is no winner. -/
namespace Suffragium.Bucklin

def count (P : Profile (Ranked n)) : Outcome n :=
  let totals := fun r => memo1 fun c => P.total fun b => (b.take (r + 1)).count c
  let passed := fun r => let t := totals r; (opts n).any fun c => P.size < 2 * t c
  match (List.range n).find? passed with
  | some r => let t := totals r; best (opts n) fun c => t c
  | none => .nowinner

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that more than half the voters put first always wins. -/
theorem majority : Majority @run := by
  intro n bs c hm
  obtain ⟨m, rfl⟩ : ∃ m, n = m + 1 := ⟨n - 1, by have := c.isLt; omega⟩
  obtain ⟨h1, h2⟩ := majority_dominates hm (fun x b => b.head? == some x) (fun b hb => by simp [hb])
    (fun b x hx h1 h2 => by simp at h1 h2; rw [h1] at h2; exact hx (Option.some.inj h2))
  have ht : ∀ x, ((Profile.of bs).total fun b => (b.take (0 + 1)).count x) = bs.countP fun b => b.head? == some x := by
    intro x; rw [← Profile.of_count]; simp only [Profile.count, count_take_one, Nat.zero_add]
  have hpass : ((opts (m + 1)).any fun c => decide ((Profile.of bs).size < 2 * bs.countP fun b => b.head? == some c)) = true :=
    List.any_eq_true.2 ⟨c, mem_opts c, by rw [Profile.of_size]; simpa using h1⟩
  simp only [run, count, List.range_succ_eq_map, List.find?_cons, memo1_apply, hpass, ht]
  exact best_winner_nat (opts_nodup _) (mem_opts c) fun x _ hx => h2 x hx

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Bucklin
