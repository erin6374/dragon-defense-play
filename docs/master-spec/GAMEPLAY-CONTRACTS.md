# Gameplay contracts — v0.2.0
Source observations from Integration 11 at e924c3ab3e49c0111d6a380a65e46281f7fda815; [game.js](https://github.com/erin6374/dragon-defense-play/blob/e924c3ab3e49c0111d6a380a65e46281f7fda815/src/game.js), [fireball-balance](https://github.com/erin6374/dragon-defense-play/blob/e924c3ab3e49c0111d6a380a65e46281f7fda815/src/simulation/fireball-balance.js), [evacuation](https://github.com/erin6374/dragon-defense-play/blob/e924c3ab3e49c0111d6a380a65e46281f7fda815/src/simulation/evacuation-chapter.js). Not claimed current at later head. No runtime tests run. Distinguish requested behavior, observed behavior and unresolved tuning.

## Inputs (DD-004,008–010)
| Input | Source behavior | Acceptance |
|---|---|---|
| WASD/arrows | movement actions | hold/release, all map extremes |
| Space | fire on keydown | no repeat duplication/stuck hold |
| Left pointer | release before .27s fires; .27 to <.7s message hold longer; >=.7s gale if allowed | boundary fixtures and cooldown |
| Gale | .85s active, 4s cooldown | deflection, suppression and recovery |
| Right pointer / F | gas immediately and holding state; cooldown 1.15s | independent action, release/blur cancels |
| Gas | pose .65s; 38 sprites, life 10–14s; shared affected responder WeakSet; responder freeze 7 simulation seconds | no repeated stun from same cloud, cleanup |
| P / F3 | pause / profiler | no stale controls |
| Mobile | independent movement/fire touch pointers, pointer capture; gas pointerdown | real Android test pending |

Source game.js 3644–3691; 2123–2135. Powered fire may trigger on pointerdown before release. Window blur, pagehide and hidden document clear inputs/hold. Pointercancel global clears gas but not holdStart; mobile lost capture clears fire hold. Test pointer cancellation before claiming clean. Electrical stun (3016–3020, 3656–3674) lowers dragon toward y1.3; attacks blocked, taps subtract .22s, recovery lift 2.5. Ordinary collision must not repeatedly freeze or teleport; reconcile electrical exception explicitly. Lives initialized 3; hurtDragon grants 2.2s invulnerability after decrement; block/purple shield prevents loss. Not all movement tuning captured.

## Campaign (DD-002,003,022,036)
| Waves | Observed chapter |
|---|---|
| 1–2 | Flight Academy & Meteor Storm |
| 3–5 | Operation Skyfall: Mass Evacuation |
| 6–10 | The Dragon Hunt |
| 11–14 | Operation Dragon Strike |
| 15 | The Last Meteor |
Four boundaries after 2,5,10,14. Staging index groups 1–5,6–10,11–14,15 differ from narrative chapter IDs. Wave 3 evacuation starts, school shield elapsed+9999 (expiry lifecycle requires audit); evacuation module TOTAL_RUNS=6. Secondary escort timer 5.5 on waves 7,9,12,13. Wave 1 spawns initial meteor immediately, next timer 4.5; opening table counts 6,8,12,16, sizes 13.5,10,10,11. Wave 15 26 regular remaining plus boss spawn; verify whether bosses counted separately. Ordinary new-wave spawn timer easy 2s / finale .95s / others .7s; wave recovery 2.4 or 2.8s observed (do not confuse balance helper 4.5s). Wave 11–15 day phase .55, darkness .88; earlier day phase periodic, original wave6 night request not equivalent. Preserve original request schedule in archive and reconcile. NewWave wave>=6 invokes staged ignition/crater/crack when absent; conflicts with causal-only requirement. No silent normalization. Source lines 269–275,4727–4734,5058–5094.

## Fire / scoring / power source observations
- shoot guard: disabled dragon, sandbox meteor tool, stun, pause/inactive, cooldown. Cooldown precedence stream .038s > rapid .045 > easy .12 > mega .048 > blue .14 > wet .24 > ordinary .19. Projectile size wet1.3/mega3.6/stream1.8/blue2.6/ordinary1; speed 45/120/78/84/64 game units/s. Aim origin getBreathMouthWorld, target pointer; powered spread. Source 3773–3795. First-obstruction/AOE still needs actual collision validation.
- Source 700–707 school burn min(.0075, count*.0012)*dt in damage fraction: 0.12 percentage points/s per unsuppressed fire, cap .75 pp/s, HP round with minimum1 until complete loss. Neighborhood health at 2228–2230 is rounded 100*(1-mean parcel damage). Historic 1–2 pp/s neighborhood drain request is separate, aggregate policy unresolved.
- Observed scores: extinguish dragon fire +250 and block charge +8; gas responder +65; ambulance rescue +40; escort +150; saved parcel with damage<.05 +75 at new wave; certain meteor intercept path massive +500 else 100+10*wave; another path round((100+10*wave)*m.damage); combo 2/3/4+ adds 300/600/1200. These are different event paths, not additive universal rules. Audit attribution/double-awards and other score branches before parity. Source lines 694,1813,2123,3306,5078–5079,6421,6902–6905.
- registerIntercept increments count/streak; non-fragment non-grounded before wave15 adds charge 2.5 (rally6); hunter activates shield; blue power 16s, green 18s. Other powers not yet audited. Reset clears effects and sets lives3, HP100, score0; verify complete runtime. See lines 3837–3854,5096–5099.

## Pending decision records
C15 causal ignition vs scripted chapter damage; C16 temporary electrical incapacitation vs no freeze; C17 narrative chapter vs staging group; C18 neighborhood drain vs school fire cap; C19 opening threat schedule vs historical direction. All remain open. Define owner-approved fixture tables before modifying gameplay. T01, T02, T04, T05, T07 and T16 cover these behaviors; numerical/source observations are not proof of acceptance.
