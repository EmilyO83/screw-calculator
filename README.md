# Screw Calculator

A fast, offline estimator that answers one question for people on a job: **how many screws do I need?**

Pick the job, put in a couple of measurements, get a number you can take to the merchant: quantity, box count, and a suggested screw where there's a real convention to quote one. Works in metric or imperial. Runs on Android, and in any browser.

<!-- Add a screenshot or short GIF here once you have one -->
<!-- ![Screw Calculator](docs/screenshot.png) -->

---

## Why it exists

Most "how many screws" answers live in a tradesperson's head or on the back of an envelope. This turns that arithmetic into something you can do one-handed on a phone on site, and check twice.

It is focused on counting fixings, and on doing that really well. Where a convention is solid (decking is two fixings per board at every joist), it also suggests the screw. Where choosing the fastener is the user's call, such as which anchor goes into which wall, it gives the count and leaves that choice with the person who knows the wall and the load. That focus is a deliberate design decision. See [Design decisions](#design-decisions).

---

## What it covers

Seven job types, each asking only the measurements it needs:

| Job | Answers |
|-----|---------|
| **Decking** | Boards down onto joists: two fixings per board per joist crossing |
| **Stud wall** | A whole wall in one card: the timber frame *and* the boards, counted separately |
| **Plasterboard** | Boards onto studs, edge and field spacing |
| **Sheet to timber** | Ply / OSB / chipboard: tighter round the edges than through the middle |
| **Into masonry** | Battens or frames onto brick, block or concrete (the count, with the anchor choice left to you) |
| **Roofing sheets** | Profiled sheets onto purlins, with an edges-and-corners warning |
| **Metal to metal** | Self-drilling screws along a run |

Every result adds an adjustable waste margin and rounds up to real box sizes, so the number is what you actually **buy**, with waste already allowed for.

---

## The stud wall, as an example of the thinking

Ask for a 4m x 2.4m wall, boarded both sides, and it returns two numbers on one card:

- **Frame:** studs into top and bottom plates, plus the noggins between the studs (which sit in the gaps, so one fewer per row than there are studs, each fixed both ends). Noggin rows are worked out from the wall height.
- **Boards:** drywall screws down every stud line *and* along every noggin row, because a board edge that lands on a noggin gets screwed to it.

Two different screws for one wall, so each is counted and boxed separately, ready to buy. That whole-wall view came from a tester, a working joiner, whose feedback added the noggins to the frame count and then to the board count. Both are now covered, and both are pinned by tests that keep them right. That feedback-to-fix loop is a highlight of this repo.

---

## Under the hood

Small, dependency-light, and built so the interesting part is easy to find.

- **Vite + Capacitor.** Vanilla JavaScript, no framework. The web build *is* the app; Capacitor wraps it into an Android APK from the same source.
- **The whole product is a data table.** [`src/data/jobTypes.js`](src/data/jobTypes.js) is the list of jobs and their rules. Adding a job means adding an entry; the calculation engine stays the same.
- **One engine.** [`src/lib/calc.js`](src/lib/calc.js) applies waste, rounds to box sizes, and handles jobs that need more than one kind of screw.
- **Units stay consistent.** Everything internal is millimetres; imperial is purely an input/display skin ([`src/lib/units.js`](src/lib/units.js)). A deck entered in feet and the same deck entered in metres return the identical count, and a test proves it.
- **Tested with hand-worked cases.** [`test-calc.mjs`](test-calc.mjs) is 39 hand-worked cases covering every job, the unit conversions, and the two tester-reported fixes. `node test-calc.mjs`.

```
src/
  data/jobTypes.js   the seven jobs and their rules  ← the product
  lib/calc.js        waste, boxes, multi-part results
  lib/units.js       metric/imperial, screw-size formatting
  main.js            UI
  style.css
test-calc.mjs        39 hand-checked cases
```

---

## Design decisions

A few calls I'd want a reviewer to notice, because they make it ready for a real job:

- **Quantity is the answer; a screw spec is a bonus.** A spec is given where a real trade convention exists and set to `null` everywhere else, so every number shown is a real one.
- **Anchor and self-driller choice stays with the user.** Masonry and metal-to-metal return the count and leave the spec to you on purpose: anchor selection depends on the substrate and the load, which makes it a safety decision for the person on site.
- **Screw length scales with the job.** `length = thickness + max(25mm, 6 × diameter)`. It gives a sensible length for thin boards and thick timber alike, and for slim screws and fat ones.
- **Waste is user-editable and clearly labelled.** Waste varies from job to job, so the app starts at 10% and lets you set your own.

Every screw-spacing and length convention in the table is standard trade practice, cross-checked against UK sources during the build. The app carries a plain line saying it's an estimate for ordering, and to always check the maker's instructions, and an engineer's drawing where there is one.

---

## Run it

```bash
npm install
npm run dev          # open in a browser
node test-calc.mjs   # run the maths tests
```

Build an Android APK (needs the Android SDK):

```bash
npm run apk          # vite build → capacitor sync → gradle assembleDebug
```

---

## Status

Working, tested, and installed on a real device for field testing. Seven job types live. A separate app is planned for other materials (tiles, bricks, mortar), keeping this one focused on fixings.

---

## Licence

All rights reserved. Ask if you'd like to use it.
