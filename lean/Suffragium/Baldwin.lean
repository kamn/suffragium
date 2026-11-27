import Suffragium.Basic
/-! Baldwin's method. Mirrors `src/systems/baldwin.ts`: while more than one option remains, drop
every option with the lowest Borda score (recounted among those remaining); if that would drop
everyone, they tie. The scores are `sharedBordaScores` of `helpers.ts`: the options a ballot leaves
unranked share the points left over between them. Those shares can be halves, so the scores are kept
doubled to stay whole numbers. -/
namespace Suffragium.Baldwin

/-- Twice a ballot's shared Borda points for `c`. With `m` options left, the ballot's first of them
gets `m` points, the next `m-1`, …; each one it does not rank gets `(m - ranked + 1) / 2`. -/
def sharedPoints2 (alive : List (Fin n)) (b : Ranked n) (c : Fin n) : Nat :=
  let listed := b.filter fun x => alive.contains x
  match listed.idxOf? c with
  | some i => 2 * (alive.length - i)
  | none => alive.length - listed.length + 1
/-- Twice the shared Borda score of `c` among `alive`. -/
def sharedBorda2 (P : Profile (Ranked n)) (alive : List (Fin n)) (c : Fin n) : Nat := P.total fun b => sharedPoints2 alive b c

def count (P : Profile (Ranked n)) : Outcome n := loop n (opts n)
where
  /-- Each round removes at least one option, so `n` rounds are enough. -/
  loop : Nat → List (Fin n) → Outcome n
    | 0, remaining => toResult remaining
    | fuel + 1, remaining =>
      if remaining.length ≤ 1 then toResult remaining else
      let scores := memo1 (sharedBorda2 P remaining)
      let low := minNat (remaining.map scores)
      let kept := remaining.filter fun o => scores o != low
      if kept.isEmpty then toResult remaining else loop fuel kept

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.Baldwin
