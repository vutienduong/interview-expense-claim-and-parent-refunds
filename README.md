# ClaimDesk — Huminetic interview MVP

Open `ClaimDesk-MVP.html` in a browser (works offline; optional localStorage for progress). The seven cases are from the supplied interview prompt; unspecified IDs, dates and ordinary verification checks are synthetic and visibly disclosed. Rules run in JavaScript. There is NO OCR, model call, actual user authentication, database, ERP or bank integration. Approval and bank roles are simulated. No actual PayNow alias, credential or bank-compatible export is collected or provided. The CSV is a simulation, never upload it to any bank.

## Demo
1. Run policy checks, select C-002 and C-006 to see why mismatched amounts/card purchases are blocked.
2. Select C-003 (supervisor's FX-adjusted limit insufficient); simulate centre manager approval. Select C-005 to supply missing date and approval; R-004 for trusted record verification and R-007 for approved entitlement without set-off. Confirm matches and reject C-002/C-006.
3. Explicitly simulate finance approval on eligible cases. Open Payment batch. Stage; then separately simulate checker confirmation. Export the non-bank CSV and review the local audit trail.
4. Reset clears the local fixture. Only one batch per demo reset. Local storage is not secure or tamper-proof.

## Source and verification
- engine.cjs: deterministic assessment, fixture data, approval binding and simulated batch.
- engine.test.cjs: Node test runner; run `node --test engine.test.cjs`.
- ClaimDesk-MVP.html: bundled engine and browser UI, no third-party packages or external requests.

The test suite exercises the sample decisions and policy boundaries. It does not establish a 95% production result. Production work needs real receipt extraction, identity and entitlements, case history, card feed, Business Central sandbox and an approved bank-specific export.

## Verification result
17 tests passed: 16 engine tests and 1 bundled UI event-handler smoke test in a lightweight DOM harness. Full Chromium rendering could not be verified: the local Chromium executable is unavailable, and cloud browser blocks file URLs. Open the HTML in your own browser to inspect visual layout.
