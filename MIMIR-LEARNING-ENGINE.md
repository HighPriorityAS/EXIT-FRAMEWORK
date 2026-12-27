# Mímir Learning Engine RC1 / Mission Transition 2.0
**Status: release candidate, no production deployment authorized.**

A provider-neutral learning layer over the existing Mission Transition course. Reuses the pinned PR #83 base (98ced1debb1ec20de18f04542ede5f7d019e3ac6) and keeps its 12 missions, 36 legacy lab cases and 24 prediction/transfer items. All learner-facing content remains Norwegian-first.

## Architecture
- `mimir-learning-engine.js`: reusable deterministic rule interpreter, typed enum controls, bounded state validation, prediction receipts, counterfactual recommendations and calibration logic. CommonJS and browser global; no dependencies or network.
- `mimir-mission-transition-program.js`: example program manifest, 12 simulations with 132 possible input combinations; each rule and outcome reachable. Rules are ordered, first-match; last rule is fallback. Inputs are synthetic discrete values. No dynamic evaluation of text, model calls, or real dispatch.
- `mimir-learning-ui.js`: reusable accessible DOM adapter, local per-program simulation storage, explicit recommendation action, adaptive advice based on latest prediction distinctness and confidence.
- `mission-transition.js`: existing course engine and log format; new simulation panel and optional export extension. Legacy v0.1 import preserves simulation history, while a v2 export validates both state shapes before import. Course reset requires confirmation and clears both. Simulation log retains up to 48 attempts per lesson; no automatic silent truncation.
- `tests/`: original course core and browser regression plus engine core and adaptive learning browser checks.
- `validate.py`: course assets included in existing manifest. Pull-request standard QA workflow does not deploy.

## Reuse for another program
Construct `{schema:"mimir.learning.program.v1", id, title, simulations:[...]}`. Each simulation defines stable id, title, synthetic scenario, one question, 1–5 controls, 2–8 possible outcomes, and explicit ordered rules with conditions, observation, explanation and optional numeric metrics. `create(program)` validates author content including exhaustive reachable conditions; `evaluate(id, inputs)` returns deterministic consequence. `record(state, id, inputs, prediction, confidence)` records a prediction and derives result, never accepting an imported result at face value. `suggest(id, state, gear)` recommends a single counterfactual change without disclosing the answer. Connect `MimirLearningUI.makeController(engine, storage)` to a dedicated container and provide lesson id, learner-selected gear and progress callback.

## Pedagogical design
Predict → choose controls → run → explain observed result → change one variable → retry → transfer. Wrong high-confidence predictions prompt recalibration, repetition of identical inputs does not create new evidence, varied correct outcomes prompt transfer. Low capacity stays low; no permission or risk threshold is relaxed by adaptive advice. A suggested next action is optional. Fixed responses and self-reports are learning evidence, not an accredited competence judgement. Aerospace Clearance is a synthetic integrated mission and not a real certificate or authorization.

## Privacy, portability and cost
No model, telemetry, remote storage, email, account or sync in the course. State stays on the device if browser storage works; storage is not encrypted by course code. Use ONLY synthetic situations and non-sensitive learning notes. Manual JSON export includes the original log plus optional `mimirLearning` extension (recomputed outcomes, not signed evidence). Legacy import keeps the simulation log; invalid extension is rejected before replacing either in-memory state. Storage on file:// may vary, and failure is shown. Explicit export before clearing or changing devices. Course use is not consent for HAS research. No live action/approval is performed. Static free tool; no model charges.

## Acceptance gates
1. All 12 simulations have nontrivial input-to-consequence rules with exhaustive coverage.
2. Original 12 learning loops, 36 cases and existing learner log preserved.
3. Core checks validate calibration, repeats, outcome tampering, authorization boundaries and numeric time.
4. Real Chromium at 390/768/1440 must pass controls, prediction gate, focus, basic layout, adaptive recommendations, storage, export/import and prior course flow. It does not qualify real mobile hardware or actual learner outcomes.
5. Full end-to-end journey on 390/768/1440: home → Mission Plan → all 12 lessons, 36 lab cases, 24 simulation attempts, complete learning ledger, reload, cancel/reset and fresh-profile JSON import; corrupted local logs are preserved until explicit replacement and failed persistence is disclosed.
6. The RC1 pull request targets main and includes the earlier PR #83 changes, which remain in their own draft. Do not merge both independently. Merge/publish separately after explicit approval.
