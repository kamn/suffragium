import Suffragium.RandomJs
/-! Sortition. Mirrors `getCommitteeResults` in `src/systems/sortition.ts`: nobody votes; `seats`
members of the pool (all of it if it is smaller) are drawn with random-js's `sample`, seeded
Mersenne Twister. There are no ballots, so there is no profile and no `anonymous` theorem. -/
namespace Suffragium.Sortition

def run (seed seats : Nat) : Outcome n := .winners (RandomJs.sample (opts n) (min seats n) (RandomJs.seed seed)).1

/-- The pool size is `Input.n`. -/
def check (i : Input) : String := (run i.seed i.seats : Outcome i.n).text

end Suffragium.Sortition
