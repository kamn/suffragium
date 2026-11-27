import Suffragium.Basic
/-!
Voting-theory criteria as Lean propositions, so that a system either has a proof that it meets one
or a concrete election showing that it does not. The statements match the property tests in
`site/properties.ts`.
-/
namespace Suffragium

/-- A single-winner rule on ranked ballots. -/
abbrev RankedRule := {n : Nat} → List (Ranked n) → Outcome n
/-- A party-list rule: seats to award and votes per party, giving seats per party. -/
abbrev Apportionment := Nat → List Nat → List Nat

/-- Ballots that put `c` first. -/
def firsts (bs : List (Ranked n)) (c : Fin n) : Nat := bs.countP fun b => b.head? == some c
/-- Ballots that rank `x` above `y`. -/
def duel (bs : List (Ranked n)) (x y : Fin n) : Nat := bs.countP fun b => prefers b x y
/-- `w` is the winner or one of the tied winners. -/
def Outcome.has (o : Outcome n) (w : Fin n) : Bool :=
  match o with
  | .winner x => x == w
  | .tie ws => ws.contains w
  | _ => false

/-- An option that more than half the voters put first always wins. -/
def Majority (f : RankedRule) : Prop :=
  ∀ {n : Nat} (bs : List (Ranked n)) (c : Fin n), bs.length < 2 * firsts bs c → f bs = .winner c
/-- An option that beats every other head to head always wins. -/
def Condorcet (f : RankedRule) : Prop :=
  ∀ {n : Nat} (bs : List (Ranked n)) (c : Fin n), (∀ d, d ≠ c → duel bs d c < duel bs c d) → f bs = .winner c
/-- An option that loses to every other head to head never wins. -/
def CondorcetLoser (f : RankedRule) : Prop :=
  ∀ {n : Nat} (bs : List (Ranked n)) (c : Fin n), 1 < n → (∀ d, d ≠ c → duel bs c d < duel bs d c) → f bs ≠ .winner c

/-- `b'` is `b` with `w` moved up (or added), everything else in the same order. -/
def raised (w : Fin n) (b b' : Ranked n) : Bool :=
  b'.erase w == b.erase w &&
    match b'.idxOf? w, b.idxOf? w with
    | some i, some j => i < j
    | some _, none => true
    | none, _ => false
/-- `bs'` is `bs` with `w` moved up on some of the ballots and nothing else changed. -/
def raisedOnSome (w : Fin n) (bs bs' : List (Ranked n)) : Bool :=
  bs.length == bs'.length && (bs.zip bs').all fun (b, b') => b' == b || raised w b b'
/-- Moving the winner up on some ballots never makes it lose. -/
def Monotone (f : RankedRule) : Prop :=
  ∀ {n : Nat} (bs bs' : List (Ranked n)) (w : Fin n), f bs = .winner w → raisedOnSome w bs bs' = true → (f bs').has w = true

/-- Adding a seat to the house never costs a party a seat. -/
def HouseMonotone (a : Apportionment) : Prop :=
  ∀ seats votes i, (a seats votes).getD i 0 ≤ (a (seats + 1) votes).getD i 0
/-- Every party's seats are its exact share `votes × seats ÷ total` rounded down or up. -/
def QuotaRule (a : Apportionment) : Prop :=
  ∀ seats votes i, i < votes.length →
    votes.getD i 0 * seats < (a seats votes).getD i 0 * votes.sum + votes.sum ∧
    (a seats votes).getD i 0 * votes.sum < votes.getD i 0 * seats + votes.sum
/-- A party with more than half the votes gets at least half the seats. -/
def KeepsMajority (a : Apportionment) : Prop :=
  ∀ seats votes i, votes.sum < 2 * votes.getD i 0 → seats ≤ 2 * (a seats votes).getD i 0

/-- Every highest-averages rule is house monotone, whatever its divisors. -/
theorem highestAverages_houseMonotone (quot : Nat → Nat → Quot) : HouseMonotone fun seats votes => highestAverages quot votes seats :=
  fun seats votes i => highestAverages_mono quot votes seats i

end Suffragium
