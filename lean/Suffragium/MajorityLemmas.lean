import Suffragium.Criteria
/-! Lemmas shared by the proofs of the majority criterion. -/
namespace Suffragium

theorem foldl_maxRat (xs : List Rat) (x : Rat) :
    let r := xs.foldl (fun m y => if m < y then y else m) x
    (r = x ∨ r ∈ xs) ∧ x ≤ r ∧ ∀ y ∈ xs, y ≤ r := by
  induction xs generalizing x with
  | nil => simp
  | cons a as ih =>
    have := ih (if x < a then a else x)
    simp only [List.foldl_cons, List.mem_cons]
    by_cases h : x < a <;> simp only [h, ite_true, ite_false] at this ⊢ <;> grind

theorem foldl_maxNat (xs : List Nat) (x : Nat) :
    let r := xs.foldl max x
    (r = x ∨ r ∈ xs) ∧ x ≤ r ∧ ∀ y ∈ xs, y ≤ r := by
  induction xs generalizing x with
  | nil => simp
  | cons a as ih =>
    have := ih (max x a)
    simp only [List.foldl_cons, List.mem_cons]
    grind

theorem filter_eq_singleton {xs : List α} [DecidableEq α] {c : α} {p : α → Bool} (hn : xs.Nodup) (hc : c ∈ xs)
    (hp : ∀ x ∈ xs, p x = true ↔ x = c) : xs.filter p = [c] := by
  induction xs with
  | nil => simp at hc
  | cons a as ih =>
    have hna := List.nodup_cons.1 hn
    by_cases h : a = c
    · subst h
      have : as.filter p = [] := List.filter_eq_nil_iff.2 fun x hx hpx => by
        have := (hp x (List.mem_cons_of_mem _ hx)).1 hpx; subst this; exact hna.1 hx
      simp [(hp a (List.mem_cons_self)).2 rfl, this]
    · have hpa : p a = false := by
        cases hpa : p a with
        | false => rfl
        | true => exact absurd ((hp a List.mem_cons_self).1 hpa) h
      have hc' : c ∈ as := by cases hc with | head => exact absurd rfl h | tail _ h' => exact h'
      simp [hpa, ih hna.2 hc' fun x hx => hp x (List.mem_cons_of_mem _ hx)]

/-- An option whose score is strictly the largest is the winner. -/
theorem best_winner {xs : List (Fin n)} {score : Fin n → Rat} {c : Fin n} (hn : xs.Nodup) (hc : c ∈ xs)
    (h : ∀ x ∈ xs, x ≠ c → score x < score c) : best xs score = .winner c := by
  have hne : xs.map score ≠ [] := by intro h0; simp at h0; subst h0; simp at hc
  have htop : maxRat (xs.map score) = some (score c) := by
    cases hl : xs.map score with
    | nil => exact absurd hl hne
    | cons a as =>
      obtain ⟨hm, ha, hall⟩ := foldl_maxRat as a
      simp only [maxRat]
      have hin : ∀ y ∈ xs.map score, y ≤ as.foldl (fun m y => if m < y then y else m) a := by
        rw [hl]; intro y hy; cases hy with
        | head => exact ha
        | tail _ hy => exact hall y hy
      have hmem : as.foldl (fun m y => if m < y then y else m) a ∈ xs.map score := by
        rw [hl]; cases hm with
        | inl e => rw [e]; exact List.mem_cons_self
        | inr e => exact List.mem_cons_of_mem _ e
      obtain ⟨x, hx, hxe⟩ := List.mem_map.1 hmem
      have hcle := hin (score c) (List.mem_map.2 ⟨c, hc, rfl⟩)
      by_cases hxc : x = c
      · rw [← hxe, hxc]
      · have := h x hx hxc; grind
  simp only [best, htop]
  rw [filter_eq_singleton hn hc]
  · rfl
  · intro x hx
    constructor
    · intro hs; by_cases hxc : x = c
      · exact hxc
      · have := h x hx hxc; have : score x = score c := by simpa using hs
        grind
    · intro e; simp [e]

/-- `best_winner` for whole-number scores. -/
theorem best_winner_nat {xs : List (Fin n)} {score : Fin n → Nat} {c : Fin n} (hn : xs.Nodup) (hc : c ∈ xs)
    (h : ∀ x ∈ xs, x ≠ c → score x < score c) : best xs (fun o => (score o : Rat)) = .winner c :=
  best_winner hn hc fun x hx hxc => by exact_mod_cast h x hx hxc

theorem opts_nodup (n : Nat) : (opts n).Nodup := List.nodup_finRange n
theorem mem_opts (c : Fin n) : c ∈ opts n := List.mem_finRange c

/-- Two predicates that never hold of the same ballot cannot both hold of more than half of them. -/
theorem countP_disjoint (bs : List β) (p q : β → Bool) (h : ∀ b, p b = true → q b = true → False) :
    bs.countP p + bs.countP q ≤ bs.length := by
  induction bs with
  | nil => simp
  | cons b bs ih =>
    simp only [List.countP_cons, List.length_cons]
    have := h b
    cases hp : p b <;> cases hq : q b <;> simp_all <;> omega

theorem countP_mono (bs : List β) (p q : β → Bool) (h : ∀ b, p b = true → q b = true) :
    bs.countP p ≤ bs.countP q := List.countP_mono_left fun b _ => h b

/-- If more than half the ballots put `c` first, then any tally `p x` per ballot that credits `c`
whenever `c` is first, and never two options at once, gives `c` strictly the most. -/
theorem majority_dominates {bs : List (Ranked n)} {c : Fin n} (hm : bs.length < 2 * firsts bs c)
    (p : Fin n → Ranked n → Bool) (hc : ∀ b, b.head? = some c → p c b = true)
    (hd : ∀ b x, x ≠ c → p x b = true → p c b = true → False) :
    bs.length < 2 * bs.countP (p c) ∧ ∀ x, x ≠ c → bs.countP (p x) < bs.countP (p c) := by
  have h1 : firsts bs c ≤ bs.countP (p c) := countP_mono _ _ _ fun b hb => hc b (by simpa using hb)
  refine ⟨by omega, fun x hx => ?_⟩
  have := countP_disjoint bs (p x) (p c) fun b => hd b x hx
  omega

theorem top_of_head {alive : List (Fin n)} {b : Ranked n} {c : Fin n} (hc : c ∈ alive) (h : b.head? = some c) :
    top alive b = some c := by
  cases b with
  | nil => simp at h
  | cons a as => simp at h; subst h; simp [top, hc]

/-- With `c` still in the race and first on more than half the ballots, `c` has more than half the
first choices and strictly more than anyone else. -/
theorem firstChoices_majority {bs : List (Ranked n)} {c : Fin n} {alive : List (Fin n)} (hc : c ∈ alive)
    (hm : bs.length < 2 * firsts bs c) :
    (Profile.of bs).size < 2 * firstChoices (.of bs) alive c ∧
      ∀ x, x ≠ c → firstChoices (.of bs) alive x < firstChoices (.of bs) alive c := by
  simp only [firstChoices, Profile.of_count, Profile.of_size]
  exact majority_dominates hm (fun x b => top alive b == some x) (fun b hb => by simp [top_of_head hc hb])
    (fun b x hx h1 h2 => by simp at h1 h2; rw [h1] at h2; exact hx (Option.some.inj h2))

theorem memo1_eq [Inhabited α] (f : Fin n → α) : memo1 f = f := funext (memo1_apply f)

/-- The head of a list sorted largest-first is at least every element. -/
theorem le_head_sorted {l : List Nat} {x : Nat} (hx : x ∈ l) : x ≤ (l.mergeSort fun a b => decide (b ≤ a)).headD 0 := by
  have hp := List.pairwise_mergeSort (le := fun a b : Nat => decide (b ≤ a))
    (fun a b c h1 h2 => by simp at *; omega) (fun a b => by simp; omega) l
  have hm : x ∈ l.mergeSort fun a b => decide (b ≤ a) := List.mem_mergeSort.2 hx
  cases h : l.mergeSort fun a b => decide (b ≤ a) with
  | nil => simp [h] at hm
  | cons a as =>
    rw [h] at hp hm
    cases hm with
    | head => simp
    | tail _ hm => simpa using (List.pairwise_cons.1 hp).1 x hm

theorem count_take_one (b : Ranked n) (x : Fin n) : (b.take 1).count x = if b.head? == some x then 1 else 0 := by
  cases b with
  | nil => simp
  | cons a as => by_cases h : a = x <;> simp [h]

end Suffragium
