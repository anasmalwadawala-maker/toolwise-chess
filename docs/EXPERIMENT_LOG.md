# Experiment Log

This file is the lightweight, evidence-first improvement ledger for this project. It adapts the controlled experiment loop popularized by Karpathy's autoresearch; it does not require paid APIs, GPU training, or autonomous production changes.

## Rules

1. Start with one narrow, user-visible hypothesis.
2. Record the baseline before changing anything. If a baseline cannot be measured, mark it unknown rather than inventing one.
3. Change one meaningful variable at a time on an isolated branch.
4. Define a fixed test set and pass/fail criteria before the experiment.
5. Run the same checks before and after. Record environment, commit, commands, results, and limitations.
6. Keep a change only when it improves the target without regressing safety, correctness, accessibility, privacy, licensing, or performance.
7. Revert or close experiments that fail, are inconclusive, or add complexity without measurable benefit.
8. Never use private user data as test material. Use synthetic or properly licensed samples.
9. No paid services, spending, production deployment, merging, publishing, destructive changes, or credential changes without the owner's separate approval.

## Experiment record

Copy this section for each experiment.

### EXP-YYYY-MM-DD-NN — short title
- **Hypothesis:**
- **User problem:**
- **Baseline commit:**
- **Baseline measurement:**
- **Single variable changed:**
- **Fixed test set / commands:**
- **Acceptance criteria:**
- **Before results:**
- **After results:**
- **Regression checks:**
- **Decision:** keep / revert / inconclusive
- **Evidence (commit, CI run, screenshots/logs):**
- **Known limitations:**
- **Reviewer / date:**

## Decision standard

A successful build alone is not proof of product improvement. Prefer repeatable measurements and regression tests. If results are noisy or the sample is too small, label the result inconclusive and gather better evidence rather than claiming success.

## Project measurement set

- Use deterministic test positions and scripted multiplayer sessions.
- Track legal-move acceptance/rejection, turn enforcement, duplicate-message handling, room creation/join races, reconnect recovery, and stale socket behavior.
- Record test/build results and exact Worker/browser runtime conditions.
- Test origin allowlists, WebSocket upgrade checks, ticket expiry, rate limits, and abuse controls.
- No public/competitive launch until the existing security and real two-device verification gates pass.
