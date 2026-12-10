# Phase 14 — Pages and navigation

Proposed screen names for Figma and Next.js. Each row names the entry page, the screens reached from it and the way back. Page names describe user tasks. The visual layout is yours to choose.

| Role | Start | Pages and actions reachable from the start | Return path |
|---|---|---|---|
| Guest | Home | Flights → results → flight and cabin details. Hotels → results → hotel, rooms and reviews. Explore itineraries → public trip. Community → post → author → published posts and trips. Login and Register. | Back to the previous results with filters intact, or Home. A restricted action opens login and resumes the original action after successful sign-in. |
| Traveler | My Trips | All public pages. My Trips → new trip or private trip editor → days, activities, budget and sharing. City group → dated hotel search. First city → flight search. Public trip → clone. Flight or hotel details → passenger/baggage or room/guest selection → review and policies → checkout → confirmation → booking details. My Bookings → flight/hotel lists → e-ticket where applicable, cancellation preview and refund status. Community → My Posts → draft/editor. Hotel booking → eligible review. Public content → comment, like or report as applicable. | Booking details → My Bookings. Editor → My Trips. Search opened from a trip → same trip and city group. Cancel a form → its originating screen. |
| Airline moderator | Airline dashboard | Assigned airline profile/logo and policies. Flights → create or edit flight → cabins, inventory, baggage and schedule. Flight detail → cancellation confirmation or bookings → passengers and CSV. | Passenger list → flight detail → flights → airline dashboard. |
| Hotel moderator | Hotel dashboard | Assigned hotel profile/photos and policies. Rooms → create/edit room → availability calendar, blocked dates and room status. Reservations → reservation details. | Calendar → room → rooms → hotel dashboard. Reservation details → reservations. |
| Administrator | Admin dashboard | Accounts → account detail → status or temporary password reset. Providers → create airline/hotel, assign moderator or change provider status. All bookings → filtered list → read-only detail. Reports → reported item → resolution. Content moderation and audit log. | Detail → originating filtered list → admin dashboard. Report resolution returns to the report queue. |

## Navigation diagram

```mermaid
flowchart LR
  G[Guest home] --> S[Flight or hotel search]
  S --> R[Results] --> D[Details]
  D -->|Back with filters| R
  D -->|Book as guest| L[Login]
  L -->|Resume selected booking| B[Booking review]
  T[Traveler home / My Trips] --> E[Trip editor]
  E -->|Search by trip dates| S
  E -->|Save and return| T
  B --> P[Checkout] --> C[Confirmation] --> M[My Bookings]
  A[Airline dashboard] --> F[Flights] --> I[Flight inventory and passengers]
  I -->|Back to flight| F
  H[Hotel dashboard] --> U[Rooms] --> V[Availability]
  V -->|Back to room| U
  X[Admin dashboard] --> Q[Report queue] --> Z[Review content]
  Z -->|Resolve and return| Q
```

## Shared pages and access

- Signed-in roles can reach Profile, Change password, Notifications and Logout. A temporary password opens Change password first. Offer eligible travelers account deactivation with confirmation.
- Direct links to private pages require a valid session. NestJS enforces ownership and provider assignment. Expired sessions lead to login, with a safe local return destination.
- Keep paging, filters and dates on return. On payment return, read the booking state from the backend. Returning to a confirmation screen must never create a second payment.
- Optional additions if claimed include email verification/recovery, favourites, admin analytics, flight changes and seat selection, review replies, linked bookings, itinerary PDF and attached itineraries. Place these under their corresponding account, booking, trip, post or dashboard.
