# Phase 24 requirement matrix

Reconciled on 11 December 2026 against the project’s 104 mandatory workbook rows. The first table covers those IDs. Additional checks and optional features are listed separately. The status and evidence columns record the checks performed.

Columns: **Role** is who the backend guards let call it (Guest needs no sign-in; the Stripe webhook also shows as Guest); **Expected** is the API's documented behaviour; **Pages** are the frontend routes that implement it; **Automated** lists the backend tests that cover it; **Browser evidence** lists the phase verification notes with observed results.

## Mandatory requirements

| ID | Role | Expected | Pages | Automated | Browser evidence | Status |
|---|---|---|---|---|---|---|
| ACC-01 | Guest | Register a traveler account | — | auth.e2e-spec.ts, auth.service.spec.ts, register.dto.spec.ts | — | Pass |
| ACC-04 | Guest, Signed-in user | Log in; Get the signed-in account | — | auth.service.spec.ts, login.e2e-spec.ts | phase23-admin-verification.md | Pass |
| ACC-05 | Guest | Log in | — | auth.service.spec.ts, login.e2e-spec.ts | — | Pass |
| ACC-06 | Guest | Log out | — | auth.service.spec.ts, session.e2e-spec.ts | — | Pass |
| ACC-07a | Admin | Reset a password to a temporary one | `/admin` | account-security.e2e-spec.ts, admin-accounts.service.spec.ts, jwt-auth.guard.spec.ts | phase23-admin-verification.md | Pass |
| ACC-08 | Signed-in user | Change my password | — | account-security.e2e-spec.ts, auth.service.spec.ts | — | Pass |
| ACC-09 | Signed-in user | Edit my profile | — | profile.e2e-spec.ts, update-profile.dto.spec.ts, users.service.spec.ts | — | Pass |
| ACC-10 | Guest, Traveler | Sign in and return to the original booking, stay review or post | `/continue/[action]`, `/login`, `/community/new` | — | [Release checks](phase26-release-checklist.md) | Pass |
| ACC-11 | Signed-in user | View my profile | — | access.spec.ts, authorization.e2e-spec.ts, profile.e2e-spec.ts | — | Pass |
| ACC-12 | Signed-in user | Deactivate my account | `/admin` | account-deactivation.service.spec.ts, account-security.e2e-spec.ts, hotels.e2e-spec.ts, itineraries.e2e-spec.ts | phase23-admin-verification.md | Pass |
| ACC-13 | Admin | Create an airline or hotel moderator | `/admin` | account-security.e2e-spec.ts, admin-accounts.service.spec.ts | phase23-admin-verification.md | Pass |
| ACC-14 | Admin | List all accounts | `/admin` | account-security.e2e-spec.ts, admin-accounts.service.spec.ts | phase22-moderator-verification.md, phase23-admin-verification.md | Pass |
| ACC-15 | Admin | Suspend a user or moderator; Reactivate a suspended user or moderator | `/admin` | account-security.e2e-spec.ts, admin-accounts.service.spec.ts | phase23-admin-verification.md | Pass |
| ACC-16 | Admin | Suspend a user or moderator; Reactivate a suspended user or moderator | `/admin` | account-security.e2e-spec.ts, admin-accounts.service.spec.ts | phase23-admin-verification.md | Pass |
| ACC-17 | Admin | Read all flight and hotel bookings | `/admin` | — | phase23-admin-verification.md | Pass |
| ACC-18 | — | See browser evidence | — | account-security.e2e-spec.ts | — | Pass |
| ACC-19 | Guest, Signed-in user | Renew the session; Get the signed-in account | — | auth.service.spec.ts, profile.e2e-spec.ts, session.e2e-spec.ts | — | Pass |
| BLG-01 | Signed-in user | Create a draft or published post | `/community` | — | phase21-community-verification.md | Pass |
| BLG-02 | Guest | Read published-post comments chronologically; Browse published posts | `/community`, `/community/posts/[id]` | — | phase21-community-verification.md | Pass |
| BLG-03 | Signed-in user | List my posts, including drafts; Read my post, including a draft | `/community/mine` | — | phase21-community-verification.md | Pass |
| BLG-04 | Signed-in user | Read my post, including a draft; Edit my post or change draft/published status | `/community`, `/community/mine` | — | phase21-community-verification.md | Pass |
| BLG-05 | Guest, Signed-in user | Read published-post comments chronologically; Comment on a published post | `/community/posts/[id]` | — | phase21-community-verification.md | Pass |
| BLG-06 | Signed-in user | Whether I like a published post; Like a published post once | `/community/posts/[id]` | — | phase21-community-verification.md | Pass |
| BLG-07 | Signed-in user | Read my own comments, including hidden ones; Edit my comment | `/community/posts/[id]` | — | phase21-community-verification.md | Pass |
| BLG-08 | Guest, Signed-in user | Edit my post or change draft/published status; Published posts with a tag | `/community` | — | phase21-community-verification.md | Pass |
| BLG-09 | Guest | Search published posts | `/community` | — | phase21-community-verification.md | Pass |
| BLG-10 | Signed-in user | Attach a post image; Remove my post image | `/community` | — | phase21-community-verification.md | Pass |
| BLG-12 | Guest | Public author page | `/authors/[id]` | — | phase21-community-verification.md | Pass |
| FLT-01 | Admin, Guest, Moderator | Create an airline; View an airline | `/manage/airline` | airlines-airports.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-02 | Guest | Retrieve the read-only airport list | — | airlines-airports.e2e-spec.ts | — | Pass |
| FLT-03 | Moderator | Create a flight for your assigned airline | `/manage/airline` | flights.e2e-spec.ts, local-date-time.spec.ts | phase22-moderator-verification.md | Pass |
| FLT-04 | Moderator | Add a cabin to your scheduled flight; Edit a cabin and capacity safely | `/manage/airline/flights/[id]` | flights.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-05 | Moderator | Edit your scheduled flight; Edit a cabin and capacity safely | `/manage/airline/flights/[id]` | flight-management.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-06 | Moderator | Cancel your flight after confirmation | — | flight-management.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-08 | Moderator | Set extra baggage pricing and limits | `/manage/airline` | airlines-airports.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-09 | Moderator | Set cancellation refund tiers | `/manage/airline` | airlines-airports.e2e-spec.ts, flight-booking-rules.spec.ts | phase22-moderator-verification.md | Pass |
| FLT-11 | Guest | Search one-way or round-trip flights | — | flight-search.e2e-spec.ts | — | Pass |
| FLT-12 | Guest | Search one-way or round-trip flights | — | flight-bookings.e2e-spec.ts, flight-search.e2e-spec.ts | — | Pass |
| FLT-15 | Guest | Search one-way or round-trip flights | — | flight-search.e2e-spec.ts | — | Pass |
| FLT-17 | Guest | View flight details | — | flight-search.e2e-spec.ts | — | Pass |
| FLT-19 | Traveler | Price a booking and show its summary | — | flight-bookings.e2e-spec.ts | — | Pass |
| FLT-21 | Traveler | Price a booking and show its summary | — | flight-bookings.e2e-spec.ts | — | Pass |
| FLT-22 | Traveler | Hold the seats for 10 minutes | `/flight-bookings/[id]` | flight-bookings.e2e-spec.ts | phase18-checkout-verification.md | Pass |
| FLT-23 | Traveler | Download my e-ticket as a PDF | `/flight-bookings/[id]` | flight-bookings.e2e-spec.ts | phase18-checkout-verification.md | Pass |
| FLT-25 | Traveler | My flight bookings; One of my flight bookings | `/bookings/flights`, `/flight-bookings/[id]` | flight-bookings.e2e-spec.ts | phase18-checkout-verification.md | Pass |
| FLT-26 | Traveler | Cancel my confirmed booking | `/flight-bookings/[id]` | flight-bookings.e2e-spec.ts | phase18-checkout-verification.md | Pass |
| FLT-29 | Moderator | View your flight bookings and remaining seats; Export your flight passenger list as CSV | — | flight-management.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| FLT-30 | Guest, Moderator | Create a flight for your assigned airline; Add a cabin to your scheduled flight | — | flight-status.service.spec.ts, flights.e2e-spec.ts | — | Pass |
| GEN-01 | Signed-in user | My notifications; My unread notification count | `/flight-bookings/[id]`, `/notifications`, `shared component` | — | phase18-checkout-verification.md, phase23-admin-verification.md | Pass |
| GEN-02 | All roles | Show validation at the affected field | Shared native constraint feedback, search, registration, flight booking and post editor | DTO validation tests | [Release checks](phase26-release-checklist.md) | Sampled |
| GEN-03 | Admin, Signed-in user | Delete my comment after confirmation; Delete content directly | `shared component` | — | phase24-integration-verification.md | Pass |
| GEN-04 | All roles | Show friendly empty states with a recovery action where applicable | Flights, Hotels, My bookings, My trips, Community and staff lists | — | [Integration checks](phase24-integration-verification.md) | Pass |
| GEN-05 | — | See browser evidence | — | — | phase18-checkout-verification.md, phase19-hotel-verification.md | Pass |
| GEN-06 | Guest | View flight details | — | local-date-time.spec.ts | — | Pass |
| GEN-07 | Admin, Guest | Read administrator audit history; Official countries | `/admin` | api-boundaries.e2e-spec.ts | phase19-hotel-verification.md, phase23-admin-verification.md | Pass |
| GEN-08 | Admin, Moderator, Signed-in user, Traveler | Upload a hotel photo; Remove a hotel photo | — | itineraries.e2e-spec.ts, itinerary-rules.spec.ts | — | Pass |
| GEN-09 | Signed-in user | Report visible content once | `/admin`, `shared component` | — | phase21-community-verification.md, phase23-admin-verification.md | Pass |
| GEN-10 | Admin, Signed-in user | Read my own comments, including hidden ones; Read my content, including hidden items | `/admin` | itineraries.e2e-spec.ts | phase21-community-verification.md, phase23-admin-verification.md | Pass |
| GEN-11 | — | See browser evidence | — | hotels.e2e-spec.ts | — | Pass |
| GEN-12 | Setup | Seed airports, cities, countries and currencies | `npm run seed:reference` | reference-data.e2e-spec.ts | [Release checks](phase26-release-checklist.md) | Pass |
| GEN-13 | All roles | Enforce validation, business rules and authorization in NestJS and store salted hashes | API | authorization.e2e-spec.ts, account-security.e2e-spec.ts, api-boundaries.e2e-spec.ts | [Integration checks](phase24-integration-verification.md) | Pass |
| GEN-14 | All roles | Group navigation, support keyboard bypass and preserve unrelated data | Header, tabs, dialogs, search and account actions | — | [Integration checks](phase24-integration-verification.md), [release checks](phase26-release-checklist.md) | Sampled |
| GEN-15 | All roles | Keep the main actions visible and understandable | Search, booking, account and moderation pages | — | [Integration checks](phase24-integration-verification.md) | Sampled |
| GEN-16 | All roles | Show loading, success, error and recovery states at supported widths | Search, checkout, account, trips and dashboards | — | [Integration checks](phase24-integration-verification.md) | Sampled |
| GEN-17 | All roles | Use consistent typography, layout, controls and navigation | Atlas global styles and shared forms, buttons, pagination and tables | — | [Integration checks](phase24-integration-verification.md) | Sampled |
| HTL-01 | Admin | Create a hotel profile; Upload a hotel photo | `/manage/hotel` | hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-02 | Guest | Hotel details | — | hotels.e2e-spec.ts | — | Pass |
| HTL-03 | Admin | Add a room | `/manage/hotel` | hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-04 | Admin | Add a bookable date range | — | — | phase22-moderator-verification.md, phase24-integration-verification.md | Pass |
| HTL-05 | Admin | Edit or deactivate a room; Replace bookable or blocked ranges | — | — | phase22-moderator-verification.md | Pass |
| HTL-06 | Admin | Edit or deactivate a room; Delete a room that was never reserved | — | — | phase22-moderator-verification.md, phase24-integration-verification.md | Pass |
| HTL-08 | — | See browser evidence | `/manage/hotel` | hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-09 | Admin | Set check-in/out times and cancellation tiers | `/manage/hotel` | hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-10 | Admin | Set check-in/out times and cancellation tiers | `/manage/hotel` | hotel-booking-rules.spec.ts, hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-11 | Guest | Search hotels | `/hotels` | hotel-booking-rules.spec.ts, hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-12 | Guest | Search hotels | `/hotels` | hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-15 | Guest | Rooms free for a stay | `/continue/[action]`, `/hotels/[id]` | hotels.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-16 | Traveler | Reserve rooms and hold them for 10 minutes | — | hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-17 | — | See browser evidence | — | hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-18 | Traveler | Reserve rooms and hold them for 10 minutes | `/continue/[action]`, `/hotel-bookings/[id]` | hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-20 | Traveler | My hotel reservations; One of my hotel reservations | `/bookings/hotels` | hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-21 | Traveler | Cancel my confirmed reservation | `/hotel-bookings/[id]` | hotel-booking-rules.spec.ts, hotel-bookings.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-22 | — | See browser evidence | `/manage/hotel` | hotels.e2e-spec.ts | phase22-moderator-verification.md | Pass |
| HTL-23 | Signed-in user, Traveler | Rate and review a completed stay; Edit my review | `/continue/[action]`, `/hotel-bookings/[id]` | hotels.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| HTL-24 | — | See browser evidence | `/hotels/[id]` | hotels.e2e-spec.ts | phase19-hotel-verification.md | Pass |
| ITN-01 | Traveler | Create an itinerary; Edit an itinerary or change its visibility | `/trips` | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-03 | Traveler | My itineraries; One of my itineraries | `/trips` | — | phase20-itinerary-verification.md | Pass |
| ITN-05 | Traveler | Add a day | `/trips/[id]` | itinerary-rules.spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-07 | Traveler | Delete a day | — | — | phase20-itinerary-verification.md | Pass |
| ITN-08 | Traveler | Move a day to a new position | — | — | phase20-itinerary-verification.md | Pass |
| ITN-09 | Traveler | One of my itineraries | — | itineraries.e2e-spec.ts, itinerary-rules.spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-10 | Traveler | Add an activity; Edit an activity | `/trips/[id]` | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-12 | Traveler | Add an image to an activity; Remove an image from an activity | `/trips/[id]` | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-14 | Traveler | Add a budget entry; Budget totals in one currency | `/trips/[id]` | — | phase20-itinerary-verification.md | Pass |
| ITN-16 | Traveler | Add an intercity transport cost; Edit a transport cost | `/trips/[id]` | — | phase20-itinerary-verification.md | Pass |
| ITN-18 | Traveler | Budget totals in one currency | `/trips/[id]` | exchange-rates.service.spec.ts, itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-20 | Guest, Traveler | Search public itineraries; Edit an itinerary or change its visibility | — | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-21 | Guest, Traveler | Search public itineraries; View a public itinerary | `/explore`, `/explore/[id]` | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-25 | — | See browser evidence | — | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| ITN-26 | — | See browser evidence | `/trips/[id]` | itineraries.e2e-spec.ts | phase20-itinerary-verification.md | Pass |
| PAY-01 | Guest, Traveler | Pay for a booking with Stripe; Stripe webhook | `/flight-bookings/[id]`, `/hotel-bookings/[id]`, `shared component` | flight-bookings.e2e-spec.ts, hotel-bookings.e2e-spec.ts, payments.e2e-spec.ts | phase18-checkout-verification.md, phase19-hotel-verification.md | Pass |
| PAY-02 | Traveler | Policies to accept before paying; Accept the policies | `shared component` | flight-bookings.e2e-spec.ts, hotel-bookings.e2e-spec.ts, payments.e2e-spec.ts | phase18-checkout-verification.md, phase19-hotel-verification.md | Pass |
| PAY-03 | Guest, Traveler | Stripe webhook; A refund and its status | `/flight-bookings/[id]`, `/hotel-bookings/[id]` | payments.e2e-spec.ts | phase18-checkout-verification.md | Pass |
| PAY-04 | — | See browser evidence | — | payments.e2e-spec.ts | — | Pass |

## Additional API and page checks

| ID | Role | Expected | Pages | Automated | Browser evidence | Status |
|---|---|---|---|---|---|---|
| FLT-07 | — | See browser evidence | — | — | phase22-moderator-verification.md | Pass |
| HTL-07 | — | See browser evidence | `/manage/hotel` | — | phase24-integration-verification.md | Pass |
| HTL-13 | — | See browser evidence | `/hotels/[id]` | — | phase19-hotel-verification.md | Pass |
| HTL-14 | — | See browser evidence | `/hotels/[id]` | — | phase19-hotel-verification.md | Pass |
| ITN-17 | — | See browser evidence | — | — | phase20-itinerary-verification.md | Pass |

## Optional requirements

| ID | Role | Expected | Pages | Automated | Browser evidence | Status |
|---|---|---|---|---|---|---|
| ACC-02 (optional) | — | Removed: no email verification; any address can register, sign in and book | — | auth.service.spec.ts, bonus-features.e2e-spec.ts (no email sent, booking allowed) | — | Not implemented (optional) |
| ACC-07 | Guest | Email me a password reset link; Set a new password from a reset link | — | api-boundaries.e2e-spec.ts, bonus-features.e2e-spec.ts | — | Pass |
| BLG-13 | Signed-in user | Attach an itinerary to my post | — | bonus-features.e2e-spec.ts | — | Pass |
| BON-01 | Admin | Bookings and revenue per provider | — | bonus-features.e2e-spec.ts | — | Pass |
| BON-02 | Traveler | Save a hotel or public itinerary; My favourites | — | bonus-features.e2e-spec.ts | — | Pass |
| FLT-27 | Traveler | Change one flight to another date or flight | — | flight-changes-seats.e2e-spec.ts | — | Pass |
| FLT-28 | Guest, Traveler | Seat map of one cabin; Choose a seat for one passenger | — | api-boundaries.e2e-spec.ts, flight-changes-seats.e2e-spec.ts | — | Pass |
| HTL-26 | Moderator | Reply to a review of my hotel | — | bonus-features.e2e-spec.ts | — | Pass |
| ITN-27 | Traveler | Link a booking to a day; Unlink a booking | — | bonus-features.e2e-spec.ts | — | Pass |
| ITN-28 | Traveler | Download my itinerary as a PDF | — | bonus-features.e2e-spec.ts | — | Pass |

## Rows without evidence

None.
