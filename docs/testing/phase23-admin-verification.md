# Phase 23 administration, moderation and notifications verification

Tested on 10 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database). A test administrator (generated test password, not the real seeded admin) used `/admin`; travelers and moderators were the Phase 18–22 test accounts.

## Administration (`/admin`)

| Requirement | Check | Observed result |
|---|---|---|
| ACC-04 | Public registration | A register request with `"role": "admin"` was refused: "property role should not exist". Public sign-up only makes travelers. |
| ACC-12 | Create providers | Created airline "Delta Test Air" (code typed as `dt`, saved as `DT`) and hotel "Pyramids Test Lodge" (Cairo, Africa/Cairo, 3 stars). Both appeared in the provider list. |
| ACC-13 | Create moderator | Created airline moderator "Delta Tester" for Delta Test Air with a temporary password. The list showed a "Temporary password" badge; signing in returned `mustChangePassword: true`. |
| ACC-14 | Account directory | Searching "eighteen" with role Traveler returned the two test travelers. The status filter "Suspended" returned only the suspended account. Ten per page with paging. |
| ACC-07a | Password reset | A weak temporary password showed the password rule in the dialog. A valid one reset traveler 2: the next sign-in returned `mustChangePassword: true`, and other pages answered 403 until the password was changed. |
| ACC-15, ACC-16 | Suspend and reactivate | Suspending traveler 2 signed them out; sign-in answered 403 "This account is suspended." Reactivation let them sign in again. Both actions sent the user a notification ("Your existing bookings remain valid"). Admin rows have no actions. |
| ACC-15 | Provider deactivation | Deactivating Nile View Hotel removed it from Cairo hotel search. Traveler 1's confirmed reservation NJ6JNF stayed confirmed, and they got a "no longer taking new bookings" notification. After reactivation the hotel was back in search. |
| ACC-17 | Booking directory | Filtering Hotel + Confirmed + travel from 2026-12-20 returned only NJ6JNF (traveler, hotel, 24–26 Dec, EGP 5,600). The list is read only. |
| GEN-09, GEN-10 | Reports queue | The Phase 21 report on "Three days of koshari in Cairo" showed its reason and a preview. "Hide post" resolved it; the queue then said "No open reports." |
| GEN-10 | Hidden content | The hidden post answered 404 for guests and another traveler, 200 for its author through `/api/posts/mine/{id}`, and the admin preview showed it as Hidden. |
| GEN-10 | Direct moderation | A comment found by id under "Moderate content directly" was hidden without a report; the preview changed to Hidden. |
| GEN-07 | Audit log | Recorded provider deactivated and reactivated, account suspended and reactivated, password reset, content hidden (marked "from a report") and content hidden directly, each with the admin's name. The action filter "Account suspended" returned one entry. |
| ACC-14 | Access | A traveler opening `/admin` was sent to the traveler home. |

## Notifications (`/notifications`)

| Requirement | Check | Observed result |
|---|---|---|
| GEN-01 | List and unread count | Traveler 2 saw 8 unread notifications, newest first: account reactivated, account suspended, refunds, booking confirmations and cancellations. The header showed "Notifications 8". |
| GEN-01 | Mark as read | Marking one read changed the count and header to 7; "Mark all as read" cleared both ("You are all caught up."). |
| GEN-01 | Coverage | Earlier phases already produced booking confirmed, booking cancelled, refund and flight cancellation notifications; this phase added account and provider status notifications. Guests see no notifications link. |

Checks: frontend `typecheck` and `build` pass. No backend code changed in this phase.

**Open question:** suspending an author does not hide their published posts (the backend leaves visible content as it is). Confirm this against the workbook.

**Not audited by the backend:** creating moderators, airlines and hotels. The backend's audit list covers suspensions, password resets, provider status and content moderation only.
