# Phase 17 passenger form and booking review verification

The website was tested against local NestJS and disposable seeded MongoDB data. No real passenger details were used.

| Check | Observed result |
|---|---|
| Search and sign-in handoff | A Cairo–London round trip preserved both flight IDs, the economy preference, and one adult, one child and one infant. |
| Passenger input | Full names, birth dates and document numbers were collected. An adult date entered under child triggered a validation error. |
| Extra bags | Nile Air showed two extra bags per passenger, 23 kg per bag, at EGP 750 each. A 24 kg bag was rejected. The review accepted 23 kg outbound and 20 kg return. |
| Server quote | NA201 and NA202 each needed two seats. The adult and child each paid EGP 14,000 per leg. The infant paid EGP 1,400 per leg with no seat. |
| Review | EGP 58,800 fares plus EGP 1,500 baggage came to EGP 60,300. The review displayed masked document numbers. Editing restored the entered bag weights. |
| Regression checks | The frontend production build and TypeScript check passed. All 35 flight-booking and flight-search backend tests passed. |

## Seat hold and expiry

- Two independent browser sessions signed in as different verified travelers and opened the same round-trip review. The outbound and return cabins each had one seat left. Both submitted Continue to payment. One succeeded and stayed signed in after page refresh, and the other saw that there were zero seats left with a link back to search.
- MongoDB recorded exactly one round-trip booking with one seat held on each leg. The losing traveler could not open the winning traveler’s booking URL.
- A separate one-way booking had a server deadline 600 seconds after creation and one seat held. To exercise expiry without waiting ten minutes, its disposable test deadline alone was set to a past timestamp. The browser showed Seat hold expired. The cabin had zero held seats and one available seat, and the flight appeared in search again.
- The browser was tested against a dedicated local MongoDB replica set. No payments were submitted.
