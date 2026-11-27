import Suffragium.Basic
/-! Thiele's rules. Mirrors `src/systems/thiele.ts`: a voter with `j` approved winners is worth
`weights[0] + … + weights[j-1]`; every committee of the right size is scored and the best one wins.
Committees are tried in the order `combinations` lists them and a later one must be strictly better,
so ties go to option order. The TypeScript asks for an improvement of more than 1e-9; here the
comparison is exact. -/
namespace Suffragium.Thiele

/-- The first entry with the highest value: a later one replaces it only if strictly better.
(`[]` if there is nothing to choose from.) Shared with `MinimaxApproval`. -/
def bestBy (v : List (Fin n) → Rat) : List (List (Fin n)) → List (Fin n)
  | [] => []
  | c :: cs => (cs.foldl (fun a c => let x := v c; if a.2 < x then (c, x) else a) (c, v c)).1

/-- What one ballot contributes to a committee's value. -/
def satisfaction (weights : List Rat) (committee b : Ranked n) : Rat :=
  (weights.take (b.filter committee.contains).length).sum

def bestCommittee (seats : Nat) (weights : List Rat) (P : Profile (Ranked n)) : List (Fin n) :=
  bestBy (fun c => P.sum (satisfaction weights c)) (combinations (opts n) (min seats n))

def count (seats : Nat) (weights : List Rat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (bestCommittee seats weights P)

def run (seats : Nat) (weights : List Rat) (ballots : List (Ranked n)) : Outcome n := count seats weights (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats weights a = run seats weights b := by
  simp [run, Profile.of_perm h]

theorem bestBy_mem (v : List (Fin n) → Rat) {cs : List (List (Fin n))} (h : cs ≠ []) : bestBy v cs ∈ cs := by
  cases cs with
  | nil => exact absurd rfl h
  | cons c cs =>
    have key : ∀ (l : List (List (Fin n))) (a : List (Fin n) × Rat),
        (l.foldl (fun a c => let x := v c; if a.2 < x then (c, x) else a) a).1 ∈ a.1 :: l := by
      intro l
      induction l with
      | nil => intro a; simp
      | cons x xs ih =>
        intro a
        simp only [List.foldl_cons]
        have := ih (if a.2 < v x then (x, v x) else a)
        by_cases hx : a.2 < v x <;> simp_all <;> grind
    exact key cs (c, v c)

theorem combinations_length {xs : List α} {k : Nat} : ∀ c ∈ combinations xs k, c.length = k := by
  induction xs generalizing k with
  | nil => cases k <;> simp [combinations]
  | cons x xs ih =>
    cases k with
    | zero => simp [combinations]
    | succ k =>
      intro c hc
      simp only [combinations, List.mem_append, List.mem_map] at hc
      rcases hc with ⟨d, hd, rfl⟩ | hc
      · simp [ih d hd]
      · exact ih c hc

theorem combinations_ne_nil {xs : List α} {k : Nat} (h : k ≤ xs.length) : combinations xs k ≠ [] := by
  induction xs generalizing k with
  | nil => cases k <;> simp_all [combinations]
  | cons x xs ih =>
    cases k with
    | zero => simp [combinations]
    | succ k => simp [combinations, ih (by simpa using h : k ≤ xs.length)]

/-- The committee has exactly `min seats n` members. -/
theorem bestCommittee_length (seats : Nat) (weights : List Rat) (P : Profile (Ranked n)) :
    (bestCommittee seats weights P).length = min seats n :=
  combinations_length _ (bestBy_mem _ (combinations_ne_nil (by simp [opts, Nat.min_le_right])))

/-- `extra` carries the weights. -/
def check (i : Input) : String := (run i.seats (i.extra.map fun (w : Int) => (w : Rat)) i.ranked).text

end Suffragium.Thiele
