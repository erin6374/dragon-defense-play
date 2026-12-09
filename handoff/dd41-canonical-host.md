# DD41 canonical host intake
Exact DD04 health contract b6935f8794603f82cd91d609f8d4f6336a24d95c; successor 2a5160b59075ba67d2f36865741c668ff36bb112 reported. DD03 owns host edits.

Import canonicalPauloSignals from './dragon/paulo-presentation.js'. In existing normal pauloPoseDriver.update signal object replace legacy health:dragonLives,healthMax:3 with ...canonicalPauloSignals({dragonHealth,dragonLives,dragonRegenDelay}), preserving existing movement fields. If movement fields absent add horizontalVelocity:dragonVelX,verticalVelocity:dragonVelY,steer:move,boosting:isBoosting. Never read health by decrementing lives alone.

In existing GP01 defeatAftermath.pending branch, AFTER paused return and BEFORE done/results return, add:
```js
pauloPoseDriver?.update(dt,{...canonicalPauloSignals({dragonHealth,dragonLives,dragonRegenDelay,defeatReason:defeatAftermath.snapshot.reason}),active:false,facing});
```
Preserve canonical parent fall/rotation, step, pause and result ordering. Do not trigger collapse on school defeat. Do not add simulation updates. DD06 may pass unique canonical impactId only for admitted dragon contact; do not pass shield/background impacts. No new damage authority. Reset existing driver on retry. Selective intake rig/driver/presentation files plus tests. Verify exact context on current host, do not overwrite game.js.
