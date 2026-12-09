# Phase 22 moderator dashboards verification

Tested on 9 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database). A test administrator (with a generated test password, not the real admin) created one airline moderator for Nile Air and one hotel moderator for Nile View Hotel; each changed the temporary password on first login.

## Airline moderator (`/manage/airline`)

| Requirement | Check | Observed result |
|---|---|---|
| FLT-01 | Profile and logo | Name and code editable; a PNG logo uploaded and displayed from `/uploads/airlines/...` (replace and remove available). |
| FLT-08 | Baggage pricing | Saved EGP 800 per extra bag, up to 3 per passenger. |
| FLT-09 | Cancellation tiers | Two tiers with the same day threshold showed "Each day threshold can be used once." |
| FLT-03 | Create flight | NA777 CAI → DXB, 2027-02-01 09:00 Cairo time → 14:30 Dubai time. Same airports, a past departure and a duplicate number on the same local date were refused. |
| FLT-04 | Cabins | Economy EGP 8,000 × 100 seats, 1 × 23 kg; the class list then omitted Economy (unique classes). NA777 appeared in public search. |
| FLT-05 | Safe edits | NA201 (23 Dec, 4 economy seats taken): seats below 4 were blocked in the form and the backend answered 409 "Seat count cannot be below seats already booked or held." Airports were locked because seats are booked. |
| FLT-07 | Statuses | Scheduled, Departed and Cancelled tabs; only scheduled flights show edit forms. |
| FLT-29 | Bookings and CSV | NA201 listed 4 bookings (references, statuses, cabin, seats, passenger names); the CSV export returned the same rows with no passport numbers or birth dates. |
| FLT-06 | Cancel flight | After confirmation: "3 bookings cancelled, 0 holds released, 3 refunds sent to Stripe." The round trip UBXXD5 was cancelled with a 100% refund (EGP 56,000) and a notification; its return-leg seats were released; NA201 left search. |
| ACC-14 | Ownership | Another airline's flight list returned 403. A hotel moderator opening `/manage/airline` was sent to their own home. |

## Hotel moderator (`/manage/hotel`)

| Requirement | Check | Observed result |
|---|---|---|
| HTL-01 | Profile and photos | Added "Gym" to the amenities ("Profile saved."); a PNG photo uploaded and displayed. |
| HTL-09, HTL-10 | Policies | Duplicate tier thresholds refused; check-in/out times in hotel time. |
| HTL-03 | Rooms | A duplicate room number "101" was refused; room 410 (Suite, 2 beds, sleeps 3, EGP 3,500) was added. |
| HTL-04 to HTL-06 | Availability | Room 410 got a bookable range (1 Jan – 1 Mar 2027) and blocked nights (10–11 Jan); deactivated (shown Inactive) and reactivated. |
| HTL-06 | Deletion | Deleting room 204 (reserved before) was refused: "Only a room that was never reserved can be deleted." The never-reserved room 410 was deleted. |
| HTL-05 | Price changes | Room 204's price changed to EGP 2,800; the earlier reservation LJMLNP kept EGP 2,500, and a new stay was priced at 2 × EGP 2,800. |
| HTL-08 | Room calendar | 21–31 Dec: room 204 showed NJ6JNF on 24–25 Dec, room 305 showed Blocked on 27 Dec, others Available. |
| HTL-22 | Reservations | Listed the expired, cancelled (9LAL5L) and completed (LJMLNP) reservations with guest, stay, rooms, total and status. |
| ACC-14 | Ownership | Another hotel's rooms and reservations returned 403. |

Checks: frontend `typecheck` and `build` pass; backend lint, unit tests (238) and all 24 e2e suites (322) pass. The access matrix gained `GET /api/airlines/{id}/flights` and `/flights/{flightId}` (401 for guests).

**Fixed while testing:** the flight and airline endpoints answer with `_id`, so the pages now read it explicitly.
