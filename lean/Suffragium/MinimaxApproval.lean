import Suffragium.Thiele
/-! Minimax approval voting. Mirrors `src/systems/minimaxApproval.ts`: the committee whose largest
distance to any ballot (approved but not elected, plus elected but not approved) is smallest; ties go
to the committee listed first by `combinations`.

A `Profile` cannot take a maximum over ballots, so the largest distance is read off counts: it is the
number of `d` for which some ballot is more than `d` away. Distances are looked for up to `2n`, which
covers every ballot that lists each option at most once (the library rejects any other at cast time). -/
namespace Suffragium.MinimaxApproval

def distance (c b : Ranked n) : Nat := (b.filter fun x => !c.contains x).length + (c.filter fun x => !b.contains x).length

/-- The largest distance from `c` to any ballot (0 with no ballots). -/
def worst (P : Profile (Ranked n)) (c : Ranked n) : Nat :=
  ((List.range (2 * n)).filter fun d => 0 < P.count fun b => d < distance c b).length

def count (seats : Nat) (P : Profile (Ranked n)) : Outcome n :=
  .winners (Thiele.bestBy (fun c => -((worst P c : Nat) : Rat)) (combinations (opts n) (min seats n)))

def run (seats : Nat) (ballots : List (Ranked n)) : Outcome n := count seats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ranked n)} (h : a.Perm b) : run seats a = run seats b := by simp [run, Profile.of_perm h]

/-- The committee has exactly `min seats n` members. -/
theorem count_length (seats : Nat) (P : Profile (Ranked n)) :
    ∃ ws, count seats P = .winners ws ∧ ws.length = min seats n :=
  ⟨_, rfl, Thiele.combinations_length _ (Thiele.bestBy_mem _ (Thiele.combinations_ne_nil (by simp [opts, Nat.min_le_right])))⟩

def check (i : Input) : String := (run i.seats i.ranked).text

end Suffragium.MinimaxApproval
