# Atlas references and prototype check

- [Rome2Rio](https://www.rome2rio.com/) puts origin and destination first. Borrow that ordering and the route swap affordance for Home.
- [Visit Copenhagen](https://www.visitcopenhagen.com/) uses place-specific stories and credited photography. Borrow the photo caption and specific destination copy for the homepage and My Trips.
- [Google Flights fare guide](https://support.google.com/travel/answer/7664728) explains how price, duration and stops shape comparisons. Keep price and local arrival time visible on the same row.

The grayscale wireframes cover Home, Flight Results, Flight Details, Checkout and My Trips, with an extra Booking Review screen. They use the Atlas sample route. The local wireframe groups the route, local times and total, and adds a policy disclosure immediately before consent.

## Walkthrough

Task given to a participant — Find the cheapest flight arriving before 6 pm, then tell me the total before payment.

- Correct choice — ITA Airways AZ247 arrives at 13:00 and costs $640 for two adults round trip. The other sample fares are $712 and $728.
- Browser evidence — Clicking Flights on the desktop Figma Home opened Flight Results. This navigates to the prefilled sample search.
- Browser issue — Clicking View flight on the mobile results visibly changed the button to its pressed state and left the preview on results. Retest the button with the press animation removed after Figma editing is available.
- The Figma Starter tool limit prevented applying the mobile fix and adding the grayscale wireframes to Figma. The wireframes are available as a local HTML file.
- A teammate session is still pending. No participant was contacted and no participant observations are recorded.

## Phase 14 release check

- Confirmed the mobile Figma issue again in the live prototype. The browser editor opened in guest mode and the connected Figma editor reported the Starter plan tool limit.
- Verified the local wireframe in the browser from Search flights through View flight, Review booking and Continue to payment. Pay was disabled before consent. Accepting the policy and clicking Pay produced the simulated confirmation for $640 and reference AT-2027-0842.
- To run the teammate test, show the participant the Home screen. Say “Find the cheapest flight arriving before 6 pm. Review it and tell me the full price for both travelers before you pay.” Observe their first click, where they pause, their chosen flight and the total they report. Record the one change you made after watching.
