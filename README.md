# Screw Calculator

A fast, offline estimator that answers one question for people on a job: **how many screws do I need?**

Pick the job, put in a couple of measurements, get a number you can take to the merchant: quantity, box count, and a suggested screw where there's a real convention to quote one. Works in metric or imperial. Runs on Android, and in any browser.

<!-- Add a screenshot or short GIF here once you have one -->
<!-- ![Screw Calculator](docs/screenshot.png) -->

---

## Why it exists

Most "how many screws" answers live in a tradesperson's head or on the back of an envelope. This turns that arithmetic into something you can do one-handed on a phone on site, and check twice.

It deliberately does **one** thing well rather than ten things vaguely. It is a counter, not a specifier. Where a convention is solid (decking is two fixings per board at every joist), it tells you the screw. Where choosing the fastener is genuinely the user's call and a wrong pick carries real-world consequences (which anchor goes into which wall), it counts and then gets out of the way. That line is a design decision, not a gap. See [Design decisions](#design-decisions).

---

## What it covers

Seven job types, each asking only the measurements it needs:

| Job | Answers |
|-----|---------|
| **Decking** | Boards down onto joists — two fixings per board per joist crossing |
| **Stud wall** | A whole wall in one card: the timber frame *and* the boards, counted separately |
| **Plasterboard** | Boards onto studs, edge and field spacing |
| **Sheet to timber** | Ply / OSB / chipboard — tighter round the edges than through the middle |
| **Into masonry** | Battens or frames onto brick, block or concrete (quantity only — you pick the anchor) |
| **Roofing sheets** | Profiled sheets onto purlins, with an edges-and-corners warning |
| **Metal to metal** | Self-drilling screws along a run |

Every result adds an adjustable waste margin and rounds up to real box sizes, so the number is what you actually **buy**, not just what you use.

---

## The stud wall, as an example of the thinking

Ask for a 4m x 2.4m wall, boarded both sides, and it returns two numbers on one card:

- **Frame** — studs into top and bottom plates, plus the noggins between the studs (which sit in the gaps, so one fewer per row than there are studs, each fixed both ends). Noggin rows come off the wall height, not a guess.
- **Boards** — drywall screws down every stud line *and* along every noggin row, because a board edge that lands on a noggin gets screwed to it.

Two different screws for one wall, so they are counted and boxed separately — you can't buy them as a single number. That whole-wall view came out of a tester (a working joiner) pointing out that the first version counted the frame plates but not the noggins, and then that the board count wasn't following the noggins either. Both are now covered, and both are pinned by tests so they can't silently regress. That feedback-to-fix loop is the part of this repo worth reading.

---

## Under the hood

Small, dependency-light, and built so the interesting part is easy to find.

- **Vite + Capacitor.** Vanilla JavaScript, no framework. The web build *is* the app; Capacitor wraps it into an Android APK from the same source.
- **The whole product is a data table.** [`src/data/jobTypes.js`](src/data/jobTypes.js) is the list of jobs and their rules. Adding a job means adding an entry; the calculation engine never changes.
- **One engine.** [`src/lib/calc.js`](src/lib/calc.js) applies waste, rounds to box sizes, and handles jobs that need more than one kind of screw.
- **Units can't drift.** Everything internal is millimetres; imperial is purely an input/display skin ([`src/lib/units.js`](src/lib/units.js)). A deck entered in feet and the same deck entered in metres return the identical count — and there's a test that proves it.
- **It's actually tested.** [`test-calc.mjs`](test-calc.mjs) is 39 hand-worked cases covering every job, the unit conversions, and the two tester-reported bugs. `node test-calc.mjs`.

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

A few calls I'd want a reviewer to notice, because they're the difference between a demo and something usable on a real job:

- **Quantity is the answer; a screw spec is a bonus.** Present only where a real convention exists, `null` where it doesn't, rather than inventing a plausible-looking number.
- **The app never selects an anchor or a self-driller point size.** Masonry and metal-to-metal return no spec on purpose — anchor selection depends on the substrate and the load, and getting it wrong is a safety matter, not a wrong answer on a worksheet.
- **Screw length scales sanely.** `length = thickness + max(25mm, 6 × diameter)`. A flat "2.5× thickness" rule of thumb gives a 250mm screw for 100mm timber; a flat 25mm under-drives a fat screw. This behaves at both ends.
- **Waste is user-editable and honestly labelled.** There is no universal "standard" waste percentage, so the app doesn't pretend there is one. It defaults to 10% and lets you change it.

Every screw-spacing and length convention in the table is standard trade practice, cross-checked against UK sources during the build. The app carries a plain line saying it's an estimate for ordering, not a specification — always check the maker's instructions, and an engineer's drawing where there is one.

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
