# E08 atomic fragmentation and collision delivery

DD04-CODEX session `01a28566-b10e-7501-a854-1cc39848ba9b`, existing claim #7470560751. Owner-approved sequential succession receipt #7817656797; Director assignment #7815538718 Section D. Predecessor `7ed4bad9`, recovered checkpoints `f00d05a1` and `b5a81739` remain intact. This successor branch carries narrow integration source and evidence, with no AG integration edits or merge.

`meteor-contact-transaction.js` implements scene admission and retained contact transactions; `host-adapter.js` supplies actual host records and canonical policies. `build-atomic-patch.py` combines the preserved predecessor E08 increment with these host changes against **only** AG `de9f1626ecd02a16e2c44c6d28a6b4a15639f79a`, game blob `70cc5124345bae63e48aab3ef47124e458216164`. A different source blob fails before output. `e08-atomic.patch` is the generated baseline-relative host diff.

The adapter handles all crossed boss thresholds in one transaction, and complete ordinary/encounter child plans without capacity truncation. Physical pairs commit both live sides together. Factory, attach and retirement failures restore the parent, array and scene membership. Numeric barrage IDs remain numeric; deterministic descendant identities and root ancestry survive retries. Boss threshold geometry and offsets reuse the recovered DD07/DD04 proposal unchanged.

Sampled projectile, blast, pair and world contacts retain damage and pose. The bounded inbox processes eight groups per pump and does not block independent parents. Its retained overflow limit is 512 groups; rejected contacts remain on their original caller-owned carriers and are retried even after visual expiry or pair separation. Caller references clear on admission/reset. Pair episode records prune on retirement. Progression waits for queued and caller-retained work. This does not invent capacity or discard children: an externally fabricated saturated scene can remain blocked until capacity is actually freed.

Normal player projectile, stream/mega, AoE, dragon ram, physical pair, military and boss world contacts use the adapter. Rescue support also uses admission, with support-only terminal attribution. Existing military `onContact({projectile,point,velocity,isRocket,source})` remains authoritative when present. Player rewards, military source totals, guardian descendant ownership and boss completion are published after admission. No caller repeats legacy `fragmentMeteor`/`remove` after transaction retirement. Grounded slag behavior and actual falling gravity remain in the host; airborne fragment timeout removal is disabled. W17 still requires actual airborne threat drainage and the existing victory path.

Run from this Git checkout with Python and Node:

```powershell
python handoffs/dd04/e08-atomic/verify.py C:/temp/dd04-e08-review
```

The output is disposable and contains `game.js`, its baseline-relative patch, runtime module install directory `simulation/dd04`, exact AG policy modules used by tests, recovered E07 test fixture, logs and checksums. Git must contain the pinned AG and E07 objects (`git fetch origin de9f1626ecd02a16e2c44c6d28a6b4a15639f79a 60008d1a8b20ee521a8b79aedaf1e4547b8e1210`). No package installation is required.

For AG intake on a separate exact-baseline review checkout: run `git apply --check` on the generated patch, apply that host patch, and copy output `simulation/dd04` to `src/simulation/dd04`. Those module files are required in addition to the game.js patch. Reconcile individual hunks if AG has advanced; do not overwrite newer game.js. The canonical projectile damage and ordinary/encounter split modules are consumed, not replaced. The recovered policy dependency graph is installed under `dd04/recovered` to avoid export/path collisions.

Validation covers 34 new deterministic module/extracted-host tests, 30 unchanged recovered transaction/retry tests, and 13 original physical-pair tests against corrected **full E07 source**, plus syntax checks for both full hosts and the installed modules. The three AG orbital fire/breath, satellite deflection, and wind redirect source regions are byte-for-byte unchanged. Wrong-base rejection is executable. `verification.json` and `test-results.log` record the exact result.

Evidence uses controlled scene/world doubles and the real extracted host code, including W17 progression and grounded slag. No rendered browser, natural W1–17 campaign, measured natural finale drain duration, GPU/performance or release acceptance is claimed. Post-commit presentation exceptions are reported and never replay a contact; they can leave presentation incomplete. AG remains the sole integration writer. No canonical registry, DD06 source or protected refs were modified.
