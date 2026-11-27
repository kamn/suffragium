import Suffragium.SainteLague
/-! Mixed systems: parallel voting and mixed-member proportional. Mirrors `src/systems/mixed.ts`.
Each district is first past the post (ties to candidate order; a district with no votes elects
nobody). List seats use Sainte-Laguë on the list votes: parallel adds them to the district seats;
MMP gives each party the larger of its district seats and its Sainte-Laguë share of all seats
(overhang seats are kept, no levelling seats).
Modelled as the test exercises it: every district fields one candidate per party, in party order,
so a local candidate is named by their party. -/
namespace Suffragium.Mixed

/-- District, party of the local candidate voted for, list party. -/
abbrev Ballot (n : Nat) := Nat × Fin n × Fin n

/-- The party whose candidate wins district `d`, if anyone voted there. -/
def districtWinner (P : Profile (Ballot n)) (d : Nat) : Option (Fin n) :=
  let votes := memo1 fun c : Fin n => P.count fun b => b.1 == d && b.2.1 == c
  match topK (opts n) (fun c => votes c) 1 with
  | w :: _ => if votes w = 0 then none else some w
  | [] => none

def count (mmp : Bool) (districts listSeats : Nat) (P : Profile (Ballot n)) : Outcome n :=
  let won := (List.range districts).map (districtWinner P)
  let direct := (opts n).map fun c => won.count (some c)
  let listVotes := (opts n).map fun c => P.count (·.2.2 == c)
  if mmp then .mixed won (List.zipWith max direct (SainteLague.allocate (districts + listSeats) listVotes))
  else .mixed won (List.zipWith (· + ·) direct (SainteLague.allocate listSeats listVotes))

def run (mmp : Bool) (districts listSeats : Nat) (ballots : List (Ballot n)) : Outcome n :=
  count mmp districts listSeats (.of ballots)

/-- Counting the same ballots in another order gives the same result. -/
theorem anonymous {a b : List (Ballot n)} (h : a.Perm b) : run mmp districts listSeats a = run mmp districts listSeats b := by
  simp [run, Profile.of_perm h]

/-- `extra` is `[1 for MMP else 0, number of districts]`; a ballot is `[district, candidate's party, list party]`. -/
def check (i : Input) : String :=
  let ballots : List (Ballot i.n) := i.ballots.filterMap fun b =>
    match b with
    | [d, c, l] => do pure (d.toNat, ← toFin? i.n c, ← toFin? i.n l)
    | _ => none
  (run (i.extra.getD 0 0 == 1) (i.extra.getD 1 0).toNat i.seats ballots).text

end Suffragium.Mixed
