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

This increment uses the authenticated quote endpoint. The website seat hold, expiry and competition between browser sessions remain open for the rest of Phase 17.
