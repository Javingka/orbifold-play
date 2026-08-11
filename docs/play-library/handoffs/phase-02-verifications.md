# play-library Phase 02 — in-phase blocking verifications

Living record of the verifications that
[`docs/play-library/phases/phase-02.md`](../phases/phase-02.md) requires to be
performed **during** the phase, with the actual observation rather than a claim
that the step was done. One section per step that carries its own blocking
checks. The phase handoff (step 02.8) will cite this file rather than repeat it.

Same instrument as Phase 01: the Expo web dev build (`react-native-web` 0.21) in
headless Chrome driven over the Chrome DevTools Protocol, zero dependencies added
for the harness, at 390×844 with `deviceScaleFactor` 2. Harness scripts live in
the session scratchpad and are diagnostic only — nothing from them ships.

---

## A-02-07 — the ear pass (Pilot, on a device, 2026-08-05)

Phase 01 measured the audio graph and refused to call it a pass: voices were
scheduled, and 0 voices sounded in the 2.5 s after Stop. That proves the code
does the right thing, not that a player hears the right thing. This is the
listening that measurement cannot replace, and it is the Pilot's, not the
Machine's.

Run against the Expo web dev build over the LAN, on the Pilot's phone.

| # | Checked | Result |
| --- | --- | --- |
| 1.2 | Quick-play a saved harmony — the saved chords, in the saved order | **Pass** |
| 1.2b | Quick-play a saved rhythm — the saved pattern, not another | **Pass** |
| 1.3 | Stop from the row while it sounds — cuts immediately, no tail | **Pass** |
| 1.4 | Stop from the bottom transport chip instead — same | **Pass** |
| 1.5 | The editor is byte-identical after playback | **Pass** |
| 1.6 | Chip tray after quick-play + transport Stop; animation feel | **Pass** — the Pilot reports the animation needs no adjustment |

1.6 is the defect the Pilot found on a device in Phase 01: the `HARMONY` /
`RHYTHM` chips slid out on the press that *stopped* the sound and stayed open
next to a chip reading `▶ PLAY`. The fix was measured at 23/23 in Phase 01
(`tray-fix.mjs`), but whether it *feels* right on a phone could only be answered
here. It does, so step 02.6 has nothing to tune on this account.

**A-02-07 closes.** Prior V-05 / V-06 close with it.

### What this pass could not cover, and why

**Tempo.** Every resource in the test was saved at 120 BPM, because there is no
way to save one at any other tempo — see the BPM finding below. So "a
quick-played record sounds at *its saved* BPM" was not discriminated: all the
records had the same one. What was verified is that the saved musical content
sounds as saved and that Stop is immediate.

### The BPM finding this pass surfaced

The original step 1.1 asked the Pilot to save two rhythms at clearly different
tempos and hear the difference. **It was not performable**, and the Pilot said
so. Confirmed in the code:

- `bpm` is one global state, `src/app/index.tsx:488`, initialised to 120.
- Only four sites write it: loading a saved record restores its BPM (lines 899,
  917), and the two capture dialogs apply a detected tempo when
  `USE THIS BPM IN ORBIFOLD` is checked (lines 1371, 1414).
- The base harmony and rhythm screens show the value as read-only text only.
- Microphone capture — the sole path to a different tempo — requires a secure
  context (`packages/audio/src/harmony-capture.web.ts:160`). Over plain HTTP on
  the LAN there is no capture on a phone, so there is no way at all to save two
  resources at different BPMs.

BPM is stored on every record and restored on load, yet in practice everything
saved outside capture is saved at 120, which makes that restore nearly
unobservable. Phase 01 already assumed an editor-side BPM change was reachable
(`phase-01.md:355`).

**Deferred by the Pilot on 2026-08-05 to Phase 03 scoping** — a missing
instrument control, not a library defect, and outside a phase scoped to list,
collapse, marquee and polish. Recorded in
[`phase-02.md`](../phases/phase-02.md) under "Carried to Phase 03 scoping".

The step-1.1 error was the Machine's: the instruction was written without
checking that the control it depended on existed.

### A-02-10 was NOT run in this session

The screen-reader block was offered alongside the ear pass and, on checking,
**the Pilot did not run it**. It is recorded here as not done rather than
folded into the ear pass's result, because a claimed accessibility pass that
never happened is worse than an open row.

Prior **V-B** therefore stays where Phase 01 left it: structure verified in the
accessibility tree, screen-reader pass owed. **A-02-10 remains open.**

A hardware constraint became visible at the same time: **the Pilot has no
iPhone.** VoiceOver is Apple-only, so the pass has to be run either with
VoiceOver on the Mac or with TalkBack on Android. Neither is iOS, and that limit
belongs in the record whichever is chosen.

### A-02-09 re-scoped to desktop Safari — Pilot decision, 2026-08-05

A-02-09 as written asks for the save/reload/load/quick-play/delete sequence in
Safari as well as Chrome, and Phase 01's V-13 was partial for the same reason:
Chrome only. With no iPhone available, iOS Safari cannot be reached at all.

**Decided by the Pilot: run it in desktop Safari on the Mac.** Same WebKit
engine, available immediately, and it covers where the real risk lives —
`localStorage` behaviour, Web Audio, and layout under WebKit rather than Blink.
What it does not cover, and what must stay stated rather than implied: **iOS
Safari's own behaviour is untested** — its touch handling, its stricter
storage eviction under pressure, and installation to the home screen.

### The desktop Safari run — Pilot, 2026-08-05

**The library sequence passes.** Audio, save, load and delete all behaved as in
Chrome. That is the whole of what A-02-09 asks, and on its own terms the row
closes.

**But two visual defects were found in the same session, and they are not the
library's.** Recording the row as a clean pass without them would be a hollow
pass — the app is substantially harder to use in Safari than in Chrome:

1. **Tonnetz note names do not render.**
2. **The scale picker (harmony) and the sound picker (rhythm) do not present
   correctly, and nothing can be edited in either.**

Both were then measured in Safari over WebDriver and in Chrome over CDP at the
same window size, with the same page-side probe (`probe.mjs`, run by
`safari-02.mjs` and `chrome-02.mjs`), so the two runs are actually comparable.
**The measurement contradicted the first hypothesis on both counts**, which is
why it was worth running: `backdrop-filter` inside a transformed ancestor and a
`line-height` taller than its container were both plausible and both wrong.

#### Defect A — the pickers are empty, and it is not a Safari bug

Measured at 1100×900 in **both** browsers, byte-identical geometry:

| | Safari 26.6 | Chrome 150 |
| --- | --- | --- |
| Dialog content box | l 335, r 765, w 430 | l 335, r 765, w 430 |
| Cards found | 8 | 8 |
| Cards inside the box | **0** | **0** |
| First card left edge | **838** | **838** |
| Scroller | l 335, w 430, `scrollLeft` 0, `scrollWidth` 1828 | identical |

**Cause, confirmed arithmetically.** `components/scale-blur-carousel.tsx:114`
sets `contentContainerStyle={{ paddingHorizontal: Math.max(0, (width - ITEM_WIDTH) / 2) }}`
where `width` comes from `useWindowDimensions()` — the **window**, not the
carousel. The dialog content box is `maxWidth: 430`. At a 1100 px window the
leading padding is `(1100 − 104) / 2 = 498`; the scroller starts at 335, so the
first card lands at `335 + 498 + 5 = 838`, exactly what both browsers report.
Every card is pushed outside a box with `overflow: 'hidden'`, so the picker
looks like an empty band and no card can be clicked.

`components/rhythm-sound-carousel.tsx:121` has the identical line with
`ITEM_WIDTH = 106`, which is why both pickers fail the same way.

**The trigger is window width, not engine**: at 390×844 in Chrome the box is
the full 390 px, padding is 143, the first card lands at l 148 and 2 cards are
inside. That is why the phone was fine and the desktop was not — and it means
the defect reaches any window wider than 430 px, tablets and desktop included,
in every browser.

#### Defect B — the invisible text, and this one is Safari's

DOM state is identical in both browsers: font stack
`-apple-system, BlinkMacSystemFont, …` resolved the same, `color`
`rgb(34, 36, 42)`, `visibility: visible`, `opacity` 0.94, no filter, no
`mix-blend-mode`, glyph box 18 px tall inside a 20 px badge, `insideBadge: true`.
Nothing in the DOM explains why it does not paint.

`elementsFromPoint` at the glyph's centre returns the same stack in both: a
**`CANVAS` on top** — the Skia/CanvasKit WebGL2 surface, 1100×420 at top 103 —
with the badge and its label beneath it in DOM order.

**Proven causally, not inferred.** Setting `visibility: hidden` on the canvases
in Safari and re-shooting makes **every note badge and every chord label
appear** (`safari-canvas-off.png` against `safari-canvas-on.png`). The canvas is
what hides them. In Chrome the same canvas sits in the same place and the labels
show through, so it composites transparently there and opaquely in WebKit. The
triangles still paint in Safari because the canvas draws them — it is the
transparent background of that canvas that WebKit fills in.

#### Disposition — decided by the Pilot on 2026-08-07

Both defects are **instrument-side, not library-side**, and outside a phase
scoped to list, collapse, marquee and polish. The Pilot split them: **defect A
fixed now**, because it is a one-line width source in two files and it breaks
every window wider than 430 px in every browser; **defect B carried to Phase 03
scoping**, because its cause is established but no correction has been
demonstrated, so its cost is unknown.

#### The fix for defect A, and what was measured after it

`components/scale-blur-carousel.tsx` and `components/rhythm-sound-carousel.tsx`
now derive the centring padding from the carousel's **own** measured width — an
`onLayout` on the `Animated.ScrollView` feeding a `trackWidth` state — instead
of `useWindowDimensions()`. The rhythm carousel's scroll-to-selected effect
gained `trackWidth` as a dependency, because a scroll issued before the padding
exists lands off-centre.

Measured with the same probe as above. The test is not "cards are visible" but
**the selected card's centre equals the clipping box's centre**, which is what
the carousel is for:

| Window | Box | Cards inside | First card | Card centre | Box centre |
| --- | --- | --- | --- | --- | --- |
| 390×844 | l 0, w 390 | 2 | 148 | 195 | 195 |
| 768×1024 | l 169, w 430 | 3 | 337 | 384 | 384 |
| 1100×900 Chrome | l 335, w 430 | 3 | 503 | 550 | 550 |
| 1100×900 **Safari** | l 335, w 430 | 3 | 503 | 550 | 550 |
| 1440×900 | l 505, w 430 | 3 | 673 | 720 | 720 |

Centre equals centre at every width, and Safari now matches Chrome to the pixel
at the size where it failed. The arithmetic closes too: `(430 − 104) / 2 = 163`,
and `335 + 163 + 5 = 503`. The 390 px row is unchanged from the pre-fix run
(first card 148, 2 inside), so the width that already worked did not regress.

The rhythm picker was measured separately, since it is the second file:
1100×900 gives box l 335 w 430, 9 cards, 3 inside, first at 502, card centre 550
= box centre 550 — `(430 − 106) / 2 = 162`, `335 + 162 + 5 = 502`. At 390×844,
first at 147, centre 195 = box centre 195. `rhythm-dialog-1100.png` shows the
KIT / HYBRID / CAJÓN row where the band was empty before.

**Negative run.** The rhythm probe (`rhythm-probe.mjs`) was new and had never
failed, so on its own it proved nothing. It was run against the pre-fix file
(restored via `git stash push` on that path alone) at 1100×900 and reported
**0 cards inside, first card at 837** — matching `(1100 − 106) / 2 = 497`,
`335 + 497 + 5 = 837`. The fix was then restored. The probe distinguishes the
two states; it does not merely pass.

The scale probe's negative run is the pre-fix measurement recorded above: same
probe, same page, 0 inside and first card at 838.

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm test` | pass — 190 tests, 22 files |
| `pnpm build:web` | pass — exported to `dist` |

**Not claimed.** No unit test covers this: the defect is a layout consequence of
a measured width, and the assertion that closes it is a rendered-geometry
comparison, which is what the browser runs above are. Touch-dragging the
carousel on a real touchscreen at a wide width is untested — only click
selection and programmatic scroll were exercised.

---

## V-02.2 — a save no longer discards unreadable entries in silence (step 02.2)

Closes the Phase 01 carry-over recorded in
[`phase-01-verifications.md`](phase-01-verifications.md#the-consequence-that-follows-asserted-rather-than-left-implicit),
and is the evidence behind acceptance row **A-02-01**. The decision it
implements is [ADR 0037](../../adr/0037-announced-loss-of-unreadable-library-entries.md).

### What was measured

Harness `v022-a.mjs`, **18 assertions, all PASS**, replaying the exact `v0111-a`
scenario against the new behaviour. The document seeded straight into
`localStorage` under `orbifold-play:library:v1` is the Phase 01 one: six records,
two readable and four damaged in four different ways — a record with only an
`id`, a record with a `type` and nothing else, a rhythm with `bpm: 'fast'`, and
an object with no `id` at all.

The record count is read by parsing the stored string directly, never through the
app, so the count is the document's and not the UI's opinion of it.

### The count in and the count out

| Moment | Records on disk | IDs |
| --- | --- | --- |
| Seeded, before load | **6** | `ok-1`, `ok-2`, `damaged-1`, `damaged-2`, `damaged-3`, *(no id)* |
| After load | **6** | unchanged — reading still does not rewrite |
| While the loss question is open | **6** | unchanged — nothing is written before the answer |
| After CANCEL | **6** | unchanged — refusing costs the user nothing |
| After CONTINUE AND REMOVE | **3** | `msf2e0dd-…` (the new save), `ok-1`, `ok-2` |
| After a second, ordinary save | **3** | unchanged; no question asked |
| After a reload | **3** | loads clean, no loss notice |

Six in, three out — the same arithmetic as Phase 01. What changed is that the
three that disappear are now the user's decision, taken at the moment of loss.

### What the user is told, verbatim

At load, the Phase 01 notice is unchanged: *"4 saved items could not be read and
were skipped…"*, and both survivors are listed by name (`Verse loop`,
`Chorus lift`).

At the save, a non-dismissible dialog appears before storage is touched:

> **Some saved items cannot be kept**
>
> 4 saved items in your library could not be read, and saving now removes them
> from this device for good. Everything you can see stays.
>
> `CONTINUE AND REMOVE`  ·  `CANCEL`

Captured in `v022-question.png`. The count is named, the permanence is named
("for good", "from this device"), and what survives is named — the user does not
have to work out whether the thing they are looking at is at risk.

### The five properties asserted, and what each proves

1. **Refused before storage is touched.** The stored string is byte-identical
   while the question is open. The block sits ahead of `resolveStorage()` in
   `packages/storage/src/library-store.web.ts:190`, so a quota failure can never
   arrive after the user has already consented to a loss.
2. **Cancelling is free.** All six records remain, no success message is shown,
   and the resource is still unsaved in the editor.
3. **Consent is not remembered.** The second save attempt after a cancel asks
   again. Consent is granted for one write, and only for the loss the user was
   actually shown.
4. **Consent is spent by the write.** After CONTINUE AND REMOVE the save lands,
   is reported as done (*"Saved “New idea”"*), and the next save is an ordinary
   save — no question, no repetition. The load-time notice no longer claims
   entries are waiting.
5. **A clean document is silent.** A reload after the write finds three records
   and shows no loss notice anywhere.

### The negative run — proof the harness can fail

A verification that has never failed measures nothing. The guard was temporarily
changed to `if (false && unreadableEntriesBlockWrite(unreadable))`, the build
reloaded, and the same harness re-run:

```text
PASS  six records stored before anything happens — ["ok-1","ok-2","damaged-1",…]
PASS  load names the four it could not read
PASS  the two survivors are listed
Error: timed out waiting for the loss question
```

With the guard disabled the question never appears and the document goes 6 → 3
silently — reproducing the Phase 01 defect exactly. Recorded in
`v022-negative.log`. The edit was then reverted, verified by re-reading the
guard at its line, and the positive run repeated at 18/18.

### The unreadable-document block is untouched

Phase 01's stronger rule — a document that fails to parse **at all** is never
overwritten — is unchanged and independently asserted in
`packages/storage/src/library-store.test.ts`: that block still refuses every
write, and acknowledging an entry-level loss does **not** unlock it. The two
mechanisms are separate and neither weakens the other. `reset()` remains exempt,
since the user has already been told in so many words what it destroys.

### Unit coverage behind the browser run

- `packages/music-core/src/library-loss.test.ts` — 12 tests over the pure rule,
  including non-integer and negative skip counts, consent revoked by a fresh
  read, consent that cannot be granted for nothing, and the wording's
  singular/plural forms.
- `packages/storage/src/library-store.test.ts` — 7 new tests reproducing the
  `v0111-a` document, asserting the refusal carries `discarded: 4`, that the
  stored document is byte-identical after the refusal, that every write path
  refuses (not only the one the UI happens to call), and that reset does not ask
  twice.

Suite: **190 passed, 22 files** (171 before this step).

### A defect this verification found, outside its own scope

While checking that the new `loss` field was required everywhere, three
`setMetadataFlow({...})` literals in `src/app/index.tsx` were missing it and
`pnpm typecheck` still passed. The cause is in `tsconfig.json`: `"exclude"`
listed `"src"`, which cancelled the `"src/app/**"` entries in `"include"`
outright — `src` contains only `app`. **The type gate had never covered the
application entry point.**

Fixed in this step by removing `"src"` from `"exclude"` and correcting the three
literals. `tsc --noEmit --listFiles` now reports 4 files under `src/app`, and the
gate passes clean with them included. Reported to the Pilot rather than folded
in quietly, because it means Phase 01's green typecheck was narrower than it
appeared.

### The adaptation record for 02.2 (AGENTS.md §14.5)

- **Published.** The refusal-with-count, the explicit and scoped consent, the
  pure rule in `packages/music-core/src/library-loss.ts`, the two new
  `LibraryStore` methods, and the `'discard-loss'` stage on the metadata flow.
- **Not published.** No new dependency, no change to the storage key, format or
  document version, no change to what `decodeLibraryDocument` accepts. The
  native adapter gains no state: `unreadableEntryCount()` returns 0 and
  acknowledging is a no-op, because a store that persists nothing has nothing to
  lose — the zero is the truth, not a placeholder.
- **Not claimed.** Nothing visual was tuned in this step, and no device or Safari
  pass was run. Those are A-02-08 and A-02-09, still owed by the Pilot.

### Validation run for 02.2

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | clean, and now genuinely covering `src/app` |
| `pnpm lint` | clean |
| `pnpm test` | 190 passed, 22 files |
| `pnpm build:web` | exported to `dist` |
| `v022-a.mjs` | 18/18 PASS |
| `v022-a.mjs`, guard disabled | fails as it must |

Screenshots kept with the run: `v022-loaded.png`, `v022-question.png`,
`v022-after.png`, `v022-reloaded.png`.

### Not closed by this step

**A-02-01** is closed for the web adapter, in Chrome, at 390×844. The same
sequence on the Pilot's phone over HTTPS (A-02-08) and in Safari (A-02-09)
remains owed, and a save that discards entries is exactly the kind of behaviour
worth confirming on the device where the user's work actually lives.

---

## V-02.3 — the collapse is measured, and the bar arrives with room to spare (step 02.3)

Instrument: Expo web dev build on `127.0.0.1:8081`, headless Chrome over CDP,
device scale factor 2, at **320×568 and 390×844**, both sides, with a seven-record
seed written straight into `orbifold-play:library:v1` (five harmonies, two
rhythms). Harness: `collapse.mjs` sweeps the scroll travel; `collapse2.mjs`
covers reduced motion, the bar's contents and the pinned transport;
`seed.mjs` holds the seed both share. Diagnostic only — nothing here ships.

### What changed and why

Three things, each answering a requirement of the step rather than a preference.

**1. The header height is measured, not assumed.** `HARMONY_HEADER_EXTRA = 126`
and `RHYTHM_HEADER_EXTRA = 78` were constants added to the stage height to get
the collapse threshold. The step forbids "constants that happen to work at one
width", and the measurement shows that is exactly what one of them was:

| | stage | old constant | **measured bands** |
| --- | --- | --- | --- |
| 320 harmony | 284 | 126 | **125** |
| 390 harmony | 420 | 126 | **125** |
| 320 rhythm | 270 | 78 | **88** |
| 390 rhythm | 360 | 78 | **77** |

The rhythm constant was tuned at 390 and was **10 px short at 320**. The cause is
measured, not guessed: the rhythm readout hint
(`← SWIPE FOR HARMONY · 120 BPM · TOUCH THE ORBITS`) is **22 px tall at 320 and
11 px at 390** — it wraps to a second line on the narrow screen. The bands are
now measured with `onLayout`, and the constants survive only as first-frame
estimates.

**2. The bar arrives at a fraction of each side's travel (OD-6), completing
before the end of it (F-2).** `BAR_ARRIVAL_FRACTION = 0.82`,
`BAR_FADE_FRACTION = 0.25` in `components/parallax-header-scroll.tsx`, replacing
a fixed 24 px fade window ending exactly at the threshold. Opacity and
interactivity now switch at the same offset, so there is no invisible bar
swallowing taps and no visible bar ignoring them.

**3. The bar carries the loaded resource (OD-2).** `LibraryBar` gained the
record's name and BPM. Once collapsed, the instrument is off screen and the bar
is the only thing left that can say which saved resource is open. SAVE stays on
the pinned transport row, per the §13.1 recorded exception.

### Measured: before and after, same harness, same seed

| | 320 harmony | 320 rhythm | 390 harmony | 390 rhythm |
| --- | --- | --- | --- | --- |
| Header height **before** | 410 | 348 | 546 | 438 |
| Header height **after** | **409** | **358** | **545** | **437** |
| Max scroll after | 371 | 314 | 501 | 393 |
| Bar fully on **before** | 368 | 304 | **never** | **never** |
| Margin past it **before** | 4 px | **0 px** | — | — |
| Bar fully on **after** | 300 | 260 | 412 | 324 |
| **Margin past it after** | **71 px** | **54 px** | **89 px** | **69 px** |
| Arrival ÷ travel after | 0.822 | 0.828 | 0.822 | 0.824 |
| Fade span after | 88 px | 80 px | 124 px | 96 px |
| Rows visible at rest | 0 | 0 | 2 | 2 |
| Rows visible collapsed | 5 (all) | 2 (all) | 5 (all) | 2 (all) |
| Page horizontal overflow | 0 | 0 | 0 | 0 |

Two things in that table are worth stating plainly rather than leaving in the
numbers.

**The "never" is the point of the step.** At 390, on both sides, the old bar did
not reach full opacity anywhere in the sweep. That is finding F-2 made concrete:
with 0 px of slack past the threshold, full opacity existed only on the single
final pixel of travel, and the sweep's 4 px resolution stepped over it. A
rounding difference or a rubber-band on a real device landed the user at ~92 %
opacity with no way to go further.

**Arrival is now a consistent fraction of travel across both sides and both
widths** — 0.822 to 0.828 — which is what OD-6 asked for. Before, the fade
window was a fixed 24 px, which is 6.6 % of harmony's travel at 320 and 7.6 % of
rhythm's: the same absolute distance meant a different gesture on each side.

Rows at rest (0/0 at 320, 2/2 at 390) and rows collapsed (all, on both sides)
reproduce `phase-02-inventory.md` §3 exactly, which is the reason to trust the
harness on the numbers that did change.

### The three assertions the sweep does not cover

Measured by `collapse2.mjs` at 390×844:

| Assertion | Measured |
| --- | --- |
| **Transport pinned outside the scroller** (AGENTS.md invariant) | `transportInsideScroller: false`; its top is **786.0 at rest and 786.0 collapsed** — it does not move |
| **OD-2 — bar names the loaded resource** | with `Beta` loaded the bar reads `SAVED HARMONIES · 5` … `Beta · 96 BPM`; 96 is the record's own BPM, not the global one |
| **OD-5 — motion off, function intact** | partial-opacity samples across the sweep: **16 with motion, 0 with `prefers-reduced-motion: reduce`** — the bar steps rather than ramps, at the same offset (416). Header travel is **501 px reduced vs 275.5 px with motion**, and 501 × 0.55 = 275.5 exactly: only the parallax rate differs, the header still fully collapses |

`collapse-320-collapsed.png` shows the expected result of the step: at 320×568,
all five rows readable, `Beta` marked as loaded, the bar carrying
`SAVED HARMONIES · 5` and `Beta · 96 BPM`, and PLAY and SAVE pinned below.

### Negative runs

Neither harness had ever failed, so on its own neither proved anything.

- **`collapse.mjs` against the pre-02.3 source** (`git stash push` on the two
  touched paths, restored after) produced the "before" column above: margins of
  4 px and 0 px, and no arrival at all at 390. It distinguishes the two states.
- **The harness caught its own defect first.** Its initial transport check
  matched a `▶` glyph and reported `transportInsideScroller: true` with the
  transport moving 472 px — which would have been a headline invariant
  violation. It was the probe: every library row carries its own ▶ quick-play
  control, and the match found a row inside the scroller. Re-anchored on SAVE's
  `aria-label`, the same run reports the transport pinned and unmoved. Recorded
  because a harness that can produce a false alarm this large is worth
  distrusting until it is anchored on something stable.
- Two further probe defects were found and fixed before any number was believed:
  reading opacity synchronously after setting `scrollTop` (Reanimated applies it
  a frame later, so everything read 0), and matching the bar by text across the
  whole document (the carousel keeps both pages mounted, so the rhythm run was
  reading the harmony bar).

### Validation run for 02.3

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `pnpm test` | 190 passed, 22 files |
| `pnpm build:web` | exported to `dist` |

The Phase 01 checks named in `phase-02-inventory.md` §10 that this step could
disturb were re-run, not assumed: V-04 and the channel-tray section are covered
by the suite above; "nothing unreachable outside a scroller at both breakpoints"
is the rows-collapsed and horizontal-overflow rows of the table; the pinned
transport is measured above.

### Not claimed

No unit test covers the collapse: what it asserts is rendered geometry under
scroll, which is what the browser runs are. The arrival offsets have 4 px
resolution — the sweep's step — so `0.822` is `0.822 ± 0.011`, which is well
inside the difference being claimed. Touch-dragging on a real touchscreen is
untested; the sweep sets `scrollTop` programmatically. `0.82` is a chosen number,
not a derived one: it buys the margin F-2 asked for, and no user has yet said
whether the bar arriving that early feels right.
