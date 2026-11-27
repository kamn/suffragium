import Suffragium.RandomJs
/-! Random ballot. Mirrors `src/systems/randomBallot.ts`: one ballot is drawn with random-js's `pick`
(seeded Mersenne Twister) and its choice wins. The draw is an index into the ballots in the order
they were cast, so the result depends on that order: the ballot list is taken directly and there is
no `anonymous` theorem. With no ballots the TypeScript throws; here that is `nowinner`. -/
namespace Suffragium.RandomBallot

def run (seed : Nat) (ballots : List (Fin n)) : Outcome n :=
  match (RandomJs.pick ballots (RandomJs.seed seed)).1 with
  | some w => .winner w
  | none => .nowinner

/-- The winner is somebody's choice. -/
theorem winner_voted {ballots : List (Fin n)} (h : run seed ballots = .winner w) : w ∈ ballots := by
  unfold run at h
  split at h
  · rename_i x hx
    cases h
    exact List.mem_of_getElem? hx
  · cases h

def check (i : Input) : String := (run i.seed i.single).text

end Suffragium.RandomBallot
