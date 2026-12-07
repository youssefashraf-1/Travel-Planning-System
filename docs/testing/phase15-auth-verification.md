# Phase 15 authentication verification

Tests used NestJS and disposable local MongoDB data.

| Check | Result |
|---|---|
| Browser account flow | Traveler registration, invalid inputs, login, refresh, logout and the three staff landing pages passed. |
| Two travelers in one browser | A signed in, edited and reloaded the profile, and logged out. B signed in and saw B’s profile. Opening the admin homepage as B returned to the traveler homepage. |
| Intended action | The flight and hotel booking, review and post destinations returned to the same action after login. Selected IDs were retained. Forms for those features belong to later phases. |
| Account controls | The browser displayed the forced password form before the profile. The Next.js proxy preserved backend responses for an incorrect password, successful forced change, a confirmed booking conflict, and successful deactivation. A deactivated account lost its session and could no longer log in. |
| Backend ownership and visibility | Flight and hotel bookings, private itineraries and staff-only API paths were checked by the existing suites. The backend also verified hidden public posts and itineraries and the Deleted user label on comments and reviews. |
| Session | Verified both cookie headers, session refresh, logout, five-attempt lockout and 30-minute idle expiration using a controlled test timestamp. |

The browser stores the session cookies when NestJS returns them through Next.js. It sends them back on same-origin authentication requests. The cookies are HttpOnly, Secure and SameSite=Strict. React requests the signed-in account from NestJS and displays the response. After logout the backend revokes the session and clears both cookies.

## Backend regression run

The account-security, auth, authorization, blog-posts, blog-community, itineraries, hotels, hotel-bookings and flight-bookings suites passed against a disposable local replica set. The run covered 163 tests across nine suites.
