# play-library Phase 01 — in-phase blocking verifications

Living record of the verifications that `docs/play-library/phases/phase-01.md`
requires to be performed **during** the phase and recorded with the actual
observation — V-A and V-B at 01.6, then one section per step that carries its own
blocking checks. The final `phase-01-handoff.md` (step 01.11) cites this file.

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

## V-C — metadata sheet and confirmation dialog (step 01.7, inventory §7, §12.4)

### What was built, and what it deliberately cannot do

`components/library-metadata-sheet.tsx` is one form for all three metadata
entries (save-new, save-as-new, edit-details) and `components/library-confirm-dialog.tsx`
is the confirmation surface for every decision that would change stored data.
**Neither writes anything.** CONTINUE hands a draft back to the page; the
dialogs only ask. Confirming shows an explicit placeholder — *"Saving changes to
"Idea 1" is not connected yet — storage is wired in step 01.8."* — because a
step that cannot persist must not look as if it did. Verified below by comparing
`localStorage` byte for byte before and after a confirmed SAVE DETAILS.

### Verified in the browser (390×844 unless stated)

- **Sheet contents and order:** `Close resource details` → `Name` →
  `Category name` → the six swatches (`Ember, warm red` … `Graphite, grey`) →
  `Continue` → `Delete this resource`. **100 interactive elements on the page,
  0 nested** — V-B's invariant still holds with the sheet open.
- **Focus on open:** lands on the sheet container (`DIV`, `tabindex="-1"`),
  inside the sheet — not on the page behind it, and without adding a nameless
  tab stop.
- **Tab is trapped:** after 15 Tabs from a sheet with 11 controls, focus has
  wrapped and is still inside the sheet (`Ember, warm red`).
- **Escape closes the sheet and returns focus** to `Edit Idea 1`, the ⋯ button
  that opened it. The closed sheet is **removed from the DOM**, not merely
  hidden.
- **Refusal without a name:** CONTINUE with an empty name shows *"Give it a name
  so you can find it later."* and **opens no dialog**. Errors appear only after
  CONTINUE has been refused once.
- **Dialog semantics:** `role="dialog"`, `aria-modal="true"`, content
  `SAVE DETAILS` → `CANCEL` → `Dismiss: Save these details?`, **0 nested
  interactive elements**, focus inside the dialog on the prompt so the question
  is announced before the buttons.
- **Three ways out, all returning to the form with typing intact** (the name
  field still read `Renamed idea` in each case): Escape, a backdrop tap, and
  CANCEL. Focus returns to the button that opened the dialog (`Continue`,
  `Delete this resource`).
- **Confirming writes nothing:** after SAVE DETAILS, `localStorage` is
  identical, the dialog and sheet both close, the list still shows `Idea 1`
  unrenamed, and the placeholder notice appears.
- **Delete path:** the DELETE affordance opens a separate destructive dialog —
  *"Delete this resource? / "Idea 2" is removed from this device and cannot be
  recovered. Whatever is open in the editor stays where it is."* — CANCEL
  returns to the form and storage is untouched.
- **320×568:** the six swatches stay on one row at 30×44 each (44 px tall
  targets); CONTINUE ends at y=409 and DELETE at y=457 in a 568 px viewport; the
  dialog card is centred with both 46 px actions fully visible
  (`v017-sheet-320.png`, `v017-dialog-320.png`).
- **Reduced motion** (`prefers-reduced-motion: reduce`, set before the reload
  because `useReducedMotion()` samples at mount): both surfaces open with
  `opacity 1` and `transform none` — no entrance animation — and Escape still
  closes the dialog back to the form.

### Four defects this verification found and fixed

1. **Two controls with the same name.** The bottom sheet's backdrop and the
   sheet's own × both announced *"Close resource details"*. The shared backdrop
   now says `Dismiss …`; the × keeps `Close …`.
2. **The dialog's focus trap landed on the backdrop.** react-native-web focuses
   the *first focusable descendant*, and with the backdrop first in the DOM a
   screen reader opened the dialog by announcing *"Dismiss, button"* instead of
   the question. The card is now first in the DOM and lifted with `zIndex`, the
   backdrop is `focusable={false}`, and the prompt carries `tabIndex={-1}`.
3. **One Escape closed both layers and discarded the edits.** The sheet's
   `keydown` listener ran before react-native-web's Modal `keyup` handler, so a
   single Escape on the dialog also closed the sheet and re-ran its reset
   effect. The sheet now takes a `topmost` prop and ignores the keyboard while a
   dialog is open above it.
4. **A closed sheet left 11 controls in the tab order.** `ReacticxBottomSheet`
   never unmounts its children; the metadata sheet now keeps its own `mounted`
   flag and returns `null` once the 180 ms exit has played.

### The adaptation record (AGENTS.md §14.5)

The dialog is adapted from the published ReactICX Dialog. **Kept:** the
`Modal` + `transparent` + `animationType="none"` shell driven entirely by
Reanimated, the blurred backdrop over a solid tint, and the perspective /
rotateX / translateY / scale entrance with a faster exit. **Not kept, with the
reason recorded in the file header:** the compound
`Dialog`/`.Trigger`/`.Content`/`.Close` API with its own `useState` (open state
is a prop here, so the save state machine and the UI cannot disagree about
whether a write was confirmed); the `TouchableWithoutFeedback` wrappers around
backdrop and content (they nest interactive elements on web, which is exactly
what V-B rules out); `animatedProps` blur-intensity animation (on web
`expo-blur` is a `backdrop-filter`; opacity is animated instead); `skewX` and
`LinearTransition`. **Added, because the published component has none and
§12.4 requires them:** reduced-motion support, plus Escape and focus handling —
the latter comes from `Modal` itself on react-native-web. No parity claim is
made beyond this list.

### Environment note — not a product defect

Under headless Chrome this dev build routinely delivers a 190 ms `setTimeout`
about a second late (Skia canvases on a software renderer, plus background-tab
timer clamping). Every exit here is timer-gated, so an unmount that is correct
can look stuck. The first reading of "the dialog backdrop does nothing" was this
and nothing else: instrumenting the effect showed the timer firing 1.1 s late,
after which the dialog closed normally. The verification harness now waits on a
condition rather than a fixed delay, and Chrome is launched with
`--disable-background-timer-throttling`. Nothing in the app was changed for it.

### Device pass — done

The Pilot ran the flow on a phone against the LAN dev server on 2026-08-02 and
reported it correct: ⋯ opens the sheet, CONTINUE reaches the confirmation, the
three ways out return to the form, DELETE opens its own destructive dialog, and
confirming shows the "not connected yet" placeholder. This covers the touch
behaviour a synthetic mouse event cannot judge — drag-to-dismiss and the 44 px
swatch targets.

Rows only exist once something is stored, and storing lands in 01.8, so the
library is empty on any real device today. The pass therefore needed a
throwaway same-origin page (`public/dev-seed.html`) to put example records in
`localStorage`. It was **deleted after the pass and never committed**; it
imported nothing from the app and only wrote the document the store reads. Any
later manual pass before 01.8 needs the same scaffold again.

### Not yet done

The sheet and both dialogs still need the same **screen-reader pass** that V-B
is waiting on.

---

## V-D — save, overwrite, save as new, edit, delete (step 01.8, inventory §7)

Performed 2026-08-02 on the same harness (headless Chrome over CDP, 390×844,
`deviceScaleFactor` 2), in three scripted runs of **64 assertions, all passing**.
Every run starts from `localStorage.clear()` and builds its fixtures the way a
user would — tapping chords, typing into the sheet, confirming the dialog —
rather than writing records directly, so the flows under test are the ones that
produced the data being asserted on.

### What was built

SAVE sits beside the transport, always on screen, acting on the side that is
showing; the sticky summary bar keeps the label and count. The page owns one
flow state machine (`closed → choose → form → confirm → delete → error`)
that every write goes through. Nothing writes without a confirmed dialog action.
Concurrent writes are impossible: a single in-flight guard drops a second
confirmation while the first is still running.

- **New resource:** SAVE → sheet → CONTINUE → *"Save to your library?"* → SAVE.
- **Already saved:** SAVE → *"This one is already saved"* → OVERWRITE (confirmed
  in that same dialog, no second step) / SAVE AS NEW (sheet prefilled) / CANCEL.
- **Edit details:** ⋯ → the same sheet → CONTINUE → *"Save these details?"* →
  SAVE DETAILS.
- **Delete:** only from inside the sheet, through its own destructive dialog.
- **Failure:** one non-dismissible dialog, *"Nothing was changed"*, whose single
  BACK action returns to the exact question or form the user was in.

### Verified in the browser, flow by flow

**V-01 — create and persist (`v018-a`, `v018-c`).** A harmony typed as
`Verse loop` / `DRAFTS` is stored with the three chords that were in the editor
(`C, Am, F`), both timestamps, and the metadata as typed; the success notice
appears only after the write. It **survives a reload** and is listed again. The
rhythm side stores the same way, with the layers as played
(`pulse:4, click:5, air:3` active steps) and its own BPM.

**V-02 — overwrite (`v018-a`).** After adding a fourth chord, OVERWRITE keeps
one record on the same `id`, **preserves `createdAt`**, advances `updatedAt`
(`…243955 → …247378`), replaces the payload with the four-chord sequence, and
leaves name and category untouched.

**V-03 — save as new (`v018-a`).** The sheet opens prefilled with the original's
name; the confirmation states *"…will be saved under DRAFTS as a new resource.
"Verse loop" is left exactly as it is."*; both records end up present, the copy
with a new `id` and a new `createdAt`, and the original's payload **and**
`updatedAt` byte-identical to before.

**Edit metadata (`v018-b`).** Renaming to `Renamed idea` / `KEEPERS` changes name
and category and advances `updatedAt`, while `createdAt`, the payload and the BPM
are unchanged — the promise the dialog makes, *"The music itself is not
changed."*, checked against storage rather than against the copy.

**V-07 — delete the loaded resource (`v018-b`).** After DELETE the record is gone
(0 records), the notice says the music is *"still open in the editor as unsaved
content"*, and the editor still reads `READY · 3 CHORDS`. The sheet the delete
was confirmed from closes on its own (516 ms), and only then is the next
assertion made: pressing SAVE opens **SAVE HARMONY**, offers **no overwrite**,
and the form carries the default suggestion `Idea` rather than the deleted
record's name — the side really did become new, unsaved content. (The first
version of this check asserted through the sheet that was still fading out and
would have passed on a page that did nothing at all; it was rewritten to wait
for the close first.)

**V-08 — storage failure (`v018-b`).** With `localStorage.setItem` throwing
`QuotaExceededError`, a confirmed OVERWRITE shows *"Nothing was changed / Browser
storage is full, so this resource was not saved."*, storage is byte-identical to
before, **no success message appears**, and neither Escape nor a backdrop tap
dismisses the dialog. BACK returns to *"This one is already saved"*, CANCEL
leaves the editor intact at `READY · 3 CHORDS`. Repeated from inside the form,
BACK returns to the sheet with the typing still there (`Typed but unsaved`).

**V-10 — the 200-record cap (`v018-b`, `v018-c`).** At 200 harmonies a confirmed
SAVE is refused with *"The library is full. Delete a resource before saving
another."*; **nothing is evicted** (still exactly 200) and the new resource is
not stored. With the harmony side full, the rhythm side still saves normally and
shows no cap message — the cap is per side, as the unit tests specify.

### A product decision this step made

`validateHarmonyPayload` accepts `entries: []`, so nothing in the store stops an
empty save. Saving an empty side is refused in the page instead — *"Add at least
one chord before saving this harmony."* and *"Turn on at least one step before
saving this rhythm."* — with nothing written. This is a judgement call, not
something §7 states; flagged for the Pilot to keep or drop.

### Two defects found and fixed in the save flow

1. **The collapsed bar could never appear.** The parallax overlay stays
   `pointer-events: none` until the header is scrolled past, and collapse needs
   `headerHeight + contentHeight − paneHeight ≥ headerHeight − overlayHeight`.
   With an empty or nearly empty library the content is too short to scroll that
   far — measured `scrollTop` maxed at 110 against a 456 threshold — so the bar
   and anything in it stayed permanently out of reach.
   `components/parallax-header-scroll.tsx` now floors the content at
   `paneHeight − overlayHeight`, so any pane can be scrolled into its collapsed
   state.
2. **SAVE was where nobody would find it.** With defect 1 fixed the control was
   reachable, but only at the very last pixel of scroll: measured at 390×844 with
   an empty library, `opacity` was 0 at 0 %, 25 %, 50 % and 75 % of the pane's
   502 px range and reached 1 only at 100 %. The Pilot found this immediately on
   a phone — *"no tengo botón para guardar ni armonía ni ritmo"* — which is the
   correct verdict: a control that only exists at the bottom of a scroll, on a
   screen whose top half is the instrument you have just been playing, is not
   offered at all. **SAVE now sits beside the transport**, in the row that is on
   screen at every scroll position and on both pages, and saves the side that is
   showing (`SaveControl` in `src/app/index.tsx`); the collapsed bar goes back to
   label and count only, which also keeps V-B's no-duplicate-names rule.
   phase-01.md says the button "lives in the header area beside the
   creation/playback controls, in the sticky summary bar" — the two halves of
   that sentence point at different places, and this took the first half, since
   the second one measurably fails. Flagged for the Pilot.

### The adaptation record for this step (AGENTS.md §14.5)

This step introduces **no new adapted ReactICX component**. It composes the
surfaces adapted in 01.6 and 01.7 (bottom sheet, dialog, sticky bar) and adds
plain `Pressable` controls; the §14.5 records for those components in V-C stand
unchanged. No parity claim is made for the flows themselves — they follow
inventory §7, which is this repository's own specification.

### Environment notes — not product defects

- **A dispatched Escape drops the page out of Chrome's foreground timer class.**
  `setTimeout`, `setInterval` and `requestIdleCallback` all stop while
  `requestAnimationFrame` keeps running at 60 fps, and `visibilityState` still
  reports `visible`, so every timer-gated unmount in the app looks stuck. Proven
  with counter canaries plus a control run on `about:blank` (which does not
  freeze), and undone by `Page.bringToFront` + `Emulation.setFocusEmulationEnabled`.
  The harness now re-foregrounds after each key press and while polling. This is
  the same family of artifact recorded in V-C; nothing in the app was changed
  for it.
- **The sheet mounts before it finishes sliding up**, so for a few frames its
  lower controls are still below the viewport and a synthetic click at their
  measured position lands outside the window. The harness now waits for the last
  control to be fully on screen. A human tapping a visible button is unaffected.
- **One tap on ⋯ in a long run did not open the sheet** and the retry did. A
  dedicated probe reopened the same sheet at 300 ms, 1 s and 2.5 s after closing
  it, three times out of three, so this is recorded as a harness mis-click
  (measure and dispatch are separate steps, and a notice banner clearing between
  them shifts the rows), not as a swallowed first tap. Worth a second look if it
  ever shows up on a device.

### Not yet done after this step

Load and the dirty indicator are step 01.9, so V-04 is untouched here. V-05,
V-06 (quick-play), V-09 in a browser, and V-11..V-14 for these flows remain, as
does the **screen-reader pass** V-B and V-C are waiting on.

---

## V-04 — load and dirty-state protection (step 01.9, inventory §7, §8)

Performed 2026-08-02 on the same harness (headless Chrome over CDP, 390×844,
`deviceScaleFactor` 2), in two scripted runs — harmony (47 assertions) and
rhythm (37 assertions) — **84 assertions, all passing**. Both runs seed their
fixtures straight into the store key and then reload, so what is being asserted
is the *load* path reading records it did not itself write.

### What was built in 01.9

Pressing a row loads it. LOAD stops playback, replaces the side's content,
applies the saved BPM, restores the scale on harmony (`{ rootPc, mode }`
resolved against `SCALE_OPTIONS`) and the steps and sounds on rhythm, sets the
loaded id and the baseline, and leaves the side clean. There is no "apply
tempo" toggle.

Dirty state is **computed**, never flagged: each side's current snapshot is
normalized and compared against the baseline captured at load or save. It shows
in two places — an `UNSAVED` indicator beside SAVE for the side on screen, and
`UNSAVED CHANGES ·` on the loaded resource's own row, both in words rather than
by colour alone. Before any operation that would discard modified content —
loading another resource on the same side, clearing the sequence, or applying a
capture — a dialog asks, with **DISCARD AND CONTINUE** and **CANCEL**.

### Verified in the browser, both ways

**Load onto a clean side asks nothing (`v019-a`, `v019-b`).** Loading `Beta`
restores its three chords, its BPM 96 and `C DORIAN`; loading `Groove` restores
`E(7,16) E(5,12) E(3,8)`, BPM 84 and *"Pulse CAJÓN, Click WOOD, Air SHAKER"* —
the sounds read back off the control that names them, not off the store. No
dialog appears in either case, and the row reports `Loaded`.

**LOAD replaces, never appends (`v019-a`).** Loading the same three-chord
resource a second time leaves three chords, not six.

**Dirty is computed, not flagged (`v019-a`, `v019-b`).** Adding a chord raises
the indicator (*"This harmony has unsaved changes."*) and marks the row;
deleting that same chord clears both, because the snapshot matches the baseline
again. On rhythm, toggling `Pulse step 2` on and back off does the same
(`E(7,16) → E(8,16) → E(7,16)`). Nothing tracks "was edited"; only the
comparison decides.

**V-04 both ways (`v019-a`, `v019-b`).** With the side dirty, loading another
resource opens *"Discard unsaved changes? — "Beta" has changes you have not
saved. Loading "Gamma" replaces them, and they cannot be recovered."* CANCEL
loads nothing at all: the chords, the BPM, the loaded identity and the dirty
state are exactly as before. DISCARD AND CONTINUE performs the load and the
new side is clean (`Gamma`: 1 chord, BPM 140, `C LYDIAN`; `Delta`:
`E(2,8) E(9,16) E(1,4)`, BPM 132, *"Pulse CONGA, Click KIT, Air SUB"*). With
the side clean, the same press loads immediately with no dialog.

**Clearing is protected (`v019-a`).** CLEAR on a clean loaded side empties it
with no question (and the side then correctly reads as dirty, since it no
longer matches what is stored). CLEAR on a dirty side asks first, naming the
operation — *"Clearing the sequence replaces them…"* — and CANCEL keeps all
four chords.

**Playback stops before state is replaced (`v019-a`).** With the transport
`PLAYING`, a confirmed load leaves it stopped.

**The two sides are independent (`v019-b`).** A dirty harmony does not gate a
rhythm load, and loading a rhythm leaves the harmony's content, loaded id and
dirty state untouched — both rows carry their own state simultaneously
(`Alpha … Unsaved changes` and `Groove … Unsaved changes`).

**Switching sides discards nothing and asks nothing (`v019-a`).** Moving the
pager to rhythm and back opens no dialog and keeps all four chords and the
harmony's dirty state. The indicator beside SAVE reports the side *on screen*,
because SAVE saves the side on screen — so on the rhythm page the harmony badge
is absent by design, while the harmony's own row keeps showing `Unsaved
changes`. (The first version of this check asserted the badge stayed visible
across the switch. That expectation was wrong, not the app; it was rewritten to
assert what the phase actually requires.)

**Saving still clears the state (`v019-a`, `v019-b`).** OVERWRITE writes the
editor's content and the current BPM, and the side goes clean immediately —
the baseline moves to what was just written.

### A product decision 01.9 made

The phase defines the guard over "modified content", which strictly means a
loaded resource whose snapshot has drifted from its baseline. This step also
guards **content that was never saved at all**: a harmony with chords in it or
a rhythm that differs from the app's opening pattern, with no loaded id, gets
the same dialog under a different heading — *"Discard unsaved content? — The
harmony in the editor has never been saved. Loading "X" replaces it, and it
cannot be recovered."* Without it, the very first load of a session would
silently destroy whatever the user had built before opening the library, which
is the exact loss the dialog exists to prevent. Flagged for the Pilot to keep or
drop; the strict reading is a one-line change in `riskFor`.

The rhythm side's "never saved" test compares against the app's opening pattern
rather than against emptiness, because unlike harmony — which starts with no
chords — the rhythm page opens on a default pattern that is the app's, not the
user's. The shared BPM is excluded from that one comparison, so loading a
harmony (which moves the BPM) does not make an untouched rhythm page ask a
question about content the user never wrote.

### A documented consequence, asserted rather than hidden

BPM is global and belongs to **both** snapshots (inventory §8), so loading a
resource on one side can legitimately dirty the other. `v019-b` asserts it
rather than working around it: after loading `Delta` (132) the loaded harmony
`Alpha` correctly reports unsaved changes, because the harmony that is stored
was saved at 96. This is the honest consequence of one tempo for the whole
session, and it is what the indicator is for.

### Two load-path edge cases, stated instead of patched

Neither can be produced by records this build writes, and both would show up as
a side that reads dirty the instant it is loaded:

1. **A rhythm payload missing a role.** The rebuild maps the saved layers by
   role onto the app's three orbits; a role with no saved layer gets an
   all-zero pattern rather than the app default, so nothing invents steps the
   record does not contain.
2. **A harmony whose stored root has no `SCALE_OPTIONS` entry.** The scale is
   resolved by exact `{ rootPc, mode }`; failing that, it falls back to the same
   mode at an available root and the notice says so — *"Its key is not available
   in this build, so the mode was restored at C DORIAN."* — rather than loading
   silently at the wrong key.

### The adaptation record for 01.9 (AGENTS.md §14.5)

No new adapted ReactICX component. The dialog is the surface adapted in 01.7,
reused unchanged; the indicator is a plain `View`/`Text` pair. No parity claim
is made for the load or dirty-state behaviour — it follows inventory §7 and §8,
which are this repository's own specification.

### Not exercised in a browser here

- **The capture-apply guard.** Both capture-apply handlers are wrapped in the
  same guard, but reaching them requires a real microphone signal, which this
  harness cannot produce. The wrapper is a two-line composition of the same
  `guardDiscard` the other three paths exercise; it still deserves a device
  pass.
- **A sound change as the dirty trigger.** The runs dirty the rhythm by toggling
  steps. `soundId` is part of the normalized snapshot (covered by the
  `library-snapshot` unit tests) and its *restoration* is asserted live, but no
  browser run changes a sound and watches the indicator.

### Not yet done after 01.9

V-05 and V-06 (quick-play) are step 01.10. V-09 in a browser and V-11..V-14 for
these flows remain, as does the **screen-reader pass** V-B, V-C and now V-04 are
waiting on: the indicator and the row marker are new text for a screen reader to
announce, and the discard dialog is a new interruption to check focus handling
on.

---

## V-05 / V-06 — quick-play from the library (step 01.10, inventory §7, §11)

### What was built in 01.10

Quick-play sounds a **saved record**, not the editor. Pressing ▶ on a row builds
a playback snapshot out of that record alone — its own entries or layers, its
own saved BPM — and sends it through the same `playbackRequest` token as every
other playback, so the last request wins and a stale one cannot resurrect
itself. Pressing ■ on the same row, or the global STOP, silences it.

The step's real content is an **explicit audio source**. Before 01.10 the app
only knew *that* it was playing; now it knows *what* is playing (`editor`, or a
record with its id and name), and that one fact is what makes the transport
label, the row's Stop state and every live re-apply agree with each other. The
nine live re-apply guards that used to ask `playingRef.current` now ask
`editorIsSounding()`, so editing a chord while a saved row is sounding no longer
hijacks the engine — the edit lands in the editor and the row keeps playing.

### Verified in the browser, by measuring the audio graph

`v0110-a.mjs`, 390×844, three seeded records: `Alpha` (harmony, 96 BPM) and two
rhythms with an **identical pattern** and doubled tempo, `Slow` (84) and `Fast`
(168). 35 assertions, all PASS.

A Web Audio probe is installed with `Page.addScriptToEvaluateOnNewDocument`,
before any app script runs: it wraps `AudioBufferSourceNode`, `OscillatorNode`
and `ConstantSourceNode` `start()`, and proxies the `AudioContext` constructor.
So "it played" is a count of scheduled voices, not a reading of the app's own
label — the app is not asked to confirm itself.

- **It sounds.** Quick-playing `Slow` scheduled **21 voices in 2.5 s** with the
  context in state `running` — all of them sample voices, which is what a rhythm
  should be made of.
- **At the saved BPM, not the editor's.** Same pattern, doubled tempo:
  **5.20 voices/s** for `Slow` (84 BPM) against **10.20 voices/s** for `Fast`
  (168 BPM) — a ratio of **×1.96** over two five-second windows. The editor sat
  at 96 BPM throughout and neither reading is near it.
- **V-06, STOP stops it.** After the global STOP, the counter was reset and the
  next **2.5 s scheduled exactly 0 voices**. Pressing ■ on the sounding row
  instead: **0 voices** as well.
- **V-05, the editor is untouched.** With `Alpha` loaded and one unsaved edit on
  top, the BPM, the three rhythm readouts, every row label (Loaded / Unsaved
  changes) and the *entire* stored library JSON were byte-identical before,
  during and after four quick-plays. End to end — same page, transport idle —
  the chord count, the unsaved badge and the scale were also exactly as left.
- **It does not mix in the other side.** The editor's rhythm was on and is
  sample-based; quick-playing the harmony `Alpha` produced **6 oscillator voices
  and 0 buffer voices**. Had quick-play merged the editor's current mix, sample
  voices would have appeared. They did not — measured, not argued.
- **The engine is not hijacked mid-play.** Adding a chord while `Slow` sounded
  left the transport on `LIBRARY · "Slow" PLAYING · EDITOR UNCHANGED`, scheduled
  **13 buffer voices and 0 oscillator voices**, and the added chord was still in
  the editor afterwards (4 chords → 5).
- **The transport says which is which.** `LIBRARY · "Slow" PLAYING · EDITOR
  UNCHANGED` while a row sounds, `HARMONY + RHYTHM PLAYING` when the editor's
  own PLAY runs (36 voices: 19 buffers + 17 oscillators — both sides).
- **One thing sounds at a time.** Quick-play on a second row moved the label to
  `"Fast"` and the first row stopped claiming to play; quick-play started over
  editor playback took the transport over; the loaded row stayed `Alpha`
  throughout — loading and sounding never got confused for one another.

### A product decision 01.10 made

**The channel toggles are ignored by quick-play.** H/R mute the editor's mix; a
quick-played record is not the editor's mix, so muting harmony in the editor
does not silence a quick-played harmony. The alternative — letting the editor's
toggles filter a saved record — would make ▶ produce silence for reasons the row
gives no sign of. Quick-play is "hear what is saved here", so it plays what is
saved there.

### An honest limit — this is measurement, not listening

Everything above is the audio *graph*: voices scheduled, at what rate, of which
kind, in a running context. It proves that quick-play reaches the engine, at the
saved tempo, without dragging the editor in. It does **not** prove the result
sounds right — wrong samples, a bad mix or an inaudible level would pass every
assertion here. The Pilot's ear on a device is still required for V-05, and this
section does not claim otherwise.

### The adaptation record for 01.10 (AGENTS.md §14.5)

No new adapted ReactICX component. The row's sounding state is a style branch on
the control built in 01.6. The audio source type and the snapshot it feeds are
this repository's own design, made necessary by the single-engine constraint;
ReactICX has no equivalent to adapt from and no parity claim is made.

### Not exercised in a browser here after 01.10

- **A record whose chord this build cannot play.** `sequenceFromPayload` returns
  `null` and the notice says so, but seeding such a record requires a pitch class
  and quality outside the built faces; only the unit-tested path covers it.
- **A saved record with nothing audible in it** (all steps zero, or every chord
  muted): the `hasPlayableAudio` branch is shared with the editor's transport and
  covered there, not re-driven from a row here.

### Not yet done after 01.10

V-09 in a browser and V-11..V-14 remain, along with the **screen-reader pass**
now owed for V-B, V-C, V-04 and the row's new `Playing.` / `Stop <name>` states,
and the device pass on the capture-apply guard.

---

## V-08 / V-09 / V-10 / V-11 — failure paths and both breakpoints (step 01.11)

`v0111-a.mjs`, 32 assertions, all PASS. These are the matrix rows that can be
closed without a device; the four that cannot are listed in
[`phase-01-handoff.md`](phase-01-handoff.md).

### V-09 — a partially corrupt document

A document of six records was written straight to the storage key: two sound
ones and four damaged, each damaged differently — an unknown `type`, a BPM of
4000, a payload that is a string instead of an object, and a record with no
`id`.

- Both survivors loaded and are listed by name.
- The loss is stated with a count, in words: *"4 saved items could not be read
  and were skipped. The rest of your library is intact."* — the user is not left
  to infer it from a shorter list than they remember.
- No damaged record appears anywhere as usable.
- Reading did not rewrite the document: the stored string was byte-identical
  afterwards.
- Saving was **not** paused, correctly — this document was readable. That block
  is for a document that fails to parse at all, which is a different state.

### The consequence that follows, asserted rather than left implicit

A save after that read **rewrites the document without the entries it could not
read**: six records in, three records out (`After corruption`, `Keeper one`,
`Keeper two`). The user was told at load time that four items were skipped, and
the save is the moment that becomes permanent — with no second warning at the
moment of loss. Defensible, since the entries were unreadable in the first
place, and recorded in the handoff as Phase 02 carry-over rather than patched
here.

### V-10 — the 200-record cap

With 200 harmonies stored, a confirmed SAVE was refused with *"The library is
full. Delete a resource before saving another."* Exactly 200 records remained —
**nothing was evicted to make room** — the new one was not written, no success
was claimed, and the chord was still in the editor afterwards. (The per-side
half of this row was verified separately at 01.8: with harmony full, rhythm
still saves.)

### V-08 — storage that fails, in the two ways it fails

**Full.** With `setItem` throwing `QuotaExceededError`, the confirmed save shows
*"Nothing was changed / Browser storage is full, so this resource was not
saved."*, nothing is written, no success is claimed, and the editor still holds
its two chords.

**And recoverable from where the user is standing.** The failure dialog stays up
with the filled-in sheet still behind it, so the retry is BACK then Continue —
not filling the form again. With storage working, that retry saved. (The first
version of this check tried to start a fresh save and timed out on a dialog the
app was right to keep open; the harness was wrong, not the app.)

**Blocked.** With `localStorage` itself throwing on access — installed before any
app script runs — the app still comes up, says *"Browser storage is unavailable,
so the library cannot be read or saved. Private browsing or blocked site data is
the usual cause."*, and does **not** show "Nothing saved yet": an empty library
is a claim, and it would be a false one here.

### V-11 — 320×568 and 390×844

At both sizes, with six records listed: the list renders all six, the page has
**no horizontal overflow** (`scrollWidth - innerWidth = 0`), and both row
controls measure a full **44 × 44**.

69 elements extend past the right edge at both widths — and that number is the
same at 320 and at 390, which is what gave it away: they are the pager's other
page and the chord strip, both parked off-screen inside horizontal scrollers on
purpose. Counting only elements with no scrollable ancestor, the number that
matters is **0**: nothing overflows where it cannot be reached.

---

## Channel tray vs. the transport — defect found on a device

**Reported by the Pilot, on a phone.** Quick-play a saved rhythm from its row,
then stop it with the bottom transport chip: the secondary `HARMONY` / `RHYTHM`
chips slid out on the press that *stopped* the sound and stayed on screen next
to a chip reading `▶  PLAY`. Those chips are supposed to appear only while the
transport is engaged.

**Cause.** `StackedChips` — the adapted ReactICX component — kept its own `isOpen`
and inverted it on every trigger press. That is correct where the trigger is the
only thing that can change what the tray describes. Here it is not: playback also
starts and stops from the library rows, so the count and the transport drifted
apart by exactly one press. Quick-play started the sound without a trigger press;
the next press stopped the sound *and* flipped the tray open.

**Fix.** `StackedChips` gained an optional `open` prop. When it is given, the
owner decides and the trigger no longer toggles (`isOpen = open ?? selfOpen`, so
the published uncontrolled behaviour is untouched for any other caller). The page
holds `channelTrayOpen` and drives it from the transport, not from presses:
opened when the editor starts playing and when the transport refuses for want of
sound, closed on every stop path, on a hard audio error, and on quick-play.

Two of those deserve their reason stated. The refusal path opens the tray on
purpose — muting both channels is one way to reach *"NO SOUNDS AVAILABLE"*, and
the toggles that undo it live inside the tray. Quick-play closes it on purpose,
because H/R are the editor's mix and a played record ignores them (§10): leaving
them out would offer a control that does nothing to what is sounding.

**Measured** (`tray-fix.mjs`, 390×844, 23/23 pass). The tray is read off the
rendered page — the animated container's opacity and `pointer-events`, plus
whether the chip inside it is actually hit by `elementsFromPoint`, because a
transparent tray that still swallowed taps would be a different bug with the same
screenshot.

| Sequence | Tray | Chip |
| --- | --- | --- |
| First paint | closed, opacity 0, not hittable | `▶  PLAY` |
| Editor PLAY | open, opacity 1, hittable | `■  STOP` |
| HARMONY tapped while open | stays open, label flips to `HARMONY` | `■  STOP` |
| Editor STOP | closed | `▶  PLAY` |
| Quick-play `Slow` | closed | `■  STOP` |
| **Transport STOP after quick-play** | **closed** — the reported defect | `▶  PLAY` |
| Editor PLAY, then quick-play under it | closed | — |
| Row's own Stop | closed | `▶  PLAY` |
| Both channels muted, PLAY pressed | open, so the mute can be undone | `▶  PLAY` |

The same harness was run once against the pre-fix code: the row under test
failed there with `opacity 1, hittable true`, which is the Pilot's report
reproduced, along with two further failures from the same off-by-one press
count. A check that cannot fail proves nothing, so this one was made to fail
first.

**Not covered by this run.** Whether the animation *feels* right on a phone, and
the haptics that go with it. Both need the device.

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
