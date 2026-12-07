# Phase 16 flight search verification

Verification used NestJS and a disposable local MongoDB database. Nile Air NA916 was added there as an overnight Cairo to London fixture for this check.

| Check | Observed result |
|---|---|
| Fare boundaries | With both bounds at EGP 12,750.25, the matching overnight flight appeared. Setting both to EGP 12,750.26 produced no results. Setting minimum greater than maximum showed a validation error. |
| Sort options | Price and duration placed NA916 first. Departure time placed the earlier NA201 first. |
| Search state | Returning from details retained airport choices, date, cabin, all passenger counts, fare bounds and sort. Opening the selected return flight and coming back retained both legs. |
| Calendar dates | An impossible date showed a validation error. An overnight arrival displayed its own local date explicitly. |
| Swagger comparison | Executed GET /api/flights/{id} for NA916 in Swagger and matched the live response against the website. The flight departs Cairo on 21 Dec at 23:00 and arrives at Heathrow on 22 Dec at 02:10. Duration is 5h 10m. Economy is EGP 12,750.25, with 48 seats and one 23 kg bag included. Extra bags are EGP 750 each, up to two per passenger. Refund tiers were 100% at 14 days and 50% at 3 days. |
| Build and API regression | Production frontend build and TypeScript check passed. All 18 tests in the flight-search and airlines-airports API suites passed. |

The layout keeps the departure and arrival dates beside the times, so the overnight change is visible without calculating offsets. A separate, independent teammate usability test is still open.
