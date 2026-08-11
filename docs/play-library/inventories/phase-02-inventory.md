<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# Phase 02 inventory — library completion

**Initiative:** `play-library`
**Branch:** `play-library/phase-02`
**Date:** 2026-08-03
**Step:** 02.1. This document produces no code and changes no component.

Phase 01 delivered parallax motion to the standard of *"minimally sufficient for
the list to be reachable and usable"* (`phase-01-inventory.md` §13.2). This
inventory measures what that turned out to mean, so Phase 02 tunes numbers
rather than impressions.

---

## 1. Method, and what these numbers are not

Measured in Chrome 150 through CDP at 320×568 and 390×844, device scale 2, with
a seeded library of five harmonies and two rhythms, and again with an empty one.
Every figure below is read off the rendered page — element boxes, computed
style, `scrollHeight`, `scrollTop` — not off the source.

Two corrections were needed before the numbers could be trusted, and they are
recorded because they apply to any future run:

- The pager keeps **both** pages mounted, and the inactive one is scaled to 0.92
  and parked at `left: 343` of 390. A row-visibility count that filters by left
  edge alone counts the neighbouring page's rows as if they were on screen. The
  filter has to require the whole row inside the viewport.
- The header is not the scroll pane's first child. `react-native-web` wraps the
  `ScrollView` twice; the header is the descendant the component gives an
  explicit `height` to.

**These are browser measurements on a desktop Chrome emulating a phone.** They
settle geometry and arithmetic. They do not settle how the collapse *feels* under
a thumb, which is why steps 02.5 and 02.7 need the Pilot and a real device.

## 2. Pinned chrome and the scroll pane

Identical at both breakpoints, which is itself the finding:

| | 320×568 | 390×844 |
| --- | --- | --- |
| Pinned top chrome | `0..103` (103 px) | `0..103` (103 px) |
| Scroll pane | `103..503` (400 px) | `103..779` (676 px) |
| Pinned transport band | `503..568` (65 px) | `779..844` (65 px) |
| Transport chip | 44 px tall | 44 px tall |
| **Pinned total** | **168 px = 30 % of the screen** | **168 px = 20 % of the screen** |

The pinned chrome is a fixed 168 px at every size. On the small phone it costs
nearly a third of the screen; on the large one, a fifth. Whatever 02.3 does with
the collapse, this is the constant it works against.

## 3. Collapse geometry as shipped

Computed in [`index.tsx:443`](../../../src/app/index.tsx#L443) and
[`index.tsx:111`](../../../src/app/index.tsx#L111):

- `harmonyStageHeight = clamp(284, screenHeight × 0.5, 420)`
- `rhythmStageHeight = clamp(270, screenHeight × 0.43, 360)`
- `headerHeight = stage + 126` (harmony: readout 54 + indicator 24 + strip 48)
- `headerHeight = stage + 78` (rhythm: no sequence strip)
- `collapseThreshold = headerHeight − overlayHeight`, `overlayHeight = 44`
  ([`parallax-header-scroll.tsx:78`](../../../components/parallax-header-scroll.tsx#L78))
- `parallaxRate = 0.55`; the bar fades in over the last 24 px before the
  threshold ([`parallax-header-scroll.tsx:106`](../../../components/parallax-header-scroll.tsx#L106))

Measured:

| | 320 harmony | 320 rhythm | 390 harmony | 390 rhythm |
| --- | --- | --- | --- | --- |
| Header height | 410 | 348 | 546 | 438 |
| Collapse threshold | 366 | 304 | 502 | 394 |
| Content `min-height` | 356 | 356 | 632 | 632 |
| Scroll height | 772 | 704 | 1178 | 1070 |
| **Max scroll** | **372** | **304** | **502** | **394** |
| **Slack past the threshold** | **6 px** | **0 px** | **0 px** | **0 px** |
| Rows fully visible at rest | 0 | 0 | 2 | 2 |
| Rows fully visible collapsed | 5 (all) | 2 (all) | 5 (all) | 2 (all) |
| Collapsed row capacity (derived) | 5 | 5 | 10 | 10 |

Row height is a uniform 60 px. Capacity is `(pane − 44) ÷ 60`, derived rather
than observed — the seed did not have enough records to fill either pane.

Empty library, scrolled to the end: max scroll **366** at 320 and **502** at 390,
against thresholds of exactly 366 and 502.

## 4. What the numbers say

- **F-1 — At 320×568 not one saved row is visible at rest, on either side.** The
  list exists only after a scroll. That follows from the approved architecture
  (the instrument *is* the header), but it means first-run discovery rests
  entirely on the collapse being findable.
- **F-2 — The collapse lands exactly on the last scrollable pixel.** Slack past
  the threshold is 6 px in one case and **0 px in the other three**. The bar
  fades in over the 24 px before the threshold, so with zero slack it reaches
  full opacity only at the final pixel of travel. Nothing is broken — the
  `min-height` rule in
  [`parallax-header-scroll.tsx:145`](../../../components/parallax-header-scroll.tsx#L145)
  is what guarantees even that — but there is no margin, and rubber-banding or a
  rounding difference on a real device lands the user just short of a fully
  opaque bar. This is the single most actionable number in this inventory.
- **F-3 — `min-height` is `pane − 44`, exactly.** It buys reachability at the
  cost of a full pane of empty space below the bar when the library is empty.
- **F-4 — The two sides collapse at different offsets** (366 vs 304 at 320;
  502 vs 394 at 390), because the rhythm page has no sequence strip. Swiping
  between pages therefore moves between two different collapse states. Whether
  that is correct or merely inherited is **OD-6**.
- **F-5 — Total travel is small.** With five records the entire scrollable
  distance at 320 is 372 px, of which 366 is spent collapsing the header. The
  list has almost no independent scroll until the library grows past the pane.
- **F-6 — At 320 the Tonnetz is clipped at the bottom of its stage** at rest:
  the lowest chord chip is cut by the readout band. Visible in
  `inv02-320x568-harmony-rest.png`.
- **F-7 — The Skia H/R switch sits at `250..322` css px**, its right edge within
  about 2 px of the 320 viewport edge, and in the capture only the `R` reads
  legibly. **To confirm on a device** — a Skia canvas may simply not have
  painted at capture time, and calling this a defect from a screenshot would be
  exactly the kind of claim this project does not make.

## 5. The sticky summary: shipped vs approved

`phase-01-inventory.md` §13.1 approved a sticky summary carrying **state and
SAVE** — the diagram reads `● 4 CHORDS · 120 BPM [SAVE]`.

What shipped is [`LibraryBar`](../../../src/app/index.tsx#L153): one line,
`SAVED HARMONIES · 5`. SAVE lives beside the transport instead, and the reason
is recorded in the source
([`index.tsx:164`](../../../src/app/index.tsx#L164)): the bar only fades in at
the very end of the scroll, so on an empty library — the first-run case, where
saving is the entire point — a SAVE button in the bar existed but was
effectively invisible.

**That reasoning is sound and F-2 strengthens it.** But the departure from an
approved architecture diagram is the Pilot's to ratify, not mine to normalise by
silence. It is **OD-2**.

> **Resolved 2026-08-04.** The Pilot ratified the shipped shape: the bar carries
> identity, SAVE stays on the transport row. The Pilot's instruction was that a
> justified departure must be written back into the diagram rather than left
> implicit — so `phase-01-inventory.md` §13.1 now shows the shipped layout and
> carries a *"Recorded exception"* subsection with this reason and these
> measurements. Phase 02's sticky-summary work starts from the amended diagram.

## 6. Gesture surfaces: what owns which axis today

| Surface | Measured |
| --- | --- |
| Pager | `overflow-x: auto`, `scroll-snap-type: x mandatory`, `touch-action: auto` |
| Vertical pane (×2, one per page) | `overflow-y: auto`, `overflow-x: hidden`, `touch-action: auto`, `overscroll-behavior: auto` |
| Inactive page | scaled 0.92, parked at `left: 343` ([`parallax-carousel.tsx:63`](../../../components/parallax-carousel.tsx#L63)) |
| Tonnetz | **pinch only**, two-finger ([`tonnetz-artifact.tsx:526`](../../../components/tonnetz-artifact.tsx#L526)) |

**No `touch-action` and no `overscroll-behavior` is declared anywhere in the
app.** Axis arbitration is entirely the browser's default heuristic, and scroll
chaining is on: the end of the list chains outward. The phase file called this
"incidental rather than explicit"; that is now measured rather than asserted.

**There is no orbit-rotation gesture in the codebase.** The Phase 01 handoff
listed it as something Phase 02 would inherit *the day a drag rotates an orbit* —
a forward-looking note, which I turned into a present-tense acceptance criterion
when scoping. See §11.

## 7. Names and the marquee

Measured name-column width and the width the text actually wants:

| | Column at 320 | Column at 390 |
| --- | --- | --- |
| Available | 178 px | 248 px |
| `Late night pad for the bridge, second take` (42 ch) | 271 px — **overflows** | 271 px — **overflows** |
| `Kick pattern for the long intro` (31 ch) | 189 px — **overflows** | fits |
| `Verse loop` (10 ch) | fits | fits |

Overflow begins at roughly **28 characters at 320** and **39 at 390**. Today the
name is `numberOfLines={1}` with `text-overflow: ellipsis`
([`library-row.tsx:104`](../../../components/library-row.tsx#L104)), so the tail
is simply lost — the case the marquee exists for.

Published specification, from `phase-01-inventory.md` §14.3: `useFrameCallback`
advances a shared offset by `(speed × speedMultiplier × deltaTime) / 1000`,
wrapping at `contentWidth + spacing`, with `speed = 50`, `spacing = 20`, ten
rendered copies. Agreed adaptations (§11): **two** copies, active row only,
unmounted when the text fits, suppressed under `useReducedMotion()`.

**Parity is possible here and therefore required** — unlike the Parallax Header,
whose internals are unpublished (§14.5). But Vitest runs `packages/**/*.test.ts`
in a `node` environment with no component-test infrastructure, so the offset
arithmetic must be **extracted as a pure function** in `packages/` to be
testable at all. The React component around it stays browser-verified. This is
**OD-4**, and it is a scope statement, not a loophole: what is testable gets
tested, and the handoff says which is which.

## 8. Unreadable entries at save time

Today: `read()` returns `{ records, skipped }` and **drops** the entries it could
not decode; `write()` re-encodes only the records the app holds
([`library-store.web.ts:136`](../../../packages/storage/src/library-store.web.ts#L136)).
Measured in Phase 01 (`v0111-a`): a six-record document with four damaged
entries loads as two, the user is told *"4 saved items could not be read and were
skipped"*, and **the next successful save writes three records** — the loss
becomes permanent with no second word about it.

The whole-document block is a different mechanism and works: a document that
fails to parse **entirely** sets `readFailed` and refuses every write until an
explicit reset. Partial damage has no equivalent.

Two answers, and they are not equivalent in cost:

| | Option A — warn at save | Option B — carry them through |
| --- | --- | --- |
| What the user gets | One confirmation naming what is about to be lost, at the moment it happens | The damaged entries survive in the document untouched |
| Document contract | Unchanged | Changes: the codec must round-trip values it cannot understand |
| Version bump | No | Probably yes — an ADR trigger in its own right |
| Cap and counts | Unchanged | Ambiguous: do unreadable entries count toward the 200 cap? |
| Recovery story | None — the entries are gone once confirmed | A future codec fix could recover them |
| Risk | The user confirms away their own data | The library accumulates permanent garbage |

**Recommendation: Option A.** The entries are unreadable by definition — the app
can neither show nor play them — and Option B keeps them alive on the strength of
a codec fix nobody has scheduled, while making every count in the system
ambiguous. Option A tells the truth at the moment of loss, which is the standard
this store already holds itself to. **OD-3**, and it opens ADR 0037.

> **Resolved 2026-08-04.** The Pilot chose **Option A**. Step 02.2 implements the
> warning at the moment of loss, opens ADR 0037, and carries the six-in/three-out
> `v0111-a` scenario in as a regression test.

## 9. Open decisions

| ID | Decision | Recommendation | Status |
| --- | --- | --- | --- |
| **OD-1** | HTTPS on a device: one-off procedure, or a committed script | **A committed `scripts/serve-https.mjs`** — Node `node:https` with a self-signed certificate, zero dependencies. A one-off command has to be reconstructed from scratch at every device pass, and V-12 has already slipped once for exactly that reason. | **Resolved 2026-08-04** — committed script; built in 02.7 |
| **OD-2** | Sticky summary contents, against the §13.1 diagram | **Bar carries identity** — side, count, and the loaded resource's name and BPM. **SAVE stays on the transport row**, for the reason already in the source and strengthened by F-2. Needs Pilot ratification because it departs from an approved diagram. | **Resolved 2026-08-04** — ratified as shipped; §13.1 amended to record the exception (§5) |
| **OD-3** | Unreadable entries at save | **Option A**, warn at the moment of loss. Opens ADR 0037. | **Resolved 2026-08-04** — Option A; unblocks 02.2 |
| **OD-4** | Marquee parity scope | Parity tests over the **extracted offset arithmetic**; the component is browser-verified; every deviation documented in the §14.5 style. | **Resolved 2026-08-04** — parity tests over the extracted arithmetic |
| **OD-5** | Reduced-motion standard | Motion off, function intact: the bar switches on at the threshold instead of fading (already implemented that way at [`parallax-header-scroll.tsx:107`](../../../components/parallax-header-scroll.tsx#L107)), the marquee does not mount, transitions become instant. Nothing becomes unreachable. | **Resolved 2026-08-04** — motion off, function intact; the header still collapses |
| **OD-6** | Per-side collapse offsets differ by 62–108 px (F-4) | **Surfaced by measurement; not anticipated when the phase was scoped.** My inclination is to accept different thresholds — the two headers genuinely differ in height — but to make the bar's *arrival* consistent, so a swipe between sides does not look like a bug. Pilot decides. | **Resolved 2026-08-04** — per-side thresholds kept; the bar's arrival is unified as a fraction of each side's travel, not a fixed 24 px |

## 10. What Phase 02 must not regress

Cited by name from `phase-01-verifications.md`, all re-run rather than assumed:

- **V-04** — load and dirty-state protection, 47/47.
- **V-05 / V-06** — quick-play does not touch the editor; Stop silences within
  2.5 s; the saved BPM is what sounds.
- **V-08 / V-09 / V-10 / V-11** — quota, blocked storage, partial corruption,
  the 200 cap, and both breakpoints with nothing unreachable outside a scroller.
- **The channel-tray section** — the tray follows the transport, not the press
  count; 23/23, including the sequence the Pilot found by hand.
- **V-B** — the sibling press layer stays a sibling. Any marquee added inside
  the row must not become an interactive ancestor of the row's controls.

And the two invariants that outrank every visual decision in this phase: the
transport stays pinned outside the scroll container, and the native adapter
never reports a save it did not make.

## 11. Corrections to `phase-02.md`

- **A-02-05 names a gesture that does not exist.** I wrote *"rotating an orbit
  does not scroll the list"* from the Phase 01 handoff's forward-looking note.
  §6 shows the only instrument gesture beyond taps is the Tonnetz **pinch**.
  A-02-05 should read: vertical scrolling never changes the page, horizontal
  swiping stops on every page, and a pinch on the Tonnetz neither scrolls the
  list nor turns the page. Orbit rotation returns as a note for whichever phase
  introduces it.
- **OD-6 is new**, added by measurement.

**Applied 2026-08-04.** The Pilot approved the A-02-05 correction; `phase-02.md`
now carries the corrected wording with a dated note saying why it changed, and
OD-6 stands as an open decision in the phase file. Nothing else in the acceptance
list moved.

## 12. What this inventory is not

It is not a design. It does not choose header heights, easing, or spacing — 02.3
does that against these numbers. It does not prove anything about a real phone:
every figure here comes from an emulated viewport, and the four verifications
Phase 01 still owes are owed for exactly that reason.
