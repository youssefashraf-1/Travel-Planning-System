# Phase 20 itineraries, budgeting and sharing verification

Tested on 9 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database), with two verified test travelers.

**Layout decision (manual design pause):** the trip editor follows the Atlas styles. A route summary with city groups and the hotel/flight launch links comes first. Days are grouped under each city heading, with each day card holding its notes, activities, daily budgets and intercity transport. The budget panel sits beside the days on desktop and above them on phones. Please review against the Figma My Trips and Trip Planner frames.

| Requirement | Check | Observed result |
|---|---|---|
| ITN-01 | Create | "Cairo and Dubai test trip", Egypt + United Arab Emirates, starting 2027-01-10; created as Private. Title limited to 100 characters; at least one official country required. |
| ITN-03 | My trips | Listed by most recent change with title, countries, start date, day count and visibility; edit and confirmed delete ("Delete “My copy of Cairo and Dubai”?"). |
| ITN-05 | Days | Added Cairo, Cairo, Dubai, Cairo from the trip's official cities; dates followed the start date. |
| ITN-08 | Move days | Moving day 4 (Cairo) earlier renumbered and redated the days and merged groups into Cairo 3 days + Dubai 1 day. |
| ITN-07, ITN-09 | Delete days, groups | Deleting a day renumbered the rest; consecutive same-city days show as one group with its day count. |
| ITN-10, ITN-12 | Activities | Added "Egyptian Museum" at 10:30 costing €20 with a description; uploaded a PNG that displayed from `/uploads/...`; a text file was refused ("Use a JPG or PNG image."). |
| ITN-14, ITN-16 | Budgets | Food EGP 300 on day 1 and a Cairo → Dubai flight EGP 5,000 on day 4. |
| ITN-17, ITN-18 | Totals and currency | EGP 6,477.11 = 300 food + 1,177.11 activities (the €20 converted) + 5,000 intercity transport, so each counted once; in USD $119.78. The rate date (2026-12-09) is shown, with a note when cached rates are used. Booking prices stay in EGP. |
| ITN-20, ITN-21 | Sharing and search | After Make public, a guest found the trip by "Dubai" and opened the read-only page with author, route, activities and estimated budget. |
| ITN-21 | Clone | As a guest, Clone sent the user to sign in, then back. Traveler 2's clone was Private and credited "Based on a trip by Phase Eighteen 1". Renaming the clone and deleting days left the original unchanged (still 4 days). |
| ITN-20 | Making private | After traveler 1 made the original private, its public page returned 404, search found 0, the owner still opened it, and traveler 2 got "Itinerary not found." The clone kept its credit. |
| ITN-25 | Hotel launch | Cairo group → `/hotels?where=city:cairo&checkIn=2027-01-10&checkOut=2027-01-11`; Dubai → check-in 2027-01-11, check-out 2027-01-12 (day after the group's last date). |
| ITN-26 | Flight launch | Choosing LHR opened a round trip LHR → CAI on 2027-01-10, returning 2027-01-11 (the trip's first and last dates), with the search form pre-filled. |

Checks: frontend `typecheck` and `build` pass. No backend changes in this phase.

Not done here: author pages (`/authors/<id>`, linked from the credit) arrive with Phase 21.
