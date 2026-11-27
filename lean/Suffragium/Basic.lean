/-
Shared definitions for the Lean model of suffragium. Each system file mirrors `src/systems/<name>.ts`.

Conventions
* Options are numbered `0 … n-1` in ballot-paper order and have type `Fin n`, so a result cannot
  name an option that does not exist.
* A count never sees the list of ballots. It sees a `Profile`, which can only add a number up over
  every ballot. A result computed that way cannot depend on the order the ballots arrived in, and
  `Profile.of_perm` turns that into a one-line theorem for every system written this way.
* Arithmetic is exact (`Nat`, `Rat`); the TypeScript uses floating point with a small tolerance.
-/
namespace Suffragium

/-- What an election returns. Mirrors the result types in `src/generic.ts`. -/
inductive Outcome (n : Nat) where
  | winner (w : Fin n)
  | tie (ws : List (Fin n))
  | nowinner
  /-- Multi-winner: elected options, in the order they were elected. -/
  | winners (ws : List (Fin n))
  /-- Party list: seats per option, one entry per option. -/
  | seats (s : List Nat)
  /-- Chance of each option winning, one entry per option. -/
  | lottery (p : List Rat)
  /-- Biproportional: for each region, seats per party. -/
  | regions (s : List (List Nat))
  /-- Mixed systems: the party that won each district (if any), then total seats per party. -/
  | mixed (districts : List (Option (Fin n))) (s : List Nat)
  deriving DecidableEq, Repr

private def commas (xs : List String) : String := ",".intercalate xs
private def showRat (q : Rat) : String := if q.den == 1 then toString q.num else s!"{q.num}/{q.den}"

/-- The text form compared with the TypeScript library by `lean/check.test.ts`. -/
def Outcome.text : Outcome n → String
  | .winner w => s!"winner {w}"
  | .tie ws => s!"tie {commas (ws.map toString)}"
  | .nowinner => "nowinner"
  | .winners ws => s!"winners {commas (ws.map toString)}"
  | .seats s => s!"seats {commas (s.map toString)}"
  | .lottery p => s!"lottery {commas (p.map showRat)}"
  | .regions s => s!"regions {";".intercalate (s.map fun r => commas (r.map toString))}"
  | .mixed d s => s!"mixed {commas (d.map fun x => match x with | some p => toString p | none => "-")} {commas (s.map toString)}"

/-! ## Profiles: all a count may ask of the ballots -/

/-- The ballots, seen only through sums over all of them. -/
structure Profile (β : Type) where
  /-- Add up a whole number over every ballot. -/
  total : (β → Nat) → Nat
  /-- Add up a fraction over every ballot (for weighted counts). -/
  sum : (β → Rat) → Rat

/-- How many ballots satisfy `q`. -/
def Profile.count (P : Profile β) (q : β → Bool) : Nat := P.total fun b => if q b then 1 else 0
/-- How many ballots there are. -/
def Profile.size (P : Profile β) : Nat := P.total fun _ => 1

def Profile.of (bs : List β) : Profile β := ⟨fun w => (bs.map w).sum, fun w => (bs.map w).sum⟩

theorem ratSum_perm {a b : List Rat} (h : a.Perm b) : a.sum = b.sum := by
  induction h with
  | nil => rfl
  | cons x _ ih => simp [List.sum_cons, ih]
  | swap x y l => simp only [List.sum_cons]; grind
  | trans _ _ ih₁ ih₂ => exact ih₁.trans ih₂

/-- Reordering the ballots does not change the profile. Every system defined on a `Profile` is
therefore anonymous: `theorem anonymous (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]`. -/
theorem Profile.of_perm {a b : List β} (h : a.Perm b) : Profile.of a = Profile.of b := by
  simp only [Profile.of, Profile.mk.injEq]
  exact ⟨funext fun w => (h.map w).sum_nat, funext fun w => ratSum_perm (h.map w)⟩

@[simp] theorem Profile.of_total (bs : List β) (w : β → Nat) : (Profile.of bs).total w = (bs.map w).sum := rfl
@[simp] theorem Profile.of_sum (bs : List β) (w : β → Rat) : (Profile.of bs).sum w = (bs.map w).sum := rfl
theorem Profile.of_count (bs : List β) (q : β → Bool) : (Profile.of bs).count q = bs.countP q := by
  simp only [Profile.count, Profile.of_total]
  induction bs with
  | nil => rfl
  | cons b bs ih => by_cases h : q b <;> simp [h, ih] <;> omega
theorem Profile.of_size (bs : List β) : (Profile.of bs).size = bs.length := by
  simp only [Profile.size, Profile.of_total]; induction bs <;> simp_all <;> omega

/-! ## Ballots -/

/-- A ranking, best first. May stop before ranking everything. Also used for approval ballots
(the approved options, order irrelevant). -/
abbrev Ranked (n : Nat) := List (Fin n)
/-- A score for each option, by position. Missing positions score 0. -/
abbrev Scores := List Nat
def Scores.of (b : Scores) (c : Fin n) : Nat := b.getD c.val 0

/-- All options in ballot-paper order. -/
def opts (n : Nat) : List (Fin n) := List.finRange n

/-! `memo1`/`memo2` build a table once so later lookups do not recompute. They must be `macro_inline`:
the compiler turns any definition that returns a function into one taking all the arguments at once,
so without it `memo2 f` would be a partial application that rebuilds the table on every lookup. -/
@[noinline] def table2 (f : Fin n → Fin n → α) : Array (Array α) := Array.ofFn fun i : Fin n => Array.ofFn fun j : Fin n => f i j
def look2 [Inhabited α] (t : Array (Array α)) (i j : Fin n) : α := (t.getD i.val #[]).getD j.val default
/-- Remember a function on option pairs. -/
@[macro_inline] def memo2 (f : Fin n → Fin n → α) [Inhabited α] : Fin n → Fin n → α := look2 (table2 f)
@[noinline] def table1 (f : Fin n → α) : Array α := Array.ofFn f
def look1 [Inhabited α] (t : Array α) (i : Fin n) : α := t.getD i.val default
/-- Remember a function on options. -/
@[macro_inline] def memo1 (f : Fin n → α) [Inhabited α] : Fin n → α := look1 (table1 f)

@[simp] theorem memo1_apply [Inhabited α] (f : Fin n → α) (i : Fin n) : memo1 f i = f i := by simp [memo1, look1, table1]
@[simp] theorem memo2_apply [Inhabited α] (f : Fin n → Fin n → α) (i j : Fin n) : memo2 f i j = f i j := by simp [memo2, look2, table2]

/-! ## Picking winners (mirrors `helpers.ts`) -/

def toResult : List (Fin n) → Outcome n
  | [] => .nowinner
  | [w] => .winner w
  | ws => .tie ws

/-- Smallest of a list of whole numbers (0 for an empty list). -/
def minNat : List Nat → Nat
  | [] => 0
  | x :: xs => xs.foldl min x

def maxRat : List Rat → Option Rat
  | [] => none
  | x :: xs => some (xs.foldl (fun m y => if m < y then y else m) x)

/-- Highest score wins; several level at the top are a tie. -/
def best (xs : List (Fin n)) (score : Fin n → Rat) : Outcome n :=
  match maxRat (xs.map score) with
  | none => .nowinner
  | some top => toResult (xs.filter fun x => score x == top)
def lowest (xs : List (Fin n)) (score : Fin n → Rat) : Outcome n := best xs fun x => -score x

/-- The `k` highest scores. Ties at the cut go to whoever is listed first in `xs` (stable sort). -/
def topK (xs : List (Fin n)) (score : Fin n → Rat) (k : Nat) : List (Fin n) :=
  (xs.mergeSort fun a b => decide (score b ≤ score a)).take k

theorem topK_perm_take (xs : List (Fin n)) (score : Fin n → Rat) (k : Nat) :
    ∃ l : List (Fin n), l.Perm xs ∧ topK xs score k = l.take k := ⟨_, List.mergeSort_perm _ _, rfl⟩
theorem topK_length (xs : List (Fin n)) (score : Fin n → Rat) (k : Nat) : (topK xs score k).length = min k xs.length := by
  simp [topK, List.length_take, (List.mergeSort_perm xs _).length_eq]
theorem topK_nodup {xs : List (Fin n)} (h : xs.Nodup) (score : Fin n → Rat) (k : Nat) : (topK xs score k).Nodup :=
  (List.take_sublist _ _).nodup (((List.mergeSort_perm xs _).nodup_iff).2 h)
theorem topK_subset (xs : List (Fin n)) (score : Fin n → Rat) (k : Nat) : ∀ x ∈ topK xs score k, x ∈ xs :=
  fun _ hx => (List.mergeSort_perm xs _).mem_iff.1 (List.mem_of_mem_take hx)

/-! ## Ranked ballots -/

/-- The highest-ranked option on the ballot that is still in the race. -/
def top (alive : List (Fin n)) (b : Ranked n) : Option (Fin n) := b.find? fun x => alive.contains x
/-- Ballots whose highest remaining choice is `c`. -/
def firstChoices (P : Profile (Ranked n)) (alive : List (Fin n)) (c : Fin n) : Nat := P.count fun b => top alive b == some c

/-- `b` ranks `x` above `y`. A ranked option is above every unranked one. -/
def prefers (b : Ranked n) (x y : Fin n) : Bool :=
  match b.idxOf? x, b.idxOf? y with
  | some i, some j => i < j
  | some _, none => true
  | none, _ => false
/-- `d x y`: ballots ranking `x` above `y`. -/
@[macro_inline] def pairwise (P : Profile (Ranked n)) : Fin n → Fin n → Nat := memo2 fun x y => P.count fun b => prefers b x y
def beats (d : Fin n → Fin n → Nat) (x y : Fin n) : Bool := d y x < d x y
def condorcetWinner (xs : List (Fin n)) (d : Fin n → Fin n → Nat) : Option (Fin n) :=
  xs.find? fun a => xs.all fun b => a == b || beats d a b

/-- Borda over `alive`: with `m` options left, `m` points for a ballot's first of them, `m-1` for
the next, …; options the ballot does not rank get nothing. -/
def bordaPoints (alive : List (Fin n)) (b : Ranked n) (c : Fin n) : Nat :=
  match (b.filter fun x => alive.contains x).idxOf? c with
  | some i => alive.length - i
  | none => 0
def bordaScores (P : Profile (Ranked n)) (alive : List (Fin n)) (c : Fin n) : Nat := P.total fun b => bordaPoints alive b c

/-- Transitive closure of a relation on `xs` (Floyd–Warshall, same loop order as `helpers.ts`).
The fold carries the table itself: a fold over functions would rebuild every earlier level per lookup. -/
@[macro_inline] def closure (xs : List (Fin n)) (rel : Fin n → Fin n → Bool) : Fin n → Fin n → Bool :=
  look2 (xs.foldl (fun t k => table2 fun i j => look2 t i j || (look2 t i k && look2 t k j)) (table2 rel))

/-- Smallest set whose members all beat or tie everyone outside it. -/
def smithSet (xs : List (Fin n)) (d : Fin n → Fin n → Nat) : List (Fin n) :=
  let reach := closure xs fun a b => d b a ≤ d a b
  xs.filter fun a => xs.all fun b => reach a b

/-- All ways to choose `k` of `xs`, in the order `helpers.ts` produces them. -/
def combinations : List α → Nat → List (List α)
  | _, 0 => [[]]
  | [], _ + 1 => []
  | x :: xs, k + 1 => (combinations xs k).map (x :: ·) ++ combinations xs (k + 1)

/-! ## Highest averages (D'Hondt, Sainte-Laguë, Huntington–Hill) -/

/-- A quotient `num / den` kept as a pair so that `den = 0` can stand for "infinitely large"
and comparisons stay in whole numbers. -/
abbrev Quot := Nat × Nat
def Quot.lt (a b : Quot) : Bool := a.1 * b.2 < b.1 * a.2

/-- Parties with at least one vote: only they compete for seats. -/
def parties (votes : List Nat) : List Nat := (List.range votes.length).filter fun p => 0 < votes.getD p 0
/-- `b` has a better claim on the next seat than `a`: higher quotient, or the same quotient and more votes. -/
def better (quot : Nat → Nat → Quot) (votes won : List Nat) (a b : Nat) : Bool :=
  let q := fun p => quot (votes.getD p 0) (won.getD p 0)
  (q a).lt (q b) || (!(q b).lt (q a) && votes.getD a 0 < votes.getD b 0)
/-- The party that gets the next seat: highest quotient, then more votes, then listed first.
`quot votes seatsSoFar` is a party's current quotient. -/
def nextSeat (quot : Nat → Nat → Quot) (votes won : List Nat) : Option Nat :=
  match parties votes with
  | [] => none
  | p :: ps => some (ps.foldl (fun a b => if better quot votes won a b then b else a) p)

/-- Hand out `seats` one at a time. -/
def highestAverages (quot : Nat → Nat → Quot) (votes : List Nat) : Nat → List Nat
  | 0 => votes.map fun _ => 0
  | seats + 1 =>
    let won := highestAverages quot votes seats
    match nextSeat quot votes won with
    | none => won
    | some p => won.modify p (· + 1)

theorem sum_zeros (l : List α) : (l.map fun _ => 0).sum = 0 := by induction l <;> simp_all

theorem sum_modify_succ (l : List Nat) (p : Nat) (h : p < l.length) : (l.modify p (· + 1)).sum = l.sum + 1 := by
  induction l generalizing p with
  | nil => simp at h
  | cons x xs ih =>
    cases p with
    | zero => simp [List.modify_cons]; omega
    | succ p => simp [ih p (by simpa using h)]; omega

theorem foldl_pick_mem (c : Nat → Nat → Bool) (p : Nat) (ps : List Nat) :
    ps.foldl (fun a b => if c a b then b else a) p ∈ p :: ps := by
  induction ps generalizing p with
  | nil => simp
  | cons x xs ih =>
    simp only [List.foldl_cons]
    have := ih (if c p x then x else p)
    by_cases h : c p x <;> simp_all <;> grind

theorem nextSeat_lt {quot : Nat → Nat → Quot} {votes won : List Nat} {p : Nat} (h : nextSeat quot votes won = some p) :
    p < votes.length := by
  unfold nextSeat at h
  split at h
  · simp at h
  · rename_i q qs hq
    simp only [Option.some.injEq] at h
    have hm := foldl_pick_mem (better quot votes won) q qs
    rw [h, ← hq] at hm
    exact List.mem_range.1 (List.mem_filter.1 hm).1

theorem nextSeat_isSome {quot : Nat → Nat → Quot} {votes : List Nat} (won : List Nat) (h : ∃ x ∈ votes, 0 < x) :
    (nextSeat quot votes won).isSome := by
  obtain ⟨x, hx, hpos⟩ := h
  obtain ⟨i, hi, rfl⟩ := List.getElem_of_mem hx
  have : i ∈ parties votes := by simp [parties, List.mem_filter, hi, hpos]
  unfold nextSeat
  split
  · rename_i hq; simp [hq] at this
  · rfl

theorem highestAverages_length (quot : Nat → Nat → Quot) (votes : List Nat) (seats : Nat) :
    (highestAverages quot votes seats).length = votes.length := by
  induction seats with
  | zero => simp [highestAverages]
  | succ k ih => simp only [highestAverages]; split <;> simp [ih]

/-- Every seat asked for is awarded, as long as some party has a vote. -/
theorem highestAverages_sum (quot : Nat → Nat → Quot) (votes : List Nat) (seats : Nat) (h : ∃ x ∈ votes, 0 < x) :
    (highestAverages quot votes seats).sum = seats := by
  induction seats with
  | zero => simp [highestAverages, sum_zeros]
  | succ k ih =>
    simp only [highestAverages]
    split
    · rename_i hn; have := nextSeat_isSome (quot := quot) (highestAverages quot votes k) h; simp [hn] at this
    · rename_i p hp
      rw [sum_modify_succ _ _ (by rw [highestAverages_length]; exact nextSeat_lt hp), ih]
/-- With no votes at all, nobody gets a seat. -/
theorem highestAverages_sum_zero (quot : Nat → Nat → Quot) (votes : List Nat) (seats : Nat) (h : ∀ x ∈ votes, x = 0) :
    (highestAverages quot votes seats).sum = 0 := by
  have none : ∀ won, nextSeat quot votes won = none := by
    intro won
    have : parties votes = [] := by
      apply List.filter_eq_nil_iff.2; intro p hp
      have hp := List.mem_range.1 hp
      simp [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem hp, h _ (List.getElem_mem hp)]
    simp [nextSeat, this]
  induction seats with
  | zero => simp [highestAverages, sum_zeros]
  | succ k ih => simp [highestAverages, none, ih]

theorem getD_modify_le (l : List Nat) (p i : Nat) : l.getD i 0 ≤ (l.modify p (· + 1)).getD i 0 := by
  simp only [List.getD_eq_getElem?_getD, List.getElem?_modify]
  by_cases h : p = i <;> simp [h] <;> cases l[i]? <;> simp

/-- Adding a seat never takes a seat away from any party (no Alabama paradox). -/
theorem highestAverages_mono (quot : Nat → Nat → Quot) (votes : List Nat) (seats i : Nat) :
    (highestAverages quot votes seats).getD i 0 ≤ (highestAverages quot votes (seats + 1)).getD i 0 := by
  simp only [highestAverages]
  split
  · exact Nat.le_refl _
  · exact getD_modify_le _ _ _

/-! ## Input from the differential test (`lean/check.test.ts`) -/

/-- One election as the test harness sends it: `n|seats|seed|extra|count:ballot;count:ballot`,
where `extra` and each ballot are comma-separated whole numbers that each system reads its own way. -/
structure Input where
  n : Nat
  seats : Nat
  seed : Nat
  extra : List Int
  groups : List (Nat × List Int)

private def ints (s : String) : List Int := (s.splitOn ",").filterMap fun x => x.toInt?
def Input.parse (fields : List String) : Option Input :=
  match fields with
  | [n, seats, seed, extra, groups] => do
    let gs := (groups.splitOn ";").filter (· ≠ "") |>.filterMap fun g =>
      match g.splitOn ":" with
      | [c, b] => c.toNat?.map fun c => (c, ints b)
      | _ => none
    pure ⟨← n.toNat?, ← seats.toNat?, ← seed.toNat?, ints extra, gs⟩
  | _ => none

/-- Every ballot, in the order cast. -/
def Input.ballots (i : Input) : List (List Int) := i.groups.flatMap fun (c, b) => List.replicate c b
def toFin? (n : Nat) (x : Int) : Option (Fin n) := if h : 0 ≤ x ∧ x.toNat < n then some ⟨x.toNat, h.2⟩ else none
/-- Ballots as rankings (or approval lists): option numbers, best first. -/
def Input.ranked (i : Input) : List (Ranked i.n) := i.ballots.map fun b => b.filterMap (toFin? i.n)
/-- Ballots naming one option. -/
def Input.single (i : Input) : List (Fin i.n) := i.ballots.filterMap fun b => b.head?.bind (toFin? i.n)
/-- Ballots giving a score to each option by position. -/
def Input.scores (i : Input) : List Scores := i.ballots.map fun b => b.map Int.toNat

end Suffragium
