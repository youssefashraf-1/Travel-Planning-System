# Final evaluation data

Scripts for the Seed List in `SP1_Final_Evaluation_Student_Pack.xlsx`. They
run the real backend inside the script and create every row through the
API, so validation, bookings and Stripe payments work exactly as they will
during the evaluation. Run them from `backend/`; they use `backend/.env`
(MongoDB Atlas, Stripe test key, FX key).

| Command | What it does |
| --- | --- |
| `npm run seed:evaluation -- --date 2026-12-20` | Removes any earlier evaluation data, then seeds every row for evaluation date D. Takes about a minute. |
| `npm run evaluation:reapply` | Right before the slot: re-locks U4, makes a fresh 10-minute hold on F5 (HOLD-F5), and marks U2's open sessions inactive for 31 minutes (S1). |
| `npm run evaluation:check` | Read-only. Prints every Seed ID with ✓ or ✗: the "Ready?" column. |
| `npm run evaluation:reset` | After the evaluation: removes all evaluation data. Add `-- --date D` to seed it again for D. |

The seed writes `backend/evaluation/accounts.local.md` (gitignored): every
account, the password, the record ids, F7's local and UTC times and the
EMPTY search route. Give the evaluator the accounts list from it.

## What is created

- **Accounts:** A1 (admin), U1-U7, M1-M5 as listed, plus M6 (H4's hotel
  moderator) and ten community travelers C1-C10. The community travelers
  write the RV1 reviews, the P4-P13 posts, the likes and comments behind
  the scores and the reports, since the Seed List asks for different users.
  All use the password `Eval2026pass` (or `EVAL_PASSWORD` from `.env`),
  except C10, whose password the admin reset for LOG1.
- **Payments:** every confirmed booking is paid with a real Stripe test
  PaymentIntent (card `pm_card_visa`). FB2 and HB6 are real cancellations
  with Stripe refunds (STR). FB7 and HB3 are expired holds whose
  PaymentIntents Stripe cancelled.
- **Past records:** FB6, HB1 and the RV1 stays are booked and paid
  normally, then moved into the past in the database (F6 becomes Departed,
  the stays become Completed), because the API cannot book past dates.
- **Fallback refunds:** on day D, cancelling FB3 refunds 500 EGP and HB4
  refunds 450 EGP (the 3-day 50% tier). Run the seed with the real
  evaluation date so these amounts are right.
- **Bonus data:** F4ALT is F4's route and cabins one day later, for the
  flight-change bonus (BON-CHG). Itinerary I2 is attached to post P2.
- **Test files:** `files/` has valid.jpg, valid.png, doc.pdf, logo.png and
  photo-1 to photo-6.jpg. big.jpg (> 5 MB) is generated on the first seed.

## Luxor

The Seed List uses Luxor (F1/F2 CAI-LXR, I1, H4), but the official
reference sheet has no Luxor city or LXR airport. By default the seed adds
city `luxor` and airport `LXR` (Africa/Cairo) and says so in the account
sheet; `evaluation:reset` removes them again. To use only official data,
add `--no-luxor`: Dubai (DXB) then takes Luxor's place. Ask the TA which
they prefer before the evaluation.

## On the day

1. A day or two before: `npm run seed:evaluation -- --date <D>`, then
   `npm run evaluation:check`.
2. Start the app (VS Code task **Run whole project**) and
   `stripe listen --forward-to localhost:3000/api/payments/webhook`.
   If it prints a new `whsec_…`, put it in `STRIPE_WEBHOOK_SECRET` in
   `backend/.env` and restart the backend.
3. Sign in to one browser per role: U1 (traveler), A1 (admin), M1 (airline
   moderator) and M3 (hotel moderator). Sign in as U2 in a separate browser
   for S1.
4. Open Swagger (http://localhost:3000/api/docs), the Stripe test
   dashboard (Transactions) and Atlas Data Explorer
   (`travel_planning_system`).
5. Right before the slot: `npm run evaluation:reapply`, then
   `npm run evaluation:check` should show every row ✓.
6. FX failure (FXF): put `FXRATES_API_URL=https://invalid.example` in
   `backend/.env`, restart the backend and run
   `npm run evaluation:reapply -- --stale-fx`. The next budget summary then
   uses the cached rates and says they are stale. Remove the line afterwards.
7. Afterwards: `npm run evaluation:reset`.

Do not cancel FB1 or HB2, and do not deactivate U1: other scenarios need
them.
