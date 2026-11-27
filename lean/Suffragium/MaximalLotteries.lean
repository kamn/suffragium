import Suffragium.Basic
/-! Maximal lotteries. Mirrors `src/systems/maximalLotteries.ts`: a lottery `p` over the options that
no option beats in expectation, `Σₓ p x · margin x y ≥ 0` for every `y`. As in the TypeScript it is
found by trying supports smallest first (in `combinations` order): on a support the lottery must make
every member of the support break even and sum to 1; the support is used if that linear system has
exactly one solution, it is non-negative, and no option beats it.
Deliberate difference: the system is solved exactly over `Rat` (Gauss–Jordan, first non-zero pivot)
where the TypeScript uses floats with tolerances, so chances come out as exact fractions.
If no support qualifies the result is the empty lottery, as in the TypeScript. -/
namespace Suffragium.MaximalLotteries

/-- Solve a linear system given as rows `[a₀, …, a_{cols-1}, rhs]`. `none` unless there is exactly one solution. -/
def solve (rows : List (List Rat)) (cols : Nat) : Option (List Rat) := do
  let (pivots, rest) ← (List.range cols).foldlM (init := (([] : List (List Rat)), rows)) fun (pivots, rest) col => do
    let i ← rest.findIdx? fun r => r.getD col 0 != 0
    let r := rest.getD i []
    let r := r.map (· / r.getD col 1)
    let clear := fun (x : List Rat) => List.zipWith (fun a b => a - x.getD col 0 * b) x r
    pure (pivots.map clear ++ [r], (rest.eraseIdx i).map clear)
  if rest.all fun r => r.getD cols 0 == 0 then pure (pivots.map (·.getD cols 0)) else none

/-- The lottery on `support`, if it is the unique break-even one and nothing beats it. -/
def onSupport (m : Fin n → Fin n → Rat) (support : List (Fin n)) : Option (List Rat) := do
  let rows := support.map (fun y => support.map (fun x => m x y) ++ [0]) ++ [support.map (fun _ => (1 : Rat)) ++ [1]]
  let p ← solve rows support.length
  let against := fun y => ((support.zip p).map fun (x, px) => px * m x y).sum
  if p.all (0 ≤ ·) && (opts n).all (fun y => 0 ≤ against y) then
    pure ((opts n).map fun o => ((support.zip p).lookup o).getD 0)
  else none

/-- Every qualifying lottery, in the order supports are tried. More than one distinct entry means the
maximal lottery is not unique. -/
def candidates (P : Profile (Ranked n)) : List (List Rat) :=
  let d := pairwise P
  let m := fun x y => ((d x y : Int) - (d y x : Int) : Rat)
  ((List.range n).flatMap fun k => combinations (opts n) (k + 1)).filterMap (onSupport m)

def count (P : Profile (Ranked n)) : Outcome n := .lottery ((candidates P).headD [])

def run (ballots : List (Ranked n)) : Outcome n := count (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run a = run b := by simp [run, Profile.of_perm h]

def check (i : Input) : String := (run i.ranked).text

end Suffragium.MaximalLotteries
