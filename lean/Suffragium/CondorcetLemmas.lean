import Suffragium.Criteria
/-! Lemmas shared by the proofs that the Condorcet-family rules meet the Condorcet criterion. -/
namespace Suffragium

/-- The memoised pairwise table of a list of ballots is the head-to-head count of `Criteria.lean`. -/
theorem pairwise_of (bs : List (Ranked n)) (x y : Fin n) : pairwise (.of bs) x y = duel bs x y := by
  simp [pairwise, Profile.of_count, duel]

/-- `c` beats every other option head to head. -/
def Dominates (d : Fin n → Fin n → Nat) (c : Fin n) : Prop := ∀ a, a ≠ c → d a c < d c a

theorem dominates_of {bs : List (Ranked n)} {c : Fin n} (h : ∀ d, d ≠ c → duel bs d c < duel bs c d) :
    Dominates (pairwise (.of bs)) c := fun a ha => by simpa [pairwise_of] using h a ha

theorem mem_opts (c : Fin n) : c ∈ opts n := by simp [opts]
theorem nodup_opts : (opts n).Nodup := List.nodup_finRange n

theorem find?_unique {p : α → Bool} {xs : List α} {c : α} (hc : c ∈ xs) (hp : p c = true)
    (hu : ∀ a ∈ xs, p a = true → a = c) : xs.find? p = some c := by
  induction xs with
  | nil => simp at hc
  | cons x xs ih =>
    by_cases hx : p x = true
    · simp [hu x (by simp) hx, hp]
    · have : c ∈ xs := by
        rcases List.mem_cons.1 hc with rfl | h
        · exact absurd hp hx
        · exact h
      simp [hx, ih this (fun a ha => hu a (by simp [ha]))]

theorem filter_unique {p : α → Bool} {xs : List α} {c : α} (hn : xs.Nodup) (hc : c ∈ xs)
    (hp : ∀ a ∈ xs, (p a = true ↔ a = c)) : xs.filter p = [c] := by
  induction xs with
  | nil => simp at hc
  | cons x xs ih =>
    have hn' := List.nodup_cons.1 hn
    by_cases hx : x = c
    · subst hx
      have : xs.filter p = [] := List.filter_eq_nil_iff.2 fun a ha hpa =>
        hn'.1 ((hp a (by simp [ha])).1 hpa ▸ ha)
      simp [(hp x (by simp)).2 rfl, this]
    · have hpx : ¬ p x = true := fun h => hx ((hp x (by simp)).1 h)
      have : c ∈ xs := by
        rcases List.mem_cons.1 hc with rfl | h
        · exact absurd rfl hx
        · exact h
      simp [hpx, ih hn'.2 this (fun a ha => hp a (by simp [ha]))]

/-- An option that beats every other is the (unique) Condorcet winner the library finds. -/
theorem condorcetWinner_of_dominates {d : Fin n → Fin n → Nat} {c : Fin n} {xs : List (Fin n)} (hc : c ∈ xs)
    (h : Dominates d c) : condorcetWinner xs d = some c := by
  apply find?_unique hc
  · simp only [List.all_eq_true, Bool.or_eq_true, beq_iff_eq, beats, decide_eq_true_eq]
    intro b _
    by_cases hb : b = c
    · exact .inl hb.symm
    · exact .inr (h b hb)
  · intro a _ ha
    have := List.all_eq_true.1 ha c hc
    simp only [Bool.or_eq_true, beq_iff_eq, beats, decide_eq_true_eq] at this
    rcases this with h' | h'
    · exact h'
    · by_cases hac : a = c
      · exact hac
      · have := h a hac; omega

/-! ## Transitive closure -/

theorem look2_table2 [Inhabited α] (f : Fin n → Fin n → α) (i j : Fin n) : look2 (table2 f) i j = f i j :=
  memo2_apply f i j

/-- The closure contains the relation it closes. -/
theorem closure_of_rel (xs : List (Fin n)) {rel : Fin n → Fin n → Bool} {i j : Fin n} (h : rel i j = true) :
    closure xs rel i j = true := by
  have : ∀ (t : Array (Array Bool)), look2 t i j = true →
      look2 (xs.foldl (fun t k => table2 fun i j => look2 t i j || (look2 t i k && look2 t k j)) t) i j = true := by
    induction xs with
    | nil => intro t h; exact h
    | cons k xs ih => intro t h; exact ih _ (by simp [look2_table2, h])
  exact this _ (by simp [look2_table2, h])

/-- If nothing else is related to `c`, nothing else reaches `c`. -/
theorem closure_into (xs : List (Fin n)) {rel : Fin n → Fin n → Bool} {c : Fin n} (h : ∀ a, rel a c = true → a = c)
    {a : Fin n} : closure xs rel a c = true → a = c := by
  have : ∀ (t : Array (Array Bool)), (∀ a, look2 t a c = true → a = c) → ∀ a,
      look2 (xs.foldl (fun t k => table2 fun i j => look2 t i j || (look2 t i k && look2 t k j)) t) a c = true → a = c := by
    induction xs with
    | nil => intro t h; exact h
    | cons k xs ih =>
      intro t h
      apply ih
      intro a ha
      simp only [look2_table2, Bool.or_eq_true, Bool.and_eq_true] at ha
      rcases ha with ha | ⟨h1, h2⟩
      · exact h a ha
      · exact h a (h k h2 ▸ h1)
  exact this _ (by simpa [look2_table2] using h) a

/-- With an option that beats every other, the Smith set is that option alone. -/
theorem smithSet_of_dominates {d : Fin n → Fin n → Nat} {c : Fin n} {xs : List (Fin n)} (hn : xs.Nodup) (hc : c ∈ xs)
    (h : Dominates d c) : smithSet xs d = [c] := by
  apply filter_unique hn hc
  intro a _
  constructor
  · intro ha
    refine closure_into xs (rel := fun a b => decide (d b a ≤ d a b)) ?_ (List.all_eq_true.1 ha c hc)
    intro a ha
    by_cases hac : a = c
    · exact hac
    · have := h a hac; simp at ha; omega
  · rintro rfl
    refine List.all_eq_true.2 fun b _ => closure_of_rel xs ?_
    by_cases hb : b = a
    · simp [hb]
    · have := h b hb; simp; omega

/-! ## Highest score -/

theorem maxRat_fold {M : Rat} (ys : List Rat) (x : Rat) (hx : x ≤ M) (hy : ∀ y ∈ ys, y ≤ M) (hM : x = M ∨ M ∈ ys) :
    ys.foldl (fun m y => if m < y then y else m) x = M := by
  induction ys generalizing x with
  | nil => simpa using hM
  | cons y ys ih =>
    simp only [List.foldl_cons]
    apply ih
    · split
      · exact hy y (by simp)
      · exact hx
    · exact fun z hz => hy z (by simp [hz])
    · have := hy y (by simp)
      grind

/-- An option that scores strictly more than every other wins outright. -/
theorem best_unique {xs : List (Fin n)} {score : Fin n → Rat} {c : Fin n} (hn : xs.Nodup) (hc : c ∈ xs)
    (h : ∀ a ∈ xs, a ≠ c → score a < score c) : best xs score = .winner c := by
  have hle : ∀ a ∈ xs, score a ≤ score c := fun a ha => by
    by_cases hac : a = c
    · subst hac; exact Rat.le_refl
    · exact Rat.le_of_lt (h a ha hac)
  have hmax : maxRat (xs.map score) = some (score c) := by
    cases xs with
    | nil => simp at hc
    | cons x xs =>
      simp only [List.map_cons, maxRat, Option.some.injEq]
      apply maxRat_fold
      · exact hle x (by simp)
      · intro y hy
        obtain ⟨a, ha, rfl⟩ := List.mem_map.1 hy
        exact hle a (by simp [ha])
      · rcases List.mem_cons.1 hc with rfl | hc'
        · exact .inl rfl
        · exact .inr (List.mem_map.2 ⟨c, hc', rfl⟩)
  have hf : (xs.filter fun x => score x == score c) = [c] := by
    apply filter_unique hn hc
    intro a ha
    constructor
    · intro e
      by_cases hac : a = c
      · exact hac
      · have := h a ha hac; simp at e; rw [e] at this; exact absurd this (Rat.lt_irrefl)
    · rintro rfl; simp
  simp [best, hmax, hf, toResult]

theorem ratSum_le {l : List α} {f g : α → Rat} (h : ∀ y ∈ l, f y ≤ g y) : (l.map f).sum ≤ (l.map g).sum := by
  induction l with
  | nil => simp
  | cons x xs ih =>
    have h1 := h x (by simp)
    have h2 := ih fun y hy => h y (by simp [hy])
    simp only [List.map_cons, List.sum_cons]
    grind

theorem ratSum_lt {l : List α} {f g : α → Rat} (h : ∀ y ∈ l, f y ≤ g y) {a : α} (ha : a ∈ l) (hlt : f a < g a) :
    (l.map f).sum < (l.map g).sum := by
  induction l with
  | nil => simp at ha
  | cons x xs ih =>
    have h1 := h x (by simp)
    have h2 := ratSum_le fun y hy => h y (List.mem_cons_of_mem x hy)
    simp only [List.map_cons, List.sum_cons]
    rcases List.mem_cons.1 ha with rfl | ha'
    · grind
    · have := ih (fun y hy => h y (by simp [hy])) ha'
      grind

end Suffragium
