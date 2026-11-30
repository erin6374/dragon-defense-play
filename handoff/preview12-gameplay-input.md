# Preview 12 — gameplay / Antigravity: input ownership batch

- Report session: 2026-11-30 02:22 EST (session start, not build time)
- Branch: `work/preview12-gameplay`; parent: `a892112322c3fb6821a1dac227114fd9bc056f69`
- Base build: 5.5.0-integration.11 / combined-preview.11-rc174-bsv21.1.69-park13-pilot; Antigravity RC174. Candidate is a workstream patch, not a release/version bump.
- Spec: v0.9.1 at def6dfa432c655b7270d5c0916b2213a01b0721f; DD-004, DD-008–010, T01 (input scope).
- Baseline reproduction: KeyD+ArrowRight then release KeyD wrongly stops right action.
- Implemented physical source ownership per action, touch cancellation without release attack, mouse/touch hold ownership, independent right-mouse/F gas release, and retained blur/hide/pagehide cleanup. No tuning, architecture, destruction, asset, or campaign progression changes.
- Focused fixtures: 13/13 passed via V8 execution of the exact candidate input module and extracted actual event handler source with mocked DOM/attack effects; runnable Node test in tests/preview12-input-contract.mjs. Native Node CLI, full game/browser, real Android, campaign playthrough, performance and exact-head CI NOT run or verified by this batch.
- New interface: input.press(action,source), input.release(action,source); existing keyDown/keyUp/isDown/clear remain. The pressed Set is retained for compatibility; gameplay no longer mutates it directly.
- No integration merge or deployment. No claim of release readiness. Next: focused actual-browser input smoke (mixed aliases, pointer cancellation, touch/mouse gas) followed by combat readability/campaign pacing in a separate batch. Confirm any later independent Antigravity archive/branch before integration.
