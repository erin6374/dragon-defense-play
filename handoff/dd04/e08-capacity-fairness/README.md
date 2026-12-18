# DD04 / E08 — capacity fairness handoff (claim #7470560751)
Director-pinned DD04 branch base: eac1e4bb9d3c2d1cd8d384eceb6e59d319c70969.
Exact DD03 intake target: 6ea7ec7baead0f4fdc23dbbd43060016bd8da594.
The branches diverge; do not merge this delivery branch into DD03. This isolated folder is the handoff.
Existing atomic system remains canonical. No competing implementation.

## Reproduction and fix
The existing pump retries its first 8 capacity-blocked independent groups indefinitely. Later ordinary retirements never get an attempt, even though they would free slots. At 12/12 with eight +1 splits and four independent retirements, six further pumps retire **zero** ordinary threats. The patched bounded round-robin scheduler preserves FIFO across shared parents and permits independent retirements to free real capacity. With the same fixture, 4 ordinary retirements and 4 atomic splits commit, the other 4 splits remain pending, and all 12 live meteors and scene objects remain intact. No timeout deletion. Pending-capacity status is persistent across round-robin batches so the host continues to reserve orbital inflow.

## Intake
From a pristine DD03 checkout at exact target, run
`python handoff/dd04/e08-capacity-fairness/apply-atomic-pump.py <checkout-root>`
(the handoff folder can be retrieved independently). It checks both base git blob identities before writing. It replaces only the owned transaction module and one host capacity signal. On successor blobs, manually port the scheduler changes after diff review; never overwrite shared game.js.
Run `node handoff/dd04/e08-capacity-fairness/atomic-pump.test.mjs <absolute-path-to-checkout>/src/simulation/dd04/meteor-contact-transaction.js` and `node --check src/game.js`. Then rerun DD03 full browser finale/fragmentation tests. Before/after logs are actual Node v24.24.0 executions. The test fixture uses real transaction source with scene stubs, not a browser or GPU. Ancestry/identity, no overtake, reset, capacity, exact-once assertions covered; no whole-game or native claim.

## Verification
DD03 host and AG source retrieved; current DD03 first-contact projectile split, legacy fragment ancestry, terminal transaction callback, four rescue slots, corrected W17 material names and taiko W17 threshold already present. Do not reapply obsolete patches. GEM10/GEM11 research packages reviewed. Remaining environmental, flight and full gameplay testing separate. 
