import Suffragium.Basic
/-! Liquid democracy. Mirrors `src/systems/liquidDemocracy.ts`: each voter either votes directly or
hands their vote to another voter; chains are followed to a direct vote, and chains that loop or end
at someone who did not vote are lost. The resolved votes are counted first past the post.

The result depends on who each voter is (delegations name voters), so this rule takes the list of
ballots directly and there is no `anonymous` theorem. As in the library's `castBallot`, a ballot is
accepted only if its voter has not voted yet and it is either a direct vote or a delegation to someone
else. The TypeScript stops a chain when it revisits a voter; here a chain may take at most as many
steps as there are ballots, which loses exactly the same chains. -/
namespace Suffragium.LiquidDemocracy

structure Ballot (n : Nat) where
  voter : Int
  choice : Option (Fin n)
  delegate : Option Int

/-- `castBallot`: later ballots from a voter who already voted are rejected, as are ballots that
both choose and delegate, do neither, or delegate to their own voter. -/
def cast (accepted : List (Ballot n)) (b : Ballot n) : List (Ballot n) :=
  let direct := b.choice.isSome && b.delegate.isNone
  let delegated := b.choice.isNone && b.delegate.any (· != b.voter)
  if accepted.all (·.voter != b.voter) && (direct || delegated) then accepted ++ [b] else accepted

/-- Where a ballot's vote ends up, following at most `fuel` ballots along the chain. -/
def resolve (ballots : List (Ballot n)) : Nat → Ballot n → Option (Fin n)
  | 0, _ => none
  | fuel + 1, b =>
    match b.choice, b.delegate with
    | some c, _ => some c
    | none, none => none
    | none, some d => (ballots.find? (·.voter == d)).bind (resolve ballots fuel)

def count (ballots : List (Ballot n)) : Outcome n :=
  let votes := ballots.filterMap (resolve ballots (ballots.length + 1))
  let totals := memo1 fun c => votes.count c
  best (opts n) fun c => (totals c : Rat)

def run (cast? : List (Ballot n)) : Outcome n := count (cast?.foldl cast [])

/-- No voter has two accepted ballots. -/
theorem cast_nodup (bs : List (Ballot n)) : ((bs.foldl cast []).map (·.voter)).Nodup := by
  suffices h : ∀ acc : List (Ballot n), (acc.map (·.voter)).Nodup → ((bs.foldl cast acc).map (·.voter)).Nodup from h [] (by simp)
  induction bs with
  | nil => intro acc h; simpa using h
  | cons b bs ih =>
    intro acc h
    apply ih
    simp only [cast]
    split
    · rename_i hc
      simp only [Bool.and_eq_true, List.all_eq_true] at hc
      simp only [List.map_append, List.map_cons, List.map_nil]
      refine List.nodup_append.2 ⟨h, by simp, ?_⟩
      intro x hx y hy
      simp only [List.mem_singleton] at hy
      obtain ⟨a, ha, rfl⟩ := List.mem_map.1 hx
      have := hc.1 a ha
      subst hy; simpa using this
    · exact h

/-- Each ballot arrives as `voter, choice or -1, delegate or -1`. A ballot naming an option that is
not on the paper is not a valid ballot and is dropped. -/
def check (i : Input) : String :=
  let ballots : List (Ballot i.n) := i.ballots.filterMap fun
    | [v, c, d] =>
      let delegate := if d == -1 then none else some d
      if c == -1 then some ⟨v, none, delegate⟩ else (toFin? i.n c).map fun c => ⟨v, some c, delegate⟩
    | _ => none
  (run ballots).text

end Suffragium.LiquidDemocracy
