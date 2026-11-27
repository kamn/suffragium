import Suffragium.Basic
/-! The random draws of the `random-js` package, as the library uses them:
`new Random(MersenneTwister19937.seed(seed))`, then `pick` and `sample`. Shared by `Sortition`,
`RandomBallot` and `MultipleRandomBallots`; not a voting system itself.
Only what those need is modelled: lists shorter than 2³² (random-js switches to 53-bit draws beyond). -/
namespace Suffragium.RandomJs

/-- MT19937 state: 624 words and the position of the next one. -/
structure Engine where
  data : Array UInt32
  index : Nat

/-- `MersenneTwister19937.seed`. -/
def seed (s : Nat) : Engine :=
  let first := UInt32.ofNat s
  let filled := (List.range 623).foldl (fun (acc : Array UInt32 × UInt32) i =>
    let v := (acc.2 ^^^ (acc.2 >>> 30)) * 0x6c078965 + UInt32.ofNat (i + 1)
    (acc.1.push v, v)) (#[first], first)
  ⟨filled.1, 624⟩

/-- `refreshData`: regenerate all 624 words in place, in order. -/
def refresh (data : Array UInt32) : Array UInt32 :=
  (List.range 624).foldl (fun d k =>
    let tmp := (d.getD k 0 &&& 0x80000000) ||| (d.getD ((k + 1) % 624) 0 &&& 0x7fffffff)
    d.setIfInBounds k (d.getD ((k + 397) % 624) 0 ^^^ (tmp >>> 1) ^^^ (if tmp &&& 1 != 0 then 0x9908b0df else 0))) data

def temper (v : UInt32) : UInt32 :=
  let v := v ^^^ (v >>> 11)
  let v := v ^^^ ((v <<< 7) &&& 0x9d2c5680)
  let v := v ^^^ ((v <<< 15) &&& 0xefc60000)
  v ^^^ (v >>> 18)

/-- The next 32-bit word. -/
def next (e : Engine) : UInt32 × Engine :=
  let e := if e.index ≥ 624 then ⟨refresh e.data, 0⟩ else e
  (temper (e.data.getD e.index 0), ⟨e.data, e.index + 1⟩)

/-- `integer(0, max)`: a whole number in `0 … max`. Nothing is drawn when `max = 0`; a mask is used
when `max + 1` is a power of two; otherwise words are redrawn until one falls below the largest
multiple of `max + 1`.
ponytail: the redraw loop is capped at 64 tries (each fails with chance < 1/2), after which the last
word is used; random-js loops without a cap. -/
def integer (max : Nat) (e : Engine) : Nat × Engine :=
  if max = 0 then (0, e)
  else if (max + 1) &&& max = 0 then let (v, e) := next e; (v.toNat &&& max, e)
  else go (max + 1) 64 e
where
  go (ext : Nat) : Nat → Engine → Nat × Engine
    | 0, e => (0, e)
    | fuel + 1, e =>
      let (v, e) := next e
      if v.toNat < ext * (4294967296 / ext) || fuel = 0 then (v.toNat % ext, e) else go ext fuel e

/-- `Random.pick`: one element, uniformly. `none` for an empty list (random-js throws). -/
def pick (xs : List α) (e : Engine) : Option α × Engine :=
  let (j, e) := integer (xs.length - 1) e
  (xs[j]?, e)

/-- `Random.sample`: `k ≤ xs.length` different elements. A Fisher–Yates shuffle from the back that
stops once the last `k` places are settled, which are then returned. -/
def sample (xs : List α) (k : Nat) (e : Engine) : List α × Engine :=
  if k = 0 then ([], e) else
  let tail := xs.length - k
  let (arr, e) := ((List.range xs.length).reverse.filter fun i => max tail 1 ≤ i).foldl
    (fun (acc : Array α × Engine) i => let (j, e) := integer i acc.2; (acc.1.swapIfInBounds i j, e)) (xs.toArray, e)
  (arr.toList.drop tail, e)

end Suffragium.RandomJs
