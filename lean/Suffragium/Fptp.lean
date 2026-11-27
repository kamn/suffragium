import Suffragium.MajorityLemmas
/-! First past the post. Mirrors `src/systems/fptp.ts`: most votes wins; equal top totals tie. -/
namespace Suffragium.Fptp

def count (P : Profile (Fin n)) : Outcome n :=
  let votes := memo1 fun c => P.count (· == c)
  let top := ((opts n).map votes).foldl max 0
  match (opts n).filter fun c => votes c == top with
  | [w] => .winner w
  | ws => .tie ws

def run (ballots : List (Fin n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Fin n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

/-- An option that more than half the voters put first always wins. -/
theorem majority : Majority fun bs => run (bs.filterMap List.head?) := by
  intro n bs c hm
  have hv : ∀ x : Fin n, (Profile.of (bs.filterMap List.head?)).count (· == x) = bs.countP fun b => b.head? == some x := by
    intro x; rw [Profile.of_count, List.countP_filterMap]; congr 1; funext b; cases b.head? <;> simp
  obtain ⟨_, hd⟩ := majority_dominates hm (fun x b => b.head? == some x) (fun b hb => by simp [hb])
    (fun b x hx h1 h2 => by simp at h1 h2; rw [h1] at h2; exact hx (Option.some.inj h2))
  have hmemo : ∀ f : Fin n → Nat, memo1 f = f := fun f => funext (memo1_apply f)
  simp only [run, count, hmemo, hv]
  obtain ⟨hr, _, hall⟩ := foldl_maxNat ((opts n).map fun x => bs.countP fun b => b.head? == some x) 0
  have htop : ((opts n).map fun x => bs.countP fun b => b.head? == some x).foldl max 0 = bs.countP fun b => b.head? == some c := by
    have hcle := hall _ (List.mem_map.2 ⟨c, mem_opts c, rfl⟩)
    cases hr with
    | inl e => have : 0 < bs.countP fun b => b.head? == some c := by simp only [firsts] at hm; omega
               omega
    | inr e =>
      obtain ⟨x, _, hx⟩ := List.mem_map.1 e
      by_cases hxc : x = c
      · rw [← hx, hxc]
      · have := hd x hxc; omega
  rw [htop, filter_eq_singleton (opts_nodup n) (mem_opts c)]
  intro x _
  constructor
  · intro h; by_cases hxc : x = c
    · exact hxc
    · have := hd x hxc; simp at h this; omega
  · intro e; simp [e]

def check (i : Input) : String := (run i.single).text

end Suffragium.Fptp
