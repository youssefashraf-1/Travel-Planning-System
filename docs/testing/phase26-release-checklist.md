# Phase 26 release checklist

## Release candidate

- [x] Document setup, demo data, roles, Stripe sandbox, exchange rates, rendering choices and test commands in the README.
- [x] Include example environment files and log material AI assistance in `AI_PROMPTS.txt`.
- [x] Reconcile the requirement matrix with the 104 mandatory workbook IDs. Nine IDs were absent from the previous matrix and five additional checks are now listed separately.
- [x] Improve field-level messages for native form constraints and cross-field search and post validation.
- [x] Preserve the completed hotel review action through sign-in and add a keyboard link to skip to the main content.
- [ ] Release the tested code through `main` and record the verified SHA with the submission archive.
- [ ] Verify builds, automated tests and browser smoke checks for the release.
- [ ] Confirm the course submission form, required files and evaluation access. Submit the archive and save the receipt.

## Release verification scope

Run backend build, lint, unit and API tests on a disposable replica set, then run the frontend build and type check. Smoke-test search, sign-in and booking from the website, and open the staff dashboards. See [Phase 18 checkout verification](phase18-checkout-verification.md) for the earlier Stripe sandbox payment and refund evidence. Repeat browser checks on the release where credentials and fixtures are available.

The [integration report](phase24-integration-verification.md) carries forward checks for no-results states, privacy and cache headers, responsive layout, keyboard controls and styling. The [requirements matrix](phase24-requirements-matrix.md) distinguishes representative checks of cross-cutting UI rules from individual API checks.
