# play-library Phase 01 — in-phase blocking verifications

Living record of the two verifications that `docs/play-library/phases/phase-01.md`
requires to be performed **during** the phase and recorded with the actual
observation. The final `phase-01-handoff.md` (step 01.11) cites this file.

Performed at step 01.6, 2026-08-01, on the Expo web dev build
(`react-native-web` 0.21) in headless Chrome driven over the Chrome DevTools
Protocol at 390×844 and 320×568, `deviceScaleFactor` 2 (3 for the palette
harness), background `#050609`.

---

## V-A — palette adjacency (inventory §6.1)

### What was compared

The six category tokens and the four reserved tonal-function colors were
rendered as 10 px dots — the real `LIBRARY_DOT_SIZE` — on `#050609`: as labelled
lists, as the two flagged pairs touching, and as an interleaved strip.
Harness: `palette-va.html`; capture: `palette-va.png` (scratchpad, not shipped).

Alongside the visual comparison, CIEDE2000 (ΔE2000) was computed for every
category × reserved pair and every category × category pair, so the record is a
measurement and not only an impression.

### Measured separation, category × reserved (ΔE2000)

| token | tonic | subdominant | dominant | accent |
| --- | --- | --- | --- | --- |
| ember `#E4564E` | 32.1 | 60.0 | **21.9** | 42.0 |
| lime `#B7D64F` | **27.4** | 30.0 | 66.1 | 61.7 |
| fern `#5CC46E` | 38.2 | **20.0** | 70.7 | 49.7 |
| sky `#45B0E0` | 48.6 | 21.3 | 51.6 | **17.1** |
| iris `#A46FE2` | 55.8 | 42.7 | 21.0 | **17.7** |
| orchid `#D562D8` | 55.3 | 46.2 | **14.0** | 25.7 |

Bold is each token's nearest reserved color.

### Observation of the two flagged pairs

- **`sky` `#45B0E0` vs subdominant `#56cfc4` (25° hue, ΔE 21.3).** Touching at
  10 px they read as two different things: `sky` as a plain blue, subdominant as
  a green-leaning aqua. The distinction survives when the dots are separated,
  which is the real condition — the category dot sits in a list row and the
  tonal color in the instrument. **Passes**, and with margin.
- **`orchid` `#D562D8` vs dominant `#e87bac` (29° hue, ΔE 14.0).** This is the
  tightest category-vs-reserved pair in the set. Touching at 10 px they are
  distinguishable, but the difference reads mainly as saturation — "brighter
  pink" vs "duller pink" — rather than as a different color. In isolation, a
  single `orchid` dot could plausibly be taken for the dominant color.
  **Marginal**, not a clean pass.

### Finding the phase did not anticipate

The measurement surfaces a tighter pair than either flagged one, and it is
between two *category* tokens rather than against a reserved color:

- **`iris` `#A46FE2` vs `orchid` `#D562D8`: ΔE 10.1** — the smallest separation
  anywhere in the ten colors. These are the two the user picks *between* in the
  metadata form (step 01.7), which makes the confusion more consequential than a
  category/tonal mix-up. Next tightest category pair is `lime`/`fern` at 16.3.

### The fallback, measured

Substituting the phase's graphite `#7C8698` for `orchid` improves every tight
pair at once:

| pair | as proposed | with graphite |
| --- | --- | --- |
| orchid vs dominant | 14.0 | 27.9 |
| iris vs orchid | 10.1 | 16.2 |
| worst pair in the whole set | 10.1 | 16.2 |

Its cost is not numeric: a desaturated grey dot among five saturated ones reads
as "none" or "disabled" rather than as a sixth category.

The phase's other fallback, a bluer `sky` `#3A8FE0`, raises sky/subdominant from
21.3 to 32.2 — but sky/subdominant already passes, so it addresses a problem the
comparison did not find.

### Verdict and what was applied

**The Pilot chose the fallback.** `orchid` `#D562D8` is replaced by graphite
`#7C8698`, and the token itself is renamed `orchid` → `graphite` in
`LIBRARY_CATEGORY_COLORS`. Renaming rather than repointing is safe *now and only
now*: the save flow does not exist until step 01.8, so no record with
`colorToken: 'orchid'` has ever been written. After 01.8 the same change would be
a migration.

The deciding argument was structural rather than aesthetic. The violet-to-pink
arc already carries four colors in about 100° of hue — accent 229°, `iris` 270°,
`orchid` 298°, dominant 331° — and two of them are reserved and cannot move.
Pushing `orchid` toward pink collides with dominant; pulling `iris` toward blue
collides with accent. No saturated hue resolves it, which also rules out option 3
below without a further pass. Leaving the color wheel was the only real fix.

Rejected alternatives:

- **Keep the six as proposed.** Defensible — every pair is distinguishable side
  by side, and the row already prints the category name as text next to the BPM,
  so the dot reinforces an identity it never carries alone (§12.3). Rejected
  because the color picker in step 01.7 shows the six swatches *without* names,
  and two near-identical purples there let a user believe they chose a different
  color than they did.
- **A different saturated color.** Ruled out by the hue analysis above.

Confirmed after the change: the palette's worst pair anywhere is now
`iris`/`graphite` at ΔE 16.2, level with the pre-existing `lime`/`fern` at 16.3,
and graphite's nearest reserved color is accent at 16.8 — comparable to `sky`'s
17.1, which was never in question. Rendered at 390×844, the graphite dot reads as
a sixth category among five saturated ones, not as a disabled state.

---

## V-B — no nested interactive elements on web (inventory §12.2)

### Approach taken

**Sibling press layer.** The row's load target is an absolutely positioned
`Pressable` that is a *sibling* of the two icon controls, not their ancestor
(`components/library-row.tsx`). The visual content — dot, name, meta line, load
glyph — sits above that layer in a wrapper with `pointerEvents="none"`, so taps
pass through to it; the two 44×44 controls are ordinary siblings painted above.
The `accessibilityActions` alternative was not used.

### Verified in the browser

- **Nesting, whole document:** every interactive selector (`a[href]`, `button`,
  `input`, `select`, `textarea`, `[role=button]`, `[role=link]`,
  `[role=checkbox]`, `[role=switch]`, `[tabindex]:not([tabindex="-1"])`) was
  enumerated and each checked for an interactive ancestor. **97 interactive
  elements, 0 nested** — in the rows and everywhere else on the page.
- **Accessibility tree** (`Accessibility.getFullAXTree`, the tree a screen
  reader consumes): a row contributes exactly three `button` nodes, all
  children of the root web area, none inside another. **Buttons containing
  another button in the whole tree: 0.** After hiding the visual content from
  assistive technology, the row contributes no loose text nodes either.
- **Announced name** for the fourth seeded row:
  `"Idea 4. Harmony. Category SKY. Modified Jul 25, 2026. Loads this harmony into the editor."`
  — name, type, category name, modification date, and the primary action.
  `Loaded` and `Playing` are appended when true.
- **Hit testing** at the row's vertical centre: `elementFromPoint` at x=60 and
  x=200 resolves to the row's load button; at x=318 to `Play Idea 4`; at x=362
  to `Edit Idea 4`. The press layer spans the full row yet never steals a
  control's tap.
- **Keyboard order** within a row: load target → play → edit, all `tabindex=0`,
  in document order. Controls measure exactly 44×44 and are adjacent but
  non-overlapping (x 296–340 and 340–384 at a 390 px viewport).

### Two defects this verification found and fixed

1. `accessibilityHint` is **dropped entirely by react-native-web** — the
   rendered button carries `aria-label` and no `aria-describedby`, and the hint
   never reached the accessibility tree. The primary action is now stated in the
   label itself instead of in a hint no screen reader would read.
2. The row's visual `Text` nodes were exposed separately, so the name, category,
   BPM and date were announced a second time as loose text and the decorative
   `⤓` glyph as a stray character. The visual subtree is now hidden from
   assistive technology (`aria-hidden` / `accessibilityElementsHidden` /
   `importantForAccessibility="no-hide-descendants"`); everything it shows is
   already in the label.

### Not yet done — the screen-reader pass

The phase requires the chosen approach to be **verified with a screen reader**.
What is recorded above is the accessibility tree and the DOM, which is what a
screen reader reads *from* — it is strong evidence, but it is not the same as
hearing VoiceOver or NVDA announce the row, and this environment cannot drive a
screen reader. **This part is open and needs a Pilot pass** (iOS VoiceOver on
the PWA, or macOS VoiceOver in Safari/Chrome), swiping through one row and
confirming: one row item announced with the full sentence above, then the play
button, then the edit button, and no duplicate reading of the name or date.

---

## Other observations from the same session

- **List states exercised live**, not only by reading the code: populated
  (20 harmonies / 3 rhythms seeded through `localStorage`), empty (key removed —
  "Nothing saved yet… clearing your browser data deletes them"), and store
  failure (key set to invalid JSON — "The stored library could not be read.
  Saving is paused to avoid overwriting it. Your current work is unaffected and
  nothing has been overwritten."). In the failure state the collapsed bar shows
  no count, because `· 0` would assert an empty library the app cannot vouch
  for. The `unsupported` state cannot be produced on web by construction; it is
  covered by the store unit tests.
- **Both breakpoints render correctly.** At 320×568 the name truncates with `…`
  and the meta line still fits; at 390×844 nothing wraps.
- **Rhythm page composition.** phase-01.md never names the step that mounts the
  library on the rhythm side; it was done here, in 01.6, with the same
  composition as harmony (`RHYTHM_HEADER_EXTRA = 78`: readout ≈54 + view-mode
  indicator 24, no sequence strip). Recorded as a scope precision, not new
  scope.
- **The section lost its own title.** With both a collapsed bar and an in-flow
  section header, the same heading appeared twice on screen at the same time.
  The bar keeps it; the section starts at its notices and rows.
- **Pre-existing, not caused by this step:** in the headless CDP browser the
  rhythm orbits Skia canvas paints nothing — the canvas is present and correctly
  sized (390×360), the 36 step targets are in the DOM, but the drawing is blank.
  Verified by stashing the step 01.6 changes and reproducing it on the previous
  commit. Not investigated further here; it needs a check on a real device
  before being treated as a real defect.
