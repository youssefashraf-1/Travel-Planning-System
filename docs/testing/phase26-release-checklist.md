# Phase 26 release checklist

Prepared on 10 December 2026. The documentation steps are done on `develop`. The release and submission steps wait for the team's go-ahead.

## Done

| Item | Result |
|---|---|
| README | Covers Node and npm versions, every backend and frontend setting, database seeding, roles, backend and website start commands, Stripe test mode and webhooks, exchange rates, the demo walkthrough (website and Swagger), test commands and links to every test note. |
| Rendering decisions | The [frontend README](../../frontend/README.md#rendering-plan) table matches the built app: search and public pages are rendered fresh on the server; private pages load their data in the browser and are never cached. |
| Example settings | `backend/.env.example` and `frontend/.env.example` hold only blanks or local defaults. |
| Tracked credentials | No `.env`, key or credential file is tracked. A scan of the full Git history found no Stripe keys, webhook secrets or Atlas connection strings. |
| `AI_PROMPTS.txt` | One entry per material piece of work, from 5 November to 10 December, with the date, contributor, requirement IDs and how the output was used. |
| GitHub history | PRs #1–#49 are all merged. Each came from a focused `feature/<REQ-ID>-…`, `fix/…`, `test/…` or `docs/…` branch, and each title names its requirement IDs or phase. Contributors: youssefashraf-1, MohamedElShabrawy, dodoMKE, omar-abdelhadi, kareemamursy2007, omarwael16004383, ahmedsalahh06, hamzamohamed-tech. |

## Waiting for the go-ahead

1. **Release:** open a PR from `develop` into `main`, merge it, and record the release commit hash here.
2. **Final checks on that exact commit:**
   - backend `npm run build`, lint, unit tests and API tests on a disposable database;
   - frontend `npm run typecheck` and `npm run build`;
   - a short browser smoke test: guest search, traveler payment and refund, a moderator dashboard and the admin dashboard.
3. **Links:** open the repository link the evaluator will use. The repository is private, so the owner must make it public or add the TAs.
4. **Archive (if required):** `git archive --format=zip -o Travel-Planning-System.zip <release-commit>`. It contains only tracked files, so no `.env`, `node_modules`, `.next` or `uploads`. Check its contents before submitting.
5. **Submission:** the team leader submits the verified release before the cutoff and saves the confirmation.

## Manual pauses for the team

- **Rehearse the final demo:**
  - guest search;
  - traveler payment and refund;
  - trip sharing;
  - moderation;
  - both moderator dashboards.
- **Confirm the course details:** the official submission link, the exact cutoff (11 December 2026) and the required files.
- **Check the workbook:**
  - the four mandatory IDs that the code never names (see the [requirement matrix](phase24-requirements-matrix.md));
  - whether suspending an author should hide their posts;
  - which bonuses to claim.
