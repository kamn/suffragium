import Suffragium
open Suffragium
def systems : List (String × (Input → String)) := [
  ("antiPlurality", AntiPlurality.check),
  ("approval", Approval.check),
  ("baldwin", Baldwin.check),
  ("biproportional", Biproportional.check),
  ("black", Black.check),
  ("borda", Borda.check),
  ("bucklin", Bucklin.check),
  ("combinedApproval", CombinedApproval.check),
  ("condorcetIrv", CondorcetIrv.check),
  ("contingent", Contingent.check),
  ("coombs", Coombs.check),
  ("copeland", Copeland.check),
  ("cpoStv", CpoStv.check),
  ("cumulative", Cumulative.check),
  ("dasguptaMaskin", DasguptaMaskin.check),
  ("dhondt", Dhondt.check),
  ("dodgson", Dodgson.check),
  ("dowdall", Dowdall.check),
  ("equalShares", EqualShares.check),
  ("expandingApprovals", ExpandingApprovals.check),
  ("fptp", Fptp.check),
  ("fractionalApproval", FractionalApproval.check),
  ("graduatedMajorityJudgment", GraduatedMajorityJudgment.check),
  ("huntingtonHill", HuntingtonHill.check),
  ("irv", Irv.check),
  ("kBorda", KBorda.check),
  ("kemeny", Kemeny.check),
  ("largestRemainder", LargestRemainder.check),
  ("limited", Limited.check),
  ("liquidDemocracy", LiquidDemocracy.check),
  ("majorityJudgment", MajorityJudgment.check),
  ("maximalLotteries", MaximalLotteries.check),
  ("minimax", Minimax.check),
  ("minimaxApproval", MinimaxApproval.check),
  ("mixed", Mixed.check),
  ("multipleRandomBallots", MultipleRandomBallots.check),
  ("nanson", Nanson.check),
  ("pav", Pav.check),
  ("phragmen", Phragmen.check),
  ("positional", Positional.check),
  ("quadratic", Quadratic.check),
  ("quotaBorda", QuotaBorda.check),
  ("randomBallot", RandomBallot.check),
  ("rankedPairs", RankedPairs.check),
  ("rrv", Rrv.check),
  ("sainteLague", SainteLague.check),
  ("satisfactionApproval", SatisfactionApproval.check),
  ("schulze", Schulze.check),
  ("schulzeStv", SchulzeStv.check),
  ("schwartz", Schwartz.check),
  ("score", Score.check),
  ("smith", Smith.check),
  ("sortition", Sortition.check),
  ("spav", Spav.check),
  ("stars", Stars.check),
  ("stv", Stv.check),
  ("supplementary", Supplementary.check),
  ("thiele", Thiele.check),
  ("threeTwoOne", ThreeTwoOne.check),
  ("tideman", Tideman.check),
  ("", fun _ => "")]
/-- Reads one election per line as `system|n|seats|seed|extra|ballots` and prints one result per line. -/
partial def main : IO Unit := do
  let stdin ← IO.getStdin
  let stdout ← IO.getStdout
  let rec loop : IO Unit := do
    let line ← stdin.getLine
    if line.isEmpty then return
    let answer := match ((line.splitOn "\n").headD "").splitOn "|" with
      | name :: rest => match systems.lookup name, Input.parse rest with
        | some f, some i => f i
        | none, _ => s!"error: no system {name}"
        | _, none => "error: bad input"
      | [] => "error: empty"
    stdout.putStrLn answer
    loop
  loop
