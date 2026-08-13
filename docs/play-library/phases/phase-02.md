<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# Phase 02 — Library completion: collapse, marquee, polish, and the two open risks

**Initiative:** `play-library`
**Branch:** `play-library/phase-02`
**Date scoped:** 2026-08-03

**Purpose:** Complete the library's visual and interaction layer — definitive
collapse mathematics and sticky summary, the marquee, nested-scroll and
transition polish — while closing the two risks Phase 01 left open: entries that
could not be read are silently dropped by the next save, and four acceptance
rows still have no device evidence.

**Gate:** Phase 01 is complete and committed on `play-library/phase-01`
(`a9c4a8f`), its handoff exists at
`docs/play-library/handoffs/phase-01-handoff.md`, and
`docs/play-library/inventories/phase-02-inventory.md` — produced by step 02.1 —
is approved by the Pilot before step 02.2 begins. The superseded
recommendations in `phase-01-inventory.md` §16 remain out of effect.

**Expected phase result:** The library reads as finished rather than as
sufficient: the instrument collapses to a definitive sticky summary at both
breakpoints, long names scroll on the active row instead of being cut, the
vertical list and the horizontal pager no longer compete for a gesture, and
motion respects the system setting. A document with unreadable entries can no
longer lose them without the user being told at the moment it happens. All
fourteen matrix rows plus V-A and V-B carry evidence, including the four that
need a device, and ADR 0036 becomes ratifiable.

---

## Authority and references

- `AGENTS.md` hard invariants, all unchanged and all live in this phase:
  - `packages/music-core` stays pure;
  - microphone, Web Audio, and platform access stay in `packages/audio`;
  - native and web adapters remain separate;
  - audio starts only after an explicit user gesture;
  - **playing state and Stop are always obvious** — the reason the transport
    stays pinned outside the scroll container, which no collapse tuning in this
    phase may change;
  - **ports cite the exact reference source and include parity tests.** This
    invariant applies with full force to the Marquee, whose source **is**
    published in full (`phase-01-inventory.md` §14.3) — unlike the Parallax
    Header, where §14.5 records precisely what could not be demonstrated.
- `phase-01-inventory.md` §13.3 — the agreed contents of this phase.
- `phase-01-handoff.md` — carry-over list and the four owed verifications.
- `phase-01-verifications.md` — the measured baseline every visual change in
  this phase must not regress.
- **ADR 0036** (Proposed) — ratifiable at the end of this phase, not before.
- **ADR 0037** (to be opened in step 02.2) — what a save does with entries the
  reader could not parse.

## Scope

1. Final collapse and parallax mathematics, tuned at 320×568 first.
2. The definitive sticky summary.
3. Marquee for long names on the active row.
4. Nested vertical scroll against the horizontal pager, and the orbit-rotation
   gesture against the vertical axis.
5. Transitions, reduced-motion behaviour, responsive polish.
6. Unreadable entries are not silently discarded by a later save.
7. The four device verifications, and final visual evidence.

## Out of scope — do not build these

- Export, import, backup, cloud sync, accounts, servers.
- Global category management, filters, free colour picking.
- Sorting beyond most-recently-modified.
- Combined harmony + rhythm resources.
- Native persistence of any kind. The native adapter keeps returning
  `unsupported`.
- A general refactor of `src/app/index.tsx`. It is 2,075 lines and that is a
  real problem, but it is not this phase's problem — see "Partial coverage from
  prior phase".

## Non-negotiable constraints

- **Zero new dependencies.** A polish phase is exactly where a gradient, an
  animation helper, or a marquee package gets reached for. None of them.
  `react-native-reanimated`, `react-native-worklets`, `expo-blur` and
  `expo-haptics` are already installed and are the whole toolbox.
- **The native adapter never fakes success**, in any step.
- No parity claim that cannot be demonstrated from a published source.
- Audio behaviour is not declared verified because it compiled. Where a step
  changes anything the transport can hear, it says so and the Pilot listens.
- No commit, push, merge, or PR without explicit Pilot authorization.

---

## Step 02.1 — Inventory

PROMPT → Read `phase-01-inventory.md` (particularly §11, §13, §14.3), the Phase
01 handoff and verifications, `components/parallax-header-scroll.tsx`,
`components/library-section.tsx`, `components/library-row.tsx`, the pager and
gesture surfaces in `src/app/index.tsx` and `components/tonnetz-artifact.tsx`,
and `packages/storage/src/library-store.web.ts`. Produce
`docs/play-library/inventories/phase-02-inventory.md` and **stop**. Write no
code, change no component.

Implementation requirements:

- Measure the current collapse: header height, overlay threshold, parallax rate,
  and what the sticky bar shows at each scroll position, at **320×568 and
  390×844**. Numbers, not adjectives.
- State the vertical budget at 320×568 with the collapsed bar showing, and what
  it leaves for the list.
- Record where the horizontal pager, the vertical list, and the instrument's own
  gestures overlap, and which of them wins today. (Measured at 02.1: the only
  instrument gesture beyond taps is the Tonnetz pinch; there is no
  orbit-rotation gesture, and the wording here was corrected on 2026-08-04 for
  the same reason as A-02-05.)
- Record the marquee's published specification and which of its behaviours are
  parity-testable, given the source is published in full.
- Resolve or explicitly surface these open decisions:
  - **OD-1** — HTTPS on a device: a one-off documented procedure, or a committed
    zero-dependency script under `scripts/`. **Resolved 2026-08-04**: a
    committed `scripts/serve-https.mjs`, built in step 02.7.
  - **OD-2** — the definitive sticky summary's exact contents: state, SAVE, the
    unsaved indicator, and whether the transport readout is duplicated there.
    **Resolved 2026-08-04**: the bar carries identity, SAVE stays on the
    transport row, and `phase-01-inventory.md` §13.1 is amended to record the
    departure as a justified exception rather than leaving it implicit.
  - **OD-3** — unreadable entries at save time: warn the user at the moment of
    loss, or carry them through the write untouched. Names the ADR 0037
    decision. **Resolved 2026-08-04**: warn at the moment of loss.
  - **OD-4** — marquee parity: which published behaviours get parity tests, and
    which documented adaptations (two copies, active row only, reduced motion)
    are deviations rather than gaps. **Resolved 2026-08-04**: the offset
    arithmetic is extracted into `packages/` as a pure function and parity-tested
    against the published source; the component itself is browser-verified and
    every adaptation is documented in the §14.5 style.
  - **OD-5** — reduced-motion standard for the collapse and the transitions.
    **Resolved 2026-08-04**: motion off, function intact. The bar switches on at
    the threshold instead of fading, the marquee does not mount, transitions are
    instant — and the header still collapses, so nothing becomes unreachable.
  - **OD-6** — added at step 02.1 by measurement, not anticipated here: the two
    sides collapse at thresholds 62–108 px apart because their headers differ in
    height, so the sticky bar arrives at a different point on each side.
    **Resolved 2026-08-04**: keep the per-side thresholds — the headers genuinely
    differ — but unify the bar's *arrival* by making its fade a fraction of each
    side's own travel instead of a fixed 24 px, so a swipe between sides does not
    read as a defect.
- List what this phase must **not** regress, citing the Phase 01 verification
  sections by name.

Validation:

- `pnpm lint` (docs-only step; the gate still runs clean).
- Every open decision is either resolved with a reason or listed as needing the
  Pilot.

Expected result:

- An inventory the Pilot can approve or correct without reading any source file.

CHECKPOINT → Commit message:
`docs(play-library): Phase 02 step 02.1 — inventory`

**Pilot approval of the inventory is mandatory before step 02.2.**

---

## Step 02.2 — Unreadable entries survive a save, or their loss is announced

PROMPT → Implement the OD-3 decision in `packages/storage/` and the state that
consumes it, and open `docs/adr/0037-<slug>.md` recording it. Touch nothing
visual. This step is first because it is the only one in the phase where being
wrong loses a user's work.

Implementation requirements:

- The behaviour measured in Phase 01 — a six-record document with four damaged
  entries becomes a clean three-record document on the next save, with no second
  warning — must no longer be possible silently.
- Pure logic in `packages/music-core` or `packages/storage`; no UI decisions
  encoded in the store.
- The unreadable-document write block from Phase 01 is untouched: a document
  that failed to parse **entirely** is still never overwritten.
- Unit tests for the new path, including the exact Phase 01 scenario as a
  regression case.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- A browser run that reproduces the Phase 01 scenario against the new behaviour
  and records the record count in and out.

Expected result:

- Loading a partially corrupt document and then saving either preserves the
  unreadable entries or tells the user, in words, what is about to be lost.

CHECKPOINT → Commit message:
`feat(play-library): Phase 02 step 02.2 — unreadable entries are not silently dropped`

---

## Step 02.3 — Definitive collapse and sticky summary

PROMPT → Tune `components/parallax-header-scroll.tsx` and the sticky summary to
the OD-2 decision, at 320×568 first and 390×844 second.

Implementation requirements:

- The transport stays pinned outside the scroll container. This is an
  `AGENTS.md` invariant, not a layout preference.
- The collapse is driven by measured heights, not by constants that happen to
  work at one width.
- The sticky summary carries what OD-2 says it carries, and the unsaved
  indicator keeps reporting the side on screen (Phase 01 decision, unchanged).
- Reduced motion is honoured per OD-5.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web`.
- Browser measurement at both breakpoints: header travel, the scroll offset at
  which the bar appears, the list rows visible at rest and collapsed, and no
  page-level horizontal overflow.
- The Phase 01 checks that touch this area are re-run, not assumed.

Expected result:

- At 320×568 the list is usable with the bar showing, and the instrument
  collapses to a summary that states what is loaded. SAVE is **not** in the bar —
  per the OD-2 resolution it stays on the pinned transport row, where it is
  reachable at every scroll position.

CHECKPOINT → Commit message:
`feat(play-library): Phase 02 step 02.3 — definitive collapse and sticky summary`

---

## Step 02.4 — Marquee for long names

PROMPT → Adapt the published ReactICX Marquee per `phase-01-inventory.md` §14.3
and §11, cite the source, and write the parity tests the published source makes
possible.

Implementation requirements:

- Active row only, mounted only when the text actually overflows, unmounted
  otherwise.
- Two copies, not ten, per §11 — a documented deviation with its reason in the
  file header.
- Suppressed under `useReducedMotion()`.
- Parity tests over the published offset arithmetic
  (`(speed × speedMultiplier × deltaTime) / 1000`, wrapping at
  `contentWidth + spacing`), extracted so it is testable in the `node`
  environment Vitest runs.
- Every deviation stated in the file header, in the §14.5 style.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web`.
- Browser check with a name long enough to overflow at 320 px: it scrolls on the
  active row, is static elsewhere, and stops when reduced motion is on.

Expected result:

- A long name is readable in full without the row growing or the layout moving.

CHECKPOINT → Commit message:
`feat(play-library): Phase 02 step 02.4 — marquee for overflowing names on the active row`

---

## Step 02.5 — Gesture arbitration: vertical list, horizontal pager, orbit rotation

PROMPT → Fine-tune the nested scroll deferred from step 01.1, and settle the
orbit-rotation gesture against the vertical axis.

Implementation requirements:

- The vertical list scrolls without stealing the page swipe, and the page swipe
  does not fire on a vertical drag; the Pilot's Phase 01 report of a pager
  skipping a page is the regression case.
- Where a drag rotates an orbit, the axis ownership is explicit rather than
  incidental.
- No change to what any gesture *does* — only to which one wins.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web`.
- Browser run driving both axes and asserting the resulting page index and
  scroll offset.
- **Pilot pass on a phone with a finger.** A synthetic drag is not a thumb, and
  this step is exactly where that difference shows.

Expected result:

- On a phone, vertical scrolling never changes the page, horizontal swiping
  stops on every page, and rotating an orbit does not scroll the list.

CHECKPOINT → Commit message:
`fix(play-library): Phase 02 step 02.5 — gesture arbitration between the list, the pager, and the orbits`

---

## Step 02.6 — Transitions and responsive polish

PROMPT → Close the visual gaps at both breakpoints: enter/exit transitions for
rows, notices, sheets, and dialogs; spacing and truncation at 320 px; reduced
motion throughout.

Implementation requirements:

- No new dependency and no new animation abstraction; use what the repository
  already installs.
- Reduced motion removes motion, never function.
- 44 × 44 minimum touch targets hold at both widths — re-measured, not assumed.
- Carried in from step 02.3 (deferred by the Pilot on 2026-08-10): revisit
  `BAR_ARRIVAL_FRACTION` in `components/parallax-header-scroll.tsx`. It is 0.82,
  a chosen number, not a derived one. It buys the margin finding F-2 asked for —
  54 to 89 px of travel past full opacity, where three of four cases previously
  had 0 — but it also makes the bar start covering the top 44 px of the
  instrument earlier: at 390 harmony it first appears at offset 288 of 501
  rather than 480. Nobody has yet judged that with a musician's eye. Judge it
  visually, then either raise the fraction or leave it, and record which and why.
- Also carried in from step 02.4: the marquee runs at the published 50 px/s,
  measured, which on a 394 px name at 320 px wide is an **8.3 s cycle**. That is
  parity with the reference, not a reading speed anyone has judged. If it reads
  as too slow, changing it is a deliberate departure from the published default
  and must be recorded as one.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web`.
- Browser measurement at 320×568 and 390×844: control sizes, no page-level
  horizontal overflow, nothing unreachable outside a scroller.
- Screenshots at both widths, at rest and collapsed.

Expected result:

- The list, sheet, and dialogs read as one designed surface at both sizes, with
  motion that a reduced-motion user can switch off.

CHECKPOINT → Commit message:
`feat(play-library): Phase 02 step 02.6 — transitions, reduced motion, and responsive polish`

---

## Step 02.7 — Device validation, final evidence, handoff

PROMPT → Run the full matrix on a device, close the four rows Phase 01 owed,
write `docs/play-library/handoffs/phase-02-handoff.md`, and put ADR 0036's
ratification to the Pilot with the evidence attached.

Implementation requirements:

- Serve the built app over HTTPS per the OD-1 decision, on the Pilot's phone.
- V-01..V-14, V-A, V-B re-run or cited, with V-12, V-13, the V-05/V-06 ear pass,
  and the V-B screen-reader pass carrying **device** evidence this time.
- An Acceptance Coverage Table mapping every A-ID in this phase to its evidence,
  with gaps named rather than rounded up.
- The parity statement updated: the Marquee now has parity tests, the Parallax
  Header still does not, and the file says which is which and why.
- No claim of an audible result the Pilot did not confirm by listening.

Validation:

- Full gate: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web`.
- The device session itself, recorded with what was run, on what, and observed.

Expected result:

- Every acceptance row has evidence of the kind it requires, and ADR 0036 is
  either ratified by the Pilot or blocked with a named reason.

CHECKPOINT → Commit message:
`docs(play-library): Phase 02 step 02.7 — device validation and phase handoff`

---

## Phase Acceptance

- **A-02-01** — Loading a partially corrupt library and then saving does not
  destroy the unreadable entries without the user being told at that moment.
  - Validation method: `unit` + `integration`
- **A-02-02** — At 320×568 the player can scroll the saved list with the
  collapsed summary showing, and the summary states what is loaded and offers
  SAVE.
  - Validation method: `integration` + `manual`
- **A-02-03** — Play/Stop and the playing state remain visible at every scroll
  position and every breakpoint.
  - Validation method: `integration`
- **A-02-04** — A name too long for the row is readable in full on the active
  row, and stops moving when the system asks for reduced motion.
  - Validation method: `component` + `manual`
- **A-02-05** — On a phone, vertical scrolling never changes the page,
  horizontal swiping stops on every page, and a pinch on the Tonnetz neither
  scrolls the list nor turns the page.
  - Validation method: `manual`
  - Corrected at step 02.1 and approved by the Pilot on 2026-08-04. The original
    wording named an orbit-rotation gesture that does not exist in the codebase;
    it was carried over from a forward-looking note in the Phase 01 handoff.
    Orbit rotation returns as an acceptance concern in whichever phase
    introduces the gesture.
- **A-02-06** — Quick-play, save, load, and delete behave exactly as Phase 01
  recorded them after all visual changes in this phase.
  - Validation method: `integration`
- **A-02-07** — A player hears a quick-played rhythm and harmony as saved, at
  the saved tempo, and Stop cuts them immediately.
  - Validation method: `manual`
- **A-02-08** — The library works on the Pilot's phone over HTTPS: save, reload,
  load, quick-play, delete.
  - Validation method: `operability`
- **A-02-09** — The same sequence works in Safari as well as Chrome.
  **Re-scoped by the Pilot on 2026-08-05 to desktop Safari on the Mac**: no
  iPhone is available, so iOS Safari cannot be reached. Desktop Safari is the
  same WebKit engine and covers where the risk is — `localStorage`, Web Audio
  and layout under WebKit instead of Blink. iOS Safari's own touch handling,
  storage eviction and home-screen install stay **untested**, and the handoff
  must say so rather than let "Safari" imply the phone.
  - Validation method: `manual`
- **A-02-10** — With a screen reader on, each saved row is announced as one item
  with its two controls announced separately, and the discard dialog is
  reachable with sane focus.
  - Validation method: `manual`
- **A-02-11** — A native build still reports that persistence does not exist
  there, with no success message and no list.
  - Validation method: `unit`

## Operability requirements

- **Boot commands**:
  - `pnpm start` → Expo dev server on `:8081`, reachable on the LAN for quick
    device checks over HTTP.
  - `pnpm build:web` → static export to `dist/`.
  - HTTPS serving of `dist/` for A-02-08, per the OD-1 decision — **zero new
    dependencies**, whichever form it takes.
- **Required data**: a seeded library covering populated, empty, partially
  corrupt, and at-cap states. Written directly to
  `orbifold-play:library:v1`; re-runnable, and it clears the key before seeding.
- **Required env vars / flags**: none. If a step introduces one, it is an ADR
  trigger, not a detail.
- **Migrations**: none. The stored document stays `version: 1`; a version bump
  is an ADR trigger.
- **Smoke checks**: load over HTTPS on the phone → save a harmony → reload →
  the record is listed → quick-play it → Stop silences it → delete it.
- **Idempotency**: the seed procedure is safely re-runnable and states the
  record counts it produces.

## Partial coverage from prior phase

- Prior **V-12** (owed) → addressed by **A-02-08**.
- Prior **V-13** (partial — Chrome only) → addressed by **A-02-09**.
- Prior **V-05 / V-06** (pass measured, ear pass owed) → addressed by
  **A-02-07**.
- Prior **V-B** (pass on structure, screen-reader pass owed) → addressed by
  **A-02-10**.
- Prior **V-14** (pass on the code path, no native build run) → carried
  unchanged as **A-02-11**. Running a native build to prove a refusal is not
  worth a native toolchain in a web-only phase; the code path is the claim.
- Marquee, deferred from step 01.6 → addressed by **A-02-04**.
- Nested-scroll fine-tuning, deferred from step 01.1 → addressed by
  **A-02-05**.
- Save-time loss after a partial-corruption read, found in step 01.11 →
  addressed by **A-02-01**.
- **`src/app/index.tsx` size (2,075 lines)** → **permanently deferred from this
  phase.** It is a refactor, this is a feature phase, and mixing them makes both
  unreviewable. It belongs in its own phase with its own inventory, and the
  Phase 02 handoff must repeat that it is still owed.

## Carried to Phase 03 scoping

- **No BPM control on the base harmony and rhythm screens.** Found by the Pilot
  on 2026-08-05 while attempting the A-02-07 ear pass, and confirmed in the
  code: `bpm` is a single global state (`src/app/index.tsx:488`, initial 120)
  and only four call sites write it — loading a saved record restores its BPM
  (lines 899, 917) and the two capture dialogs apply a detected tempo when
  `USE THIS BPM IN ORBIFOLD` is checked (lines 1371, 1414). The base screens
  render the value as read-only text. Microphone capture, the only path to a
  different tempo, needs a secure context, so on a phone over plain HTTP there
  is **no way at all** to save two resources at different BPMs.

  The consequence for this phase: BPM is stored on every record and restored on
  load, but in practice every resource saved without going through capture is
  saved at 120, which makes that restore hard to observe. Phase 01 already
  assumed an editor-side BPM change was reachable (`phase-01.md:355`).

  **Deferred by the Pilot on 2026-08-05 to Phase 03 scoping**, not folded into
  Phase 02. This is a missing instrument control, not a library defect, and
  Phase 02 is list, collapse, marquee and polish. Recorded here so the Phase 02
  handoff carries it forward and it is decided with an inventory behind it
  rather than improvised.

- **Tonnetz note names and chord labels are invisible in desktop Safari.**
  Found by the Pilot on 2026-08-05 during the re-scoped A-02-09 pass, then
  measured: the DOM state of the labels is identical in Safari and Chrome —
  same resolved font, colour, visibility, opacity and geometry — and the Skia
  WebGL2 canvas sits above them. Hiding the canvases inside Safari makes every
  label appear, which establishes the cause: WebKit composites that surface
  opaquely where Chrome composites it transparently. Full measurement in
  `docs/play-library/handoffs/phase-02-verifications.md`.

  **Deferred by the Pilot on 2026-08-07 to Phase 03 scoping.** The cause is
  established but no correction has been demonstrated, so its cost is unknown —
  the likely direction is stacking order between the canvas and the label DOM,
  but that is an untested guess and must not be scoped as if it were a
  one-liner. It is an instrument rendering defect, not a library defect.

  The sibling defect found in the same pass — both pickers rendering empty on
  any window wider than 430 px — was **not** deferred: it was a window-derived
  centring padding in two carousels, was fixed on 2026-08-07, and is verified
  in the same document.

## ADR Triggers

Open `docs/adr/NNNN-<slug>.md` when these decisions become real:

- **Unreadable entries and the write policy** — Trigger: the OD-3 decision in
  step 02.2. Expected as **ADR 0037**.
- **Stored-document version bump** — Trigger: any step that changes the shape of
  what is written under `orbifold-play:library:v1`. Not expected; an ADR if it
  happens.
- **ADR 0036 ratification** — Trigger: step 02.7, once A-02-07 to A-02-10 carry
  device evidence. Not a new ADR; a status change only the Pilot makes.
- **ADR 0036 §9 is now narrower than the facts** — raised at step 02.4, for the
  Pilot to resolve at ratification. §9 reads *"In place of code parity tests —
  impossible for unpublished sources"*, which was true when only the Parallax
  Header existed. The Marquee page publishes its full component source, so real
  code parity tests were possible for it, were written
  (`packages/ui-core/src/marquee-offset.test.ts`), and pass against an
  independent transcription of the published frame callback. §9 as written
  understates what this repository can now demonstrate. Not amended here: an ADR
  is not the Dev's to rewrite. It is a wording change at ratification, not a
  reversal — the decision itself stands.

## Handoff Note

At the end of this phase the Dev appends per-step entries and a
phase-completion entry to `docs/play-library/handoffs/phase-02-handoff.md`,
including an Acceptance Coverage Table for every A-ID above and an updated
parity statement in the `AGENTS.md` §14.5 style.
