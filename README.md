# Suffragium

A Basic Vote Counting Library

Supports the following vote counting systems

**Single winner – plurality family:** First Past The Post (`fptp`), Anti-plurality (`antiPlurality`), Approval (`approval`), Positional / custom weights (`positional`)

**Single winner – ranked ballots:** Instant Runoff (`irv`), Contingent / two-round (`contingent`), Supplementary vote (`supplementary`), Bucklin (`bucklin`), Coombs (`coombs`), Borda (`borda`), Dowdall (`dowdall`), Baldwin (`baldwin`), Nanson (`nanson`)

**Single winner – Condorcet:** Copeland (`copeland`), Kemeny–Young (`kemeny`), Minimax (`minimax`), Ranked Pairs (`rankedPairs`), Schulze (`schulze`), Black (`black`), Dodgson (`dodgson`), Tideman alternative (`tideman`), Condorcet–IRV (`condorcetIrv`), Dasgupta–Maskin (`dasguptaMaskin`), Smith set (`smith`), Schwartz set (`schwartz`)

**Single winner – scores and grades:** Score / Range (`score`), STAR (`stars`), Majority Judgment (`majorityJudgment`), Graduated Majority Judgment (`graduatedMajorityJudgment`), 3-2-1 (`threeTwoOne`), Combined approval (`combinedApproval`), Quadratic (`quadratic`)

**Multi-winner – candidates:** Single Transferable Vote (`stv`), CPO-STV (`cpoStv`), Schulze STV (`schulzeStv`), Quota Borda (`quotaBorda`), k-Borda (`kBorda`), Expanding Approvals (`expandingApprovals`), Limited / SNTV / Block / Block approval (`limited`), Cumulative (`cumulative`), Satisfaction approval (`satisfactionApproval`), Thiele methods (`thiele`), Proportional Approval (`pav`), Sequential PAV (`spav`), Phragmén (`phragmen`), Method of Equal Shares (`equalShares`), Minimax approval (`minimaxApproval`), Reweighted Range (`rrv`)

**Multi-winner – party list:** D'Hondt (`dhondt`), Sainte-Laguë (`sainteLague`), Huntington–Hill (`huntingtonHill`), Largest remainder – Hare / Droop / Hagenbach-Bischoff / Imperiali (`largestRemainder`), Biproportional (`biproportional`)

**Mixed:** Parallel voting and Mixed-member proportional / AMS (`mixed`)

**Probabilistic:** Sortition (`sortition`), Random Ballot (`randomBallot`), Multiple random ballots (`multipleRandomBallots`), Maximal lotteries (`maximalLotteries`), Fractional approval (`fractionalApproval`)

**Delegation:** Liquid democracy (`liquidDemocracy`)

## Examples

See the test files, or run the explainer site: `bun run site`, then open http://localhost:3000. It has one page per system with a step-by-step example election, the decisions an implementer has to make, and the source.

## Checks

- `bun test` runs the unit tests, the site's page checks and the property tests in `site/properties.ts`: every system is run on random elections against voting-theory criteria (majority, Condorcet, monotonicity, quota rule, ballot order not mattering, and so on). A failure is shrunk to a small election, and each page shows the ones found for its system.
- `lean/` holds a Lean 4 model of every system (`lean/Suffragium/<Name>.lean`) with theorems about it. `bun run lean` builds it (needs [elan](https://github.com/leanprover/elan); no other dependencies). Once built, `bun test` also runs `lean/check.test.ts`, which feeds the Lean model and the TypeScript the same elections and requires the same results.

## Why and Direction
For the fun of it but there are some additional advantages over similar libraries like  

* Personal Development - As stupid as it is I wanted some project that would be fun, refine my professional skills, and a good example project.
* Typescript - Better to formally validate that the election and ballots are correct for the system that is being used.
* Functional Style

## Direction

* Implement All System On Wikipedia - See https://en.wikipedia.org/wiki/Comparison_of_electoral_systems
* Implement Weighted Versions - Most voting systems assume equal weight between ballots but unequal weight is interesting idea and is used in stock-holder votes.
* Extensible - Ability for the users to add new systems within the framework easily.
* Playground - Eventually I would like the project to be used to implement and test new systems and ideas.
* Property Testing - Voting systems have multiple properties(Majority, Condorcet, Cloneproof, Monotone, etc) and I think these can be tested through property based tests. Might not be useful if someone is looking for mathematical verification. 

## License
Copyright 2022 kamn

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Other Libraries
https://github.com/anarchodin/caritat
https://github.com/julien-boudry/Condorcet
