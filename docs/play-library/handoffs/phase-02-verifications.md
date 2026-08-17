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

---

## V-02.4 — the marquee is a port where it can be, and an adaptation where it must be (step 02.4)

### What the source actually publishes, and what that permits

The Marquee page publishes the **full component source** of
`component/base/marquee.tsx`, unlike the Parallax Header page, whose collapse
mathematics is absent (§14.5 point 3). So this step can do something step 02.3
could not: make a real parity claim and check it.

The page was re-fetched on 2026-08-13 and is **byte-identical** to the retrieval
recorded in `phase-01-inventory.md` §1 — 338 134 bytes both times. The parity
claim is therefore against a source that has not moved under us.

### Port, adaptation, and the line between them

| Part | Status | Where |
| --- | --- | --- |
| Offset arithmetic per frame | **Port**, line for line | `packages/ui-core/src/marquee-offset.ts` |
| Wrap behaviour (snap to 0) | **Port**, including its flaw | same |
| Published defaults (50 px/s, 20 px) | **Port** | `components/library-name-marquee.tsx` |
| Copy count | **Adaptation** — 2, not 10 | derived by `marqueeCopiesNeeded` |
| Mount condition | **Adaptation** — active row, overflow only | §11 |
| Reduced motion | **Addition** — the reference has none | `useReducedMotion()` |
| `pauseOnPress` / `holdToSpeedUp` | **Dropped** | would be a nested interactive element (V-B) |
| `reverse` | **Not exposed** | published default `false` kept |

The wrap is worth naming: the published code **snaps the offset to 0** rather
than subtracting the period, so a frame that overshoots loses its remainder.
That is not what a modulo would do, and it would have been tempting to
"correct". It is preserved, because parity with the published component is the
claim being made. At 50 px/s a 16 ms frame moves 0.8 px, so the discarded
remainder is sub-pixel.

The two copies are a derivation, not a smaller magic number. Copy `i` sits at
`i × (contentWidth + spacing)` and the offset runs over
`[0, contentWidth + spacing]`, so `n` copies suffice when
`n >= 2 + (trackWidth − contentWidth) / (contentWidth + spacing)`. Two are
enough exactly when the content is at least as wide as the track — which is the
only condition under which this mounts at all. `marqueeCopiesNeeded` states it
and a test checks the covering property directly rather than trusting the
algebra.

### Measured in the browser at 320×568

Chrome headless, seeded library, harmony side. "Copies" counts the innermost DOM
nodes carrying the whole name, which distinguishes a mounted marquee from a
merely stopped one — a screenshot cannot.

| Case | Copies | Movement | Row height | Name clipping |
| --- | --- | --- | --- | --- |
| Nothing loaded, long name | 1 | 0 px | 60 | `ellipsis/nowrap` |
| Long name loaded (active) | **2** | **16.7 px** in the sample window | 60 | `clip` (the marquee shows it whole) |
| Short name, not active | 1 | 0 px | 60 | — |
| Long name loaded + reduced motion | **1** | **0 px** | 60 | `ellipsis/nowrap` |

Row height is 60 px in every case: the marquee mounting does not move the
layout, which is the point of the step. Page horizontal overflow was 0 in all
four.

### The acceptance claim itself, measured

A-02-04 says the name is readable **in full**, and "it moves" does not prove
that — a marquee that crawls two pixels and stops also moves. Measured over a
9 s window on the active row:

| Quantity | Measured |
| --- | --- |
| Track width | 180.6 px |
| Name width | 394.2 px (overflows by 213.6) |
| Scroll rate | **50.0 px/s** — the published `speed` exactly |
| Full cycles in the window | 1 |
| End of the name became visible | **yes** |
| Deepest the name's end reached inside the track | 199.8 px past its right edge |

The rate is an independent check on the port: the shipped component reproduces
the published speed constant in real frames, not only in the unit tests. The
cycle count agrees with the arithmetic — `(394.2 + 20) / 50 = 8.28 s` per cycle
predicts exactly one wrap in 9 s, and one is what was counted.

Console was clean on that run. That is not cosmetic: `advanceMarqueeOffset` is
imported into a `useFrameCallback`, and Reanimated only workletizes a function
handed to it directly, so the port carries an explicit `'worklet'` directive. If
that had not taken, the callback would have thrown on every frame. Silence there
is the evidence that it did.

### Negative runs

The parity suite had never failed, so on its own it proved nothing. Four
mutations were applied to `advanceMarqueeOffset` in turn, each a plausible
"improvement", and the suite re-run against each:

| Mutation | Detected |
| --- | --- |
| Wrap subtracts the period instead of snapping to 0 | 2 tests failed |
| `speedMultiplier` dropped from the distance formula | 2 tests failed |
| Wrap point misses the `spacing` term | 2 tests failed |
| Unmeasured-content guard (`contentWidth === 0`) removed | 1 test failed |

The last is caught by one test only — the full-wrap comparison never exercises
an unmeasured marquee — so that guard rests on a single assertion rather than on
the oracle sweep. Stated rather than left to be discovered.

The oracle is a **separate transcription** of the published `useFrameCallback`
body inside the test file, mutating a `{ value }` object the way the reference
mutates a shared value. It deliberately does not call the implementation: a test
that uses the code under test as its own oracle proves only that the code equals
itself.

### Two harness defects, both mine, one of which would have produced a false result

- The rate probe counted **4 copies where there were 2**: react-native-web wraps
  every `Text` in a `div`, so a plain text match counts each copy twice — and,
  worse, cannot tell one static copy from two scrolling ones, since both give 4.
  Fixed by keeping only the innermost node carrying the whole name.
- The rate probe **inherited `prefers-reduced-motion: reduce`** from the
  previous probe's last case. `Emulation.setEmulatedMedia` persists on the
  target across CDP connections, so a run that never mentioned reduced motion
  was executing under it, and Reanimated's own warning in the console was the
  only sign. Every run now sets the feature explicitly instead of trusting the
  default. The four-case table above was unaffected — each of its runs set the
  value — but it was luck of ordering, not design.

Both are recorded because they are the same failure in two costumes: reading a
number from a harness whose state was assumed rather than set.

### Validation run for 02.4

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `pnpm test` | 205 passed, 24 files (15 new) |
| `pnpm build:web` | exported to `dist` |

### Not claimed

A-02-04's validation method is `component` + `manual`. The `component` half is
met by the extracted arithmetic and the copy-count derivation, **not** by
rendering the component in a test: Vitest runs in the `node` environment here and
the repository installs no React renderer for tests, which is why the step asked
for the arithmetic to be extracted in the first place. The rendered behaviour is
covered by the browser measurement above, which is instrumentation, not a test
that will run again in CI.

Nothing here was tested on a touchscreen, in Safari, or at 390 px — the step
specified 320 px, where the overflow is worst. Whether an 8.3 s cycle is the
right reading speed for a musician is a judgement nobody has made yet; 50 px/s
is the published default, kept because parity is the claim, and step 02.6 is
where a different number would be argued for.

---

## V-02.5 — Gesture arbitration between the list, the pager and the orbits

### What the arbitration actually is on this platform

On the web the question "which scroller wins this gesture" is not answered by
JavaScript. It is answered by CSS, in three places:

- `overscroll-behavior` decides **chaining** — what happens to the rest of a
  gesture once the scroller it started in has nothing left to give.
- `scroll-snap-*` decides **paging**. `pagingEnabled` on react-native-web is
  implemented as `scroll-snap-type: x mandatory` on the scroll node plus
  `scroll-snap-align: start` on RNW's own cell wrapper.
- `touch-action` intersects along the whole ancestor chain, which is why it was
  rejected as a lever here: `pan-y` on a vertical pane nested inside a `pan-x`
  pager intersects to `none`, and both axes die.

So the implementation is two style objects, applied per axis, and nothing else.
No gesture handler, no responder, no new dependency.

### The defect that was found, and the one that was not

Measured before touching anything, at 390 × 844 with touch emulation on and
`Input.synthesizeScrollGesture` (`gestureSourceType: 'touch'`, fling enabled),
which drives the real compositor input path:

| Surface | Behaviour before the fix |
| --- | --- |
| Vertical drag over the library list | pane scrolls its full travel, pager 0 px — correct |
| Horizontal swipe over the pane | pager turns exactly one page — correct |
| Two-finger pinch on the Tonnetz | pager 0 px, panes 0 px — correct |
| **Hard flick on the scale carousel at its last card** | **pager +390 px — the page turned behind the open dialog** |

Only the last one is a defect, and it is scroll chaining: the inner horizontal
carousel reached its end, the browser handed the remainder of the flick to the
nearest scrollable horizontal ancestor, and that ancestor is the pager. The
gesture was aimed at a card and it turned the page.

**The regression case named in the step could not be reproduced.** The step
cites "the Pilot's Phase 01 report of a pager skipping a page". That report
appears in no document in this repository, and with two pages there is nothing
to skip: every measured swipe moved the pager by exactly one page width or, at
a boundary, by 0 px. It is recorded here as not reproduced rather than as
fixed. If it is still seen on a real phone, the Pilot pass below is where it
will surface, and it will need its own measurement.

### The change

`components/gesture-arbitration.ts` exports two style objects, and the
asymmetry between them is the whole design:

- `containsHorizontalChaining` → `overscroll-behavior-x: contain`, applied to
  the pager itself and to every inner horizontal scroller (both card carousels,
  the chord strip).
- `containsVerticalChaining` → `overscroll-behavior-y: contain`, applied to the
  vertical panes.

Each scroller contains the axis it owns and passes the other one on. Both are
`null` off the web, so the native build carries nothing.

### The first implementation was wrong, and the measurement is what said so

The first version applied `overscroll-behavior: contain` — **both axes** — to
the vertical panes. It typechecked, it linted, it looked more thorough. It also
**disabled the page swipe completely**: nine of nine swipes moved the pager
0 px where they had moved 390. `overscroll-behavior-x: contain` blocks
horizontal propagation even on an element that cannot scroll horizontally at
all, so the pane swallowed every horizontal gesture instead of letting it reach
the pager underneath. Split into two per-axis objects, both behaviours are
correct at once.

### Browser measurement after the fix

Three probes, each from a reloaded page at 390 × 844:

| Case | Gesture | Pager | Panes | Expected |
| --- | --- | --- | --- | --- |
| A1 | swipe forward from page 0 | **+390** | 0, 0 | one page, exactly |
| A2, A3 | swipe forward again at the last page | 0 | 0, 0 | clamped, no overshoot |
| A1′ | swipe back from page 1 | **−390** | 0, 0 | one page, exactly |
| A2′, A3′ | swipe back again at page 0 | 0 | 0, 0 | clamped |
| C | vertical drag over the list | 0 | **+501** (full travel) | pane only |
| C′ | vertical drag back | 0 | returns to 0 | pane only |
| D | two-finger pinch on the Tonnetz (chord `C` verified on screen) | 0 | 0, 0 | neither |
| B1, B2, B3 | hard flick on the scale carousel parked at its end (728/728) | **0** | 0, 0 | 0 — was +390 |

The computed styles were read back from the live DOM rather than assumed: pager
`overscroll-behavior: contain / auto`, both panes `auto / contain`, dialog
carousel `contain`.

### Negative control

A probe that has never failed proves nothing, so case B was re-run with one
difference: `el.style.overscrollBehaviorX = 'auto'` applied to the carousel at
runtime, lifting the containment and nothing else. Same page, same parked
position (728/728), same flick.

| Run | Pager |
| --- | --- |
| Containment applied | 0 px, three flicks of three |
| **Containment lifted (control)** | **+390 px on the first flick** |

The difference is caused by the change, not by the measurement.

### Two harness defects, both mine

- The first combined probe ran cases D and B **on a pane that a previous case
  had left scrolled to the bottom**. The Tonnetz was off screen, so the "pinch
  on the Tonnetz" pinched empty space and the "scale carousel" it found was a
  different element whose `scrollLeft` never moved. Both reported 0 px, which
  is the passing value — a false pass, produced by a probe that assumed its
  start state instead of asserting it. Cases B and D were rewritten to reload
  the page, assert their precondition (chord button on screen; carousel parked
  at `left === max`), and throw otherwise.
- The CDP client now bounds every call at 120 s. A wedged renderer does not
  fail a call, it never answers it, and an unbounded promise turns that into a
  probe that appears to still be measuring for as long as it is left running.

### `scroll-snap-stop: always` does not apply here

Adding `scroll-snap-stop: always` to the pager pages was tried and **measured
as `normal` on both snap areas**: react-native-web puts `scroll-snap-align` on
its own cell wrapper, so a declaration on our page view lands on an element
that is not the snap area. The dead declaration was removed rather than left in
place looking like it did something; the finding is recorded as a comment in
`components/parallax-carousel.tsx`. With two pages a fling cannot skip one, so
this is moot today. A third page would need `CellRendererComponent` to reach
the real snap area.

### Recorded, not fixed: `snapToInterval` is a no-op on the web

react-native-web implements **neither `snapToInterval` nor `decelerationRate`**
— both are silent no-ops. The two card carousels pass both and therefore
free-scroll on the web, selecting whichever card is nearest at rest via
`onMomentumScrollEnd`. That is a resting-position question, not a
which-one-wins question, so it is out of scope for 02.5 and belongs to step
02.6.

### Validation run for 02.5

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `pnpm test` | 205 passed, 24 files (no new tests — see below) |
| `pnpm build:web` | exported to `dist` |

### Not claimed

- **The Pilot pass on a phone with a finger has not happened.** The step names
  it explicitly and says why: a synthetic drag is not a thumb. Every number
  above comes from `Input.synthesizeScrollGesture`, which drives the real
  compositor path but still starts from a script. A-02-05 stays open until the
  Pilot swipes it.
- No test was added. The behaviour is CSS resolved by a browser engine; the
  test suite runs in `node`, where there is no scroll chaining to assert on.
  The evidence for this step is instrumentation, and it will not run in CI.
- Nothing here was measured in Safari or on iOS, where `overscroll-behavior` is
  supported but rubber-banding differs, nor at 320 px.
- The orbit gesture in the step's title is a **pinch**, not a rotation; A-02-05
  was corrected to say so with Pilot approval. No drag rotates an orbit in this
  build, so "axis ownership for orbit rotation" had no subject to make
  explicit.

## V-02.6 — Transitions, reduced motion, and responsive polish (step 02.6)

### What reduced motion already does, and what it does not

Everything below rests on one measured fact, because assuming it either way
would have produced the wrong amount of code.

Reanimated's `withTiming` and `withSpring` default to `ReduceMotion.System`, so
they disable themselves when the system setting is on. That is documented, and
documentation is not measurement. Measured on the transport tray
(`StackedChips.Content`, a spring on `translateX` and `opacity`), at 390 × 844,
same build, same gesture:

| `prefers-reduced-motion` | 50 ms | 100 ms | 200 ms | 400 ms | 900 ms |
| --- | --- | --- | --- | --- | --- |
| `no-preference` | −90.5 px | −61.7 px | −20 px | −1.7 px | 0 px |
| `reduce` | **0 px** | 0 px | 0 px | 0 px | 0 px |

The spring lands on its final value inside one frame under `reduce`. So every
component whose motion is only `withTiming`/`withSpring` is already compliant,
and `chord-duration-lab`, `harmony-duration-editor`, `gooey-view-switch`,
`rolling-counter` and `stacked-chips` were left alone deliberately. A
`reduceMotion ? x : withTiming(…)` ternary in those files would not be stating
the default — it would be re-implementing it, in five places, where the library
is already correct.

What the default does **not** cover is motion that is not a Reanimated
animation object:

- `useFrameCallback` — the marquee. Handled since 02.4 by not mounting at all.
- Scroll-linked `useAnimatedStyle` interpolations. `parallax-header-scroll`
  already handled its own. `parallax-carousel` did not, and now does.

### The one reduced-motion change: the pager's parallax

`parallax-carousel.tsx` interpolated three things off the pager's scroll
position: opacity, a scale, and a `translateX` parallax. Under `reduce` only
the `translateX` is dropped. The distinction is the one `parallax-header-scroll`
already draws: the translate moves content at a rate the finger did not ask
for, while the fade and the slight scale are what say which page is current.
Removing those would remove function, not motion (OD-5).

Function intact, measured at both widths under both settings — the page still
turns, exactly one page, by the same synthetic flick:

| Width | `no-preference` | `reduce` |
| --- | --- | --- |
| 320 × 568 | pager 0 → 320 | pager 0 → 320 |
| 390 × 844 | pager 0 → 390 | pager 0 → 390 |

### Enter and exit transitions, and the one way they could lie

`library-section.tsx` gained `FadeIn`/`FadeOut` (160 ms / 120 ms, opacity only,
`ReduceMotion.System` stated explicitly) on the rows and on the notices. A row
that slid in would be a row whose position is a lie for 200 ms in a list being
scrolled with a thumb.

An exit animation can fail in a way that matters: on the web a row that fades
out but stays in the DOM is a deleted item still on screen — a data lie, not a
polish defect. Driven through the real flow (tap a chord → Save harmony → SAVE
AS NEW → name → Continue → confirm, twice; then Edit the first row → DELETE →
confirm) at 390 × 844:

| Setting | Rows after two saves | +200 ms after delete | +600 ms | +2000 ms |
| --- | --- | --- | --- | --- |
| `no-preference` | 2 | **1** | 1 | 1 |
| `reduce` | 2 | **1** | 1 | 1 |

The row leaves the accessibility tree, and stays gone. No ghost at either
setting.

Two defects found in that probe were the probe's, not the app's, and both are
worth recording because both produced a confident wrong answer first:

- Its row selector matched `Harmony, Category` where the real label reads
  `"First saved harmony. Harmony. Category SKETCHES"`. It reported an empty
  library while two rows were plainly in the DOM.
- It tapped the centre of the "Edit" control without checking what was on top of
  that point. The sticky transport bar overlaps the bottom of the list, so the
  tap pressed **Save harmony** instead, and the resulting OVERWRITE / SAVE AS
  NEW dialog was reported as "no control matching Delete". Every tap in the
  probe now asserts `document.elementFromPoint` returns the control it aimed at.

### Touch targets, re-measured rather than assumed

`hitSlop` does not exist on `Pressable` in react-native-web 0.21 — it is
implemented for the legacy `Touchable` only, and is a silent no-op everywhere it
appeared here. It looked like it worked: taps 4 px and 8 px outside a button
opened the dialog. Disambiguated with mouse events and `elementFromPoint`, that
forgiveness is Chrome's touch adjustment, not `hitSlop`. The fix was therefore
bigger boxes, not more slop, and the `hitSlop` props were removed where they
were doing nothing.

Enlarged to 44 × 44: the Tonnetz zoom controls (30 × 30 and 34 wide), the three
context-menu and microphone pills in the transport line (24 px pills, now
centred in 44 × 44 targets), the close controls of the scale, sound and capture
dialogs (25/25/28 px), and the close controls of the capture and metadata
sheets (36 px). The gooey view switch's container is 44 tall with its 40 px
canvas centred inside.

Swept afterwards at both widths, in both motion settings, on the visible page —
every `role="button"`, `button`, `switch` and `slider` intersecting the
viewport. Two exemptions remain, and only two:

| Control | Size | Why it is not 44 |
| --- | --- | --- |
| Swipe hint | 75.2 × 14 | A redundant affordance. The same action is the page swipe it describes and the view switch beside it, which is a real 44 × 44 target. |
| Orbit steps | 42 × 42 | Geometry, not choice — see below. |

The orbit steps are the only place where 44 is impossible. Measured on the
rhythm page at 320 × 568 with the default pattern: the closest two centres on
the 16-step Pulse ring are **41.5 px** apart, and the closest centre on the
neighbouring Click ring is **34 px** away. A 44 px box would overlap both, and
an overlapping target puts the wrong step under the finger silently — worse than
a small one. At 390 × 844 the same rings measure 53.4 px and 53.2 px apart, so
the constraint is the 320 px width alone. Reaching 44 needs fewer steps or fewer
rings, which is a change to the instrument, not to its polish. Recorded in
`components/rhythm-orbits.tsx` beside the constant.

**A measurement artefact worth naming**, since it produced a wrong list twice:
the pager keeps the other page mounted and scales it to 0.92. A viewport-rect
sweep therefore picks up controls that are not on screen, reporting 44 px
targets as 40.5 and 42 px targets as 38.6 — exactly 0.92 of the truth. The
numbers above are from the visible page only.

### 320 px truncation: the collapsed bar contradicted its own comment

`libraryBar` states that the loaded name gives way before the side's identity
does. Both were `flexShrink: 1`, so both shrank in proportion. Measured with a
54-character name loaded:

| | Label wants | Label shown | Name wants | Name shown | BPM |
| --- | --- | --- | --- | --- | --- |
| 320 px, before | 138 px | **74 px** ("SAVED HA…") | 324 px | 144 px | 62 px, intact |
| 390 px, before | 138 px | 93 px | 324 px | 196 px | 62 px, intact |
| 320 px, after | 138 px | **138 px, intact** | 324 px | 81 px | 62 px, intact |
| 390 px, after | 138 px | 138 px, intact | 324 px | 151 px | 62 px, intact |

"SAVED HA…" reads as a rendering bug; an ellipsis in a name reads as a name.
The whole name is one row below in the marquee, in the row's accessibility
label, and in the metadata sheet, so nothing is lost.

### Carried in from 02.5: where a flick comes to rest

02.5 recorded that react-native-web implements neither `snapToInterval` nor
`decelerationRate` and left the resting position to this step. Measured first,
identically at 320 × 568 and 390 × 844, `scroll-snap-type` reading `none`:

| Flick | Resting offset | Distance from a 104 px card boundary |
| --- | --- | --- |
| 240 px @ 800 | 241 px | **33 px** |
| 420 px @ 1600 | 659 px | **35 px** |
| 130 px @ 600 | 728 px (clamped at the end) | 0 px |

A third of a card off centre. The nearest card was still the one selected, so
nothing was ever mis-selected — it was shown half-scaled and off-centre while
being the selection, which is the picker contradicting itself.

Fixed the same way 02.5 fixed chaining: in CSS, because CSS is what the browser
reads. `snapsToItems` (`scroll-snap-type: x mandatory`) on both card carousels
and `snapsAtItsCentre` (`scroll-snap-align: center`) on each card. Centre
alignment is the one that survives the scale interpolation: a uniform scale
about an element's own centre leaves that centre where it is.

Unlike `scroll-snap-stop` at 02.5, both properties reach a real element and read
back live from the DOM. After:

| Flick | 320 × 568 | 390 × 844 |
| --- | --- | --- |
| 240 px @ 800 | 208 px = 2 × 104 | 208 px = 2 × 104 |
| 420 px @ 1600 | 624 px = 6 × 104 | 624 px = 6 × 104 |
| 130 px @ 600 | 728 px = 7 × 104 | 728 px = 7 × 104 |

`snapToInterval` stays in both files for the native build, with a comment saying
which platform each half serves. 02.5's containment was re-run afterwards and
still holds: three hard flicks past the last card, pager 0 px each time.

### The two carried-in judgements

**`BAR_ARRIVAL_FRACTION` = 0.82 — left as it is.** Measured with an empty
library, which is the worst case because the pane's entire scroll travel is then
the collapse threshold: the bar reaches full opacity at 411 px of 501 px at
390 × 844, and at 300 px of 365 px at 320 × 568. That is 90 px and 65 px of
slack past the arrival, against the 0 px that finding F-2 measured for a
fraction of 1. Raising it spends exactly the slack the constant exists to buy.
Lowering it brings the bar to full opacity while the header is still tall, so
the side's name is printed twice, once over the instrument — visible in
`p6-collapse-070.png`, where the mid-fade bar sits across the Tonnetz.

**The marquee keeps the published 50 px/s.** Measured at 320 × 568 with a
54-character name: the copy is 381 px wide in a 181 px track, the offset
advances at **50.0 px/s** — the published speed exactly — the full cycle is
8.0 s, and the 200 px that do not fit have all passed within 4.0 s. The 8 s is a
consequence of the name's length, not of the speed: the constant sets reading
pace, so raising it to shorten the cycle would make every overflowing name
harder to read, including the ones that only just overflow. No departure from
the published default, and therefore nothing to record under §14.5.

### Validation run for 02.6

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `pnpm test` | 205 passed, 24 files |
| `pnpm build:web` | exported to `dist` |

Browser measurement at 320 × 568 and 390 × 844, under both
`prefers-reduced-motion` settings, from a reloaded page each time:

| Check | 320 × 568 | 390 × 844 |
| --- | --- | --- |
| Page-level horizontal overflow, at rest | none (doc = body = 320) | none (doc = body = 390) |
| Page-level horizontal overflow, collapsed | none | none |
| Collapse reachable | yes, at scrollTop 365 | yes, at scrollTop 501 |
| Pager turns one page | yes, both settings | yes, both settings |

Screenshots at both widths, at rest and collapsed, in both motion settings, plus
the collapse travel sampled at 0/40/57/70/82/100 % and the marquee at three
points in its cycle, are in this session's scratchpad.

### Not claimed

- No test was added. Every claim here is a browser measurement of layout,
  computed style, or scroll position; the suite runs in `node`, where there is
  no scroll snapping, no `prefers-reduced-motion`, and no layout to measure.
  This evidence does not run in CI.
- **Nothing here was judged with a finger.** Touch targets were measured, not
  used. A-02-05 stays open.
- Nothing was measured in Safari or on a real device. Defect B (invisible text
  in desktop Safari) remains deferred to Phase 03.
- The `CanvasKit RuntimeError: Aborted()` seen once during a long
  multi-navigation probe was not reproduced: a clean load plus four view-switch
  toggles and two chord taps produced zero. It is not attributed to this step's
  changes, and it is not explained either.
