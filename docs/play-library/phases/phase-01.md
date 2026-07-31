<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# Phase 01 — Saved rhythm and harmony library (parallax-header shell)

**Initiative:** `play-library`
**Branch:** `play-library/phase-01`
**Date scoped:** 2026-07-31

**Purpose:** The app generates rhythms and harmonies but cannot store them.
This phase delivers a complete, working device-local library for named
resources — save, save as new, overwrite, edit metadata, delete, load,
quick-play, and dirty-state protection — surfaced through a ReactICX Parallax
Header shell in which the instrument *is* the header and the saved list for the
active side appears below it.

**Gate:** `docs/play-library/inventories/phase-01-inventory.md`, approved by the
Pilot 2026-07-31, with all thirteen decisions OD-1–OD-13 resolved and no open
decisions. The superseded recommendations in inventory §16 are **not** to be
reintroduced.

**Expected phase result:** On web/PWA a player names, categorizes, and saves a
harmony or a rhythm; the resource survives a page reload; it can be listed,
quick-played without disturbing the editor, loaded back with its BPM and scale,
renamed, recolored, and deleted; unsaved work is never lost silently; and every
storage failure is visible and recoverable. On a native build the library
truthfully reports that persistence does not exist there.

**Phase 01 is not the visual completion of the initiative.** Parallax motion is
delivered only to the standard of "minimally sufficient for the list to be
reachable and usable" (inventory §13.2). Final collapse mathematics, the
definitive sticky summary, the marquee, transitions, responsive polish, and
final visual evidence belong to Phase 02 (§13.3).

---

## Authority and references

- `AGENTS.md` hard invariants, all of which hold unchanged:
  - `packages/music-core` stays pure — no React, DOM, Expo, Skia, or
    audio/platform APIs;
  - microphone, Web Audio, and platform access stay in `packages/audio`;
  - native and web adapters remain separate;
  - audio starts only after an explicit user gesture;
  - **playing state and Stop are always obvious** — this is what pins the
    transport outside the scroll container (inventory §13.1);
  - ports cite the exact reference source and include parity tests — see
    §"Parity: what may and may not be claimed" below, which does **not**
    weaken, narrow, or reinterpret this invariant.
- `ORBIFOLD_PLAY_BRIEF.md` — amended by this phase at line 98 to un-defer
  persistence of named resources only. The amendment is surgical: it removes
  the single word `persistence`. `staff editing` and every other deferred item
  in that sentence stay untouched.
- **ADR 0036** (Proposed, this phase) — persistence boundary and storage
  architecture. Supersedes the "separate, brief-level decision" clause of ADR
  0035 §"Persistence boundary (OD-4)". Pilot ratifies at the final checkpoint
  after device validation.
- ADR 0035 (Accepted) — the single-scalar sensitivity preference. Its storage
  helper is the **precedent**, and this phase deliberately departs from two of
  its properties (in-memory native stub; synchronous API) for the reasons in
  inventory §2.3. ADR 0035's detection behavior is untouched.
- ADR 0034, ADR 0032 (Accepted) — capture and detection. Untouched. This phase
  does not modify onset detection, lane classification, or the capture
  contracts. Its only contact with capture is that replacing a loaded resource
  via capture becomes a discard-guarded operation (inventory §8).
- ADR 0033 (Accepted) — repository boundary. The desktop repository is out of
  scope and is never opened. No Svelte, PIXI, Vite desktop shell, or desktop
  persistence enters this work.
- ReactICX sources, retrieved 2026-07-31 and transcribed in inventory §14:
  - Parallax Header — `https://www.reacticx.com/docs/components/parallax-header`
  - Dialog — `https://www.reacticx.com/docs/components/dialog`
  - Marquee — `https://www.reacticx.com/docs/components/marquee`
  - Bottom Sheet — already adapted in-repo as
    `components/reacticx-bottom-sheet.tsx`; the metadata form mounts on it
    rather than porting a second component.

## Scope

In scope, and all of it must work by the end of the phase:

1. A pure, versioned record model with encode/decode/validate/migrate, plus a
   pure normalizer and structural comparison for dirty state.
2. A new `packages/storage/` package with a Promise-based, result-returning
   store: `localStorage` on web, `unsupported` on native.
3. Save, save as new, overwrite, edit metadata, delete — each with the Bottom
   Sheet form and Dialog confirmation flow of inventory §7.
4. Load with BPM and scale restoration (inventory §9).
5. Quick-play through the single existing Strudel engine, with an explicit
   audio-source distinction (inventory §10).
6. Independent per-side loaded identity, baselines, computed dirty state, and
   discard protection (inventory §8).
7. The compact full-width row list with its empty, unsupported, and
   partially-corrupt states (inventory §11, §12).
8. A working vertical scroll with parallax motion sufficient for the list to be
   reachable (inventory §13.2).
9. A bounded extraction of **library state only** out of `src/app/index.tsx`.

## Out of scope — do not build these

Explicitly excluded (inventory §18), plus the Phase 02 handoff (§13.3):

- Expo-native persistence and any native storage backend.
- Cloud sync, accounts, servers.
- Export, import, backup — the real answer to the durability fragility of
  inventory §4.5, deliberately deferred.
- Global category management, category filters, free color picking, any
  `categoryId` or global category collection.
- Combined harmony + rhythm resources — that edges into the deferred
  *sessions* concept.
- Sorting beyond most-recently-modified.
- The marquee, final collapse mathematics, the definitive sticky summary,
  transitions, and responsive polish — **Phase 02**.
- Any refactor of transport, capture, or dialog state in `src/app/index.tsx`.
  This is a feature phase, not a refactor phase.
- Reshaping `components/scale-dialog.tsx`. It is a different, stage-local
  adaptation and coexists with the new Modal-based library Dialog
  (inventory §14.4).
- The detection-uplift deferrals (multi-lane onset splitting, neural pitch
  tracking, hybrid backend). Untouched.

## Non-negotiable constraints

- **Zero new dependencies.** No AsyncStorage, no SQLite, no FileSystem, no
  IndexedDB wrapper, no `expo-linear-gradient`. Verified available and
  sufficient: `react-native-reanimated` 4.5.0, `expo-blur` 57.0.2,
  `react-native-worklets` 0.10.0, `react-native-web` 0.21.0. Adding a
  dependency requires stopping and asking the Pilot.
- **The native adapter refuses; it never pretends.** No in-memory record store,
  no success message, no promise of retention, no empty list masquerading as
  "you have nothing saved". See §"Native honesty" below.
- **No silent data loss.** A wholly unreadable document blocks writes rather
  than being overwritten as if empty; individually invalid records are skipped
  with a visible aggregate notice; reaching a record cap blocks the save with a
  clear message and never evicts an older record.
- **No commit, push, merge, PR, or history rewrite without explicit Pilot
  authorization**, at any checkpoint in this file. `CHECKPOINT` marks a review
  point and a *proposed* commit message; it is not permission to commit.

---

## Resolved deviation from the inventory — scale identity

Inventory §5.1 specified `scaleId: string` validated against `SCALE_OPTIONS`.
That is not implementable as written: `SCALE_OPTIONS` lives in
`src/app/index.tsx:63` (application layer), while inventory §5.2 places
validation in `packages/music-core/src/library-record.ts`, which cannot import
application code without breaking the purity invariant — and moving
`SCALE_OPTIONS` would exceed the bounded extraction allowed by §17.1.

**Pilot decision (2026-07-31): apply the principle inventory §5 already
states — store musical identity, not presentation.** The harmony payload
therefore stores `{ rootPc, mode }` instead of `scaleId`:

- `mode` is `ScaleMode`, already exported from
  `packages/music-core/src/scales.ts:6`, and `SCALE_INTERVALS` is keyed by it,
  so validation is fully pure and fully unit-testable.
- `SCALE_OPTIONS` entries mix identity (`rootPc`, `mode`) with presentation
  (`id`, `title`, `subtitle`). Persisting `id` would freeze a carousel option
  identifier into user data — the same mistake as persisting `FiniteTonnetzFace`
  geometry, which §5.1 already rejects.
- Rehydration resolves `{ rootPc, mode }` back to a `ScaleCarouselOption` by
  matching both fields in `SCALE_OPTIONS`. If no option matches — a scale
  retired in some future release — the record still loads, the harmony content
  is applied, and the scale falls back to the current selection. This must be
  covered by a test and must never discard the record.

This supersedes `scaleId` in inventory §5.1 and §5.2. ADR 0036 records it.

---

## Persisted model

```ts
type LibraryResourceType = 'harmony' | 'rhythm';

type LibraryCategoryColor = 'ember' | 'lime' | 'fern' | 'sky' | 'iris' | 'orchid';

interface LibraryCategorySnapshot {
  name: string;                 // trimmed, 1..30 chars, required
  colorToken: LibraryCategoryColor;
}

interface LibraryRecord {
  id: string;                   // stable, opaque
  type: LibraryResourceType;
  name: string;                 // trimmed, 1..80 chars, required
  category: LibraryCategorySnapshot;
  createdAt: number;            // epoch ms
  updatedAt: number;            // epoch ms — drives "last modified" and the sort
  bpm: number;
  payload: HarmonyPayloadV1 | RhythmPayloadV1;
}

interface HarmonyPayloadV1 {
  version: 1;
  rootPc: number;               // integer 0..11 — scale identity, not a carousel id
  mode: ScaleMode;              // from packages/music-core/src/scales.ts
  entries: readonly {
    rootPc: number;             // integer 0..11
    quality: 'maj' | 'min';
    duration: HarmonyDuration;  // member of HARMONY_DURATION_STEPS
    muted: boolean;
  }[];
}

interface RhythmPayloadV1 {
  version: 1;
  layers: readonly {
    role: 'pulse' | 'click' | 'air';   // the stable key
    steps: readonly (0 | 1)[];
    soundId: RhythmSoundId;            // must exist in RHYTHM_SOUND_OPTIONS
  }[];
}

interface LibraryDocumentV1 {
  version: 1;
  records: readonly LibraryRecord[];
}
```

Presentation never enters user data: `label`, `color`, `audioOrbit`, face
geometry, and scale titles are all derived on rehydration. `colorToken` is
stored rather than a hex value, so the palette can be retuned with no data
migration. Channel inclusion (`harmonyIncluded` / `rhythmIncluded`) is transport
mixing state and is deliberately **not** persisted (inventory §2.2).

Rehydration resolves `{ rootPc, quality }` against `createFiniteTonnetz()` and
merges rhythm layers onto `INITIAL_RHYTHM_LAYERS` by `role`.

### Validation on read

Bounds, enums, lengths, ranges: `rootPc` integer 0..11; `quality` and `role` in
their enums; `mode` a key of `SCALE_INTERVALS`; `duration` in
`HARMONY_DURATION_STEPS`; `soundId` in `RHYTHM_SOUND_OPTIONS`; `steps` a
non-empty array of 0|1 within a sane length bound; `bpm` within the app's
supported range; `name` 1..80; `category.name` 1..30; `colorToken` in the
palette; timestamps finite and positive; record count within the cap.

Two failure modes, deliberately different:

- **Individually invalid records are skipped**, survivors load, and the user
  sees an aggregate notice ("2 saved items could not be read"). Silence here
  would hide data loss.
- **A wholly unreadable document is a visible error and puts the store into a
  read-failed state in which writes are blocked.** It is never silently
  overwritten as if empty. The only path that overwrites it is an explicit,
  user-confirmed reset whose copy states exactly what it destroys. Specifying
  this mechanism precisely was assigned to this file by inventory §5.2; it is
  specified in Step 01.4.

### Storage rules

- One versioned key: `orbifold-play:library:v1`.
- Every `localStorage` access is guarded. On block, quota, or failure: no
  crash; no false success; a visible, recoverable error; and the content the
  user is editing stays intact — a failed save never clears the editor, the
  metadata form, or the pending selection.
- Caps: **200 harmonies and 200 rhythms**, counted per type. Reaching a cap
  blocks the save with a message telling the user to delete something. **No
  silent eviction.**
- The UI states plainly that clearing browser data deletes the library. The
  empty state carries this, and it must not be softened into a promise of
  permanence the implementation cannot keep.

---

## Steps

Each step ends at a CHECKPOINT. A CHECKPOINT is a Pilot review point and a
*proposed* commit message — never authority to commit.

### Step 01.1 — Nested-scroll and parallax-header spike, verified in a browser

Highest-uncertainty item first (inventory §17.2): a vertical scroll inside the
horizontal `pagingEnabled` `Animated.FlatList` of `components/parallax-carousel.tsx`
is standard on native but historically flakier on `react-native-web` 0.21,
particularly momentum handoff and trackpad two-axis gestures.

Add `components/parallax-header-scroll.tsx` — the Parallax Header adaptation,
driven by Reanimated (not the legacy `Animated` API the published component
uses; see the parity section). It exposes a header slot, an optional sticky
overlay slot, and children, over an `Animated.ScrollView` with
`scrollEventThrottle` 16.

Wire it into **one** carousel page with a placeholder list of static rows, and
verify in a real browser before building anything on top of it:

- vertical scroll works inside the page while horizontal paging still works;
- momentum handoff does not strand the carousel between pages;
- a trackpad two-axis gesture does not deadlock either axis;
- the pinned header, transport line, and PLAY/STOP chips stay outside the
  scroll container and remain visible at all scroll offsets;
- 320×568 and 390×844.

If any of these fails, **stop and report to the Pilot** with the observed
behavior rather than working around it silently — the shell architecture is
Option 1 by Pilot decision (inventory §13.1) and changing it is a Pilot call.

Acceptance: the spike is verified in Chrome and, if available, Safari. Evidence
recorded in the handoff. No storage, no records, no list logic in this step.

CHECKPOINT → `feat(play-library): Phase 01 step 01.1 — parallax header scroll shell spike`

### Step 01.2 — Pure record model, codec, and validation

Add `packages/music-core/src/library-record.ts` and
`packages/music-core/src/library-record.test.ts`. Pure: no React, DOM, Expo,
Skia, or platform APIs; no `Date.now()` or id generation inside the codec —
timestamps and ids are parameters, so the tests are deterministic.

Exports: the types above, `encodeLibraryDocument`, `decodeLibraryDocument`
(returning survivors plus a skipped count), per-record validation, the record
cap constants, the category palette tokens, and `sortRecords` by `updatedAt`
descending.

Required tests (inventory §5.3, with `scaleId` replaced per the resolved
deviation):

- harmony round-trip (encode → decode → structural equality);
- rhythm round-trip;
- empty document;
- corrupt records — skipped individually, survivors intact, aggregate count
  correct;
- unknown/future version;
- limits — name length, category-name length, BPM range, steps length and
  values, record-count cap;
- ordering by `updatedAt` descending;
- read-failure and write-failure paths;
- a versioned migration path prepared for a future v2 (a v1 fixture upgrading
  through a defined path);
- `{ rootPc, mode }` validation, including an unknown `mode` rejected and a
  valid-but-unmatched `{ rootPc, mode }` still decoding successfully.

Acceptance: `pnpm test` green; `pnpm typecheck` green; no import from outside
`packages/music-core` except its own modules.

CHECKPOINT → `feat(play-library): Phase 01 step 01.2 — pure library record codec and validation`

### Step 01.3 — Pure normalizer and dirty comparison

Extend the same module (or a sibling pure module) with normalization of the
live musical state into its persisted shape, and a structural comparison
against a baseline.

Dirty state is **computed by comparing normalized state against the baseline**,
never inferred from having received an edit event. A user who edits and then
undoes back to the original state is **not** dirty — this is a stated
requirement (inventory §8) and needs a direct test.

BPM is part of the snapshot and is global, so changing it can mark *both*
loaded sides dirty when their baselines no longer match. That is intended
behavior; do not special-case BPM out of the comparison.

Tests: identity comparison; edit-then-undo returns clean; BPM change marks both
sides dirty; layer reordering and equivalent-but-differently-shaped inputs
normalize identically; muted/duration changes register as dirty.

Acceptance: `pnpm test` green, comparison is total and deterministic.

CHECKPOINT → `feat(play-library): Phase 01 step 01.3 — pure normalizer and dirty comparison`

### Step 01.4 — `packages/storage/` adapters

Create:

```
packages/storage/src/library-store.ts          base — re-exports the native variant
packages/storage/src/library-store.web.ts      localStorage implementation
packages/storage/src/library-store.native.ts   returns `unsupported`
packages/storage/src/library-store.test.ts     tests against the web module
```

The base/`.web`/`.native` triple mirrors the resolution pattern already proven
by `packages/audio/src/sensitivity-store.*`: the base file re-exports the native
variant and Metro substitutes `.web.ts` on web.

**Promise-based from day one**, even though the web implementation is
synchronous underneath, so a future native backend is an adapter swap rather
than a refactor through every call site. Every operation returns a
discriminated result rather than throwing:

```ts
type LibraryStoreFailure =
  | 'unsupported'   // native build — no persistence exists here
  | 'blocked'       // localStorage unavailable (private mode, disabled storage)
  | 'quota'         // write rejected for space
  | 'unreadable'    // document present but not parseable
  | 'unknown';

type LibraryStoreResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: LibraryStoreFailure; message: string };
```

**The read-failed write-block, specified.** When a read returns `unreadable`,
the store instance holds a `readFailed` flag. While it is set, every write
operation returns `{ ok: false, reason: 'unreadable' }` without touching
`localStorage`. The flag clears only through an explicit reset entry point that
the UI may call solely after a user confirms a Dialog naming what will be
destroyed. Reset overwrites the key with an empty v1 document and clears the
flag. No other path writes over an unreadable document.

**Test infrastructure note.** `vitest.config.mts` runs in the `node`
environment, where `localStorage` does not exist, and `library-store.ts`
re-exports the *native* variant — so importing the base module in a test would
exercise only the `unsupported` path. Tests therefore import
`library-store.web.ts` **directly** and inject a stub `localStorage` (a plain
`Map`-backed object installed on `globalThis` per test and removed afterwards),
including stubs that throw a quota error and that throw on access. This is what
makes V-08 and V-09 real evidence rather than a compile-time assumption.

Tests: round-trip through the stub; `blocked` when the stub is absent or
throws; `quota` on a throwing setter; `unreadable` on malformed JSON; writes
blocked while `readFailed`; explicit reset clearing the flag; the native module
returning `unsupported` from every operation and **holding no state**.

Also in this step: add the `packages/storage/` runtime-ownership line to
`AGENTS.md`. No configuration change is needed — `@/*` already maps to the
repository root in `tsconfig.json`, `tsconfig.json` already includes
`packages/**/*.ts`, `vitest.config.mts` already globs `packages/**/*.test.ts`,
and the `lint` and `format` scripts already cover `packages`.

Acceptance: `pnpm test`, `pnpm typecheck`, `pnpm lint` green; the native module
contains no module-level mutable record state.

CHECKPOINT → `feat(play-library): Phase 01 step 01.4 — packages/storage library adapters`

### Step 01.5 — Library state module (bounded extraction)

Extract **library state only** out of `src/app/index.tsx` into a `useLibrary`
hook or a `library/` module: records, load status, loaded ids per side,
baselines per side, the aggregate skipped-record count, the store-failure
state, and the operations save / save-as-new / overwrite / update-metadata /
delete / load.

Pre-existing transport, capture, and dialog state stays where it is
(inventory §17.1). `src/app/index.tsx` is at 936 lines with ~20 `useState`
hooks; this step must not grow it materially and must not become a refactor.

Harmony and Rhythm keep **independent** identity and baseline: `loadedHarmonyId`
/ `loadedRhythmId`, one baseline each.

Acceptance: `pnpm typecheck`, `pnpm lint` green; no library state left inline
in `Page()`; no transport or capture state moved.

CHECKPOINT → `feat(play-library): Phase 01 step 01.5 — library state module`

### Step 01.6 — Row, list, and the two in-phase verifications

Add `components/library-row.tsx` and `components/library-section.tsx`.

Row layout is Option B (inventory §12): pressing the row loads it; an explicit
quick-play button; a `⋯` button for metadata; a load glyph as a visual
affordance, **not** a third separate button. Row height ≈ 60 px — the
equivalent density to the reference's 72 px once the 48 px thumbnail is
replaced by a 10 px dot.

Touch targets: the `Pressable` areas of the two icon controls must be genuinely
close to 44×44. `hitSlop` alone is **not** acceptable where two adjacent
controls' expanded areas could overlap; an overlapping slop produces a control
that sometimes triggers its neighbour, which is worse than a small target.
Width budget at 320 px:

```
12 (pad) + 10 (dot) + 8 (gap) + [NAME] + 18 (load glyph + gap) + 44 + 44 + 6 (pad) = 142 fixed
→ name column ≈ 178 px at 320 px  ·  ≈ 248 px at 390 px
```

Names truncate with `…` in this phase; the marquee is Phase 02. The full name
always remains in the `accessibilityLabel` and in the Bottom Sheet, so
truncation never hides information.

List states: populated, empty (carrying the "clearing browser data deletes the
library" statement), **unsupported** (native), store-failure, and the aggregate
"N items could not be read" notice. The unsupported state is explicit — an
empty list would read as "you have no saved items", a different and false
claim.

Row accessibility must include the full name, the type, the category name, the
modification date, the loaded state, the playing state, and the primary load
action. The category name is always in the accessibility label even though the
row shows only the colored dot.

**Verification V-A — palette adjacency (inventory §6.1, blocking).** The six
category tokens must be visually distinct from the four reserved tonal-function
colors — tonic `#f3b15a`, subdominant `#56cfc4`, dominant `#e87bac`, accent
`#8aa0ff`. None of those four may be reused. Two proposed tokens are close in
hue and **must be compared side by side at the real 10 px dot size** on the app
background `#050609`, and contrast-verified:

| Token | Proposed hex | Nearest reserved | Separation |
|---|---|---|---|
| `sky` | `#45B0E0` | subdominant `#56cfc4` | 25° |
| `orchid` | `#D562D8` | dominant `#e87bac` | 29° |

If either fails the side-by-side check, the fallback is a graphite token in
place of `orchid` and a bluer `sky`. Hex values are presentation only — changing
them requires no data migration, because the stored value is the token. **This
check may not be skipped, and its result must be recorded in the handoff with
the actual observation, not an assertion that it looked fine.**

**Verification V-B — no nested interactive elements on web (inventory §12.2,
blocking).** The ReactICX reference wraps the whole row in a `TouchableOpacity`
*containing* its icon buttons. That is fine on native and is an accessibility
defect on web: `react-native-web` renders these as nested interactive elements,
which screen readers and keyboard navigation handle badly and which is invalid
in the accessibility tree. Since web/PWA is our only target, literal nesting is
not acceptable.

The approach chosen for this phase is to be decided **during implementation and
stated explicitly in the handoff**, from: a row press target as a sibling layer
*beneath* the controls rather than their ancestor; or exposing the load action
through `accessibilityActions` on a row that is not itself a nested button.
Whichever is chosen must be **verified with a screen reader**, and the handoff
records which approach was taken and what the screen reader announced.

Acceptance: both verifications performed and recorded; rows render correctly at
320×568 and 390×844; keyboard navigation reaches every control in a sensible
order.

CHECKPOINT → `feat(play-library): Phase 01 step 01.6 — library row and list`

### Step 01.7 — Bottom Sheet metadata form and Dialog confirmations

Add `components/library-metadata-sheet.tsx`, mounted on the existing
`components/reacticx-bottom-sheet.tsx`, and
`components/library-confirm-dialog.tsx`, a Modal-based adaptation of the
published ReactICX Dialog compound pattern.

The sheet edits resource name (required, trimmed, max 80), category name
(required, trimmed, max 30), and category color (one of six predefined tokens).
The form may start prefilled with the name `Idea` and a preselected color.
Duplicate resource names are allowed — real identity is the `id`. DELETE lives
inside the sheet and opens a separate destructive Dialog.

The Dialog is used for: save confirmation, overwrite / save-as-new choice,
discard-changes, delete, and the unreadable-document reset. Its published
dependencies — `react-native-reanimated`, `expo-blur`,
`react-native-worklets` — are all already installed; **zero new dependencies**.
Exit uses `scheduleOnRN` to hop from the UI thread back to React, the same
mechanism `components/reacticx-bottom-sheet.tsx:60` already uses.

`components/scale-dialog.tsx` is a different, stage-local adaptation and is
**not** reshaped; both coexist serving different jobs (inventory §14.4).

Verify: focus handling on open and close, Escape, backdrop dismissal, keyboard
navigation, reduced motion, and screen-reader output (inventory §12.4).

Acceptance: sheet and dialog behave correctly at both breakpoints; no new
dependency appears in `package.json`.

CHECKPOINT → `feat(play-library): Phase 01 step 01.7 — metadata sheet and confirmation dialog`

### Step 01.8 — Save, save as new, overwrite, edit metadata, delete

Wire the flows exactly as inventory §7 specifies.

**New resource:** SAVE → Bottom Sheet → name, category name, color → CONTINUE →
confirmation Dialog with SAVE and CANCEL. **Only a confirmed SAVE writes.** On
success the new resource becomes the loaded resource for that side and the side
becomes clean. On storage failure, editor and form both remain recoverable —
nothing is cleared, nothing reports success.

**Previously loaded resource:** SAVE opens a Dialog offering OVERWRITE, SAVE AS
NEW, and CANCEL.

- OVERWRITE — replaces payload and metadata on the same `id`; preserves
  `createdAt`; updates `updatedAt`; confirmed **within the same Dialog**, no
  second confirmation step; leaves the side clean on success.
- SAVE AS NEW — opens the sheet prefilled with current metadata; CONTINUE opens
  the confirmation; generates a new `id` and a new `createdAt`; **does not
  modify the original record**.
- CANCEL — changes neither storage nor musical state.

**Edit metadata from the list:** the `⋯` button opens the same sheet, editing
only name, category name, and category color. Saving requires Dialog
confirmation. It must **not** change the musical payload, the BPM, or
`createdAt` — only metadata and `updatedAt`.

**Delete:** from inside the sheet, via a separate destructive Dialog. If the
deleted record is the currently loaded one, it is removed from the library only:
the musical content **stays in the editor**, `loadedId` is cleared, and the side
becomes new, unsaved content.

The SAVE button lives in the header area beside the creation/playback controls,
in the sticky summary bar. On native it is unavailable rather than a silent
no-op.

Acceptance: V-01, V-02, V-03, V-07, V-08, V-10 pass in a browser.

CHECKPOINT → `feat(play-library): Phase 01 step 01.8 — save, overwrite, save as new, edit, delete`

### Step 01.9 — Load and dirty-state protection

**Pressing the row is the LOAD action.** LOAD replaces the content of the
corresponding side; applies the saved BPM; **stops current playback before
replacing state**; on Harmony also restores the saved scale by resolving
`{ rootPc, mode }` against `SCALE_OPTIONS`; on Rhythm restores steps and
sounds; **never appends or concatenates**; sets the loaded `id` and the
baseline; leaves the side clean.

There is **no "apply tempo" toggle** in this phase. Loading a resource restores
its BPM because BPM is part of the resource. (Inventory §16 records that this
overrules the earlier draft's mirroring of the capture dialogs'
`onApply(analysis, applyTempo)` pattern — do not reintroduce it.)

An unsaved-changes indicator must be visible. Before **any** operation that
would discard modified content, a Dialog with DISCARD AND CONTINUE and CANCEL
must appear — at minimum: loading another resource on the same side; clearing
the current resource; replacing it via capture; and any future operation that
substitutes the whole payload.

**Switching between Harmony and Rhythm discards nothing and requires no
confirmation.**

Acceptance: V-04 passes both ways — the discard Dialog appears when dirty and
does not appear when clean.

CHECKPOINT → `feat(play-library): Phase 01 step 01.9 — load and dirty-state protection`

### Step 01.10 — Quick-play

Quick-play lets the user hear a resource **without loading it**:

- plays only the selected saved resource;
- does **not** mix it with the other side's current content;
- uses the saved BPM;
- stops or replaces any previous playback;
- uses the **single existing Strudel engine** — no second engine, no invisible
  audio path;
- does **not** modify harmony, rhythm, scale, loaded ids, baselines, or dirty
  state;
- the global transport must show that audio is active;
- the global Stop must stop it immediately;
- the sounding row must have visible feedback;
- quick-play on another row replaces the previous one;
- quick-play again on the same row may stop it.

The loaded row and the currently-playing row must have visually distinct
feedback, even though they normally coincide (inventory §11).

**Two concrete integration points in `src/app/index.tsx`:**

1. Transport today is `transport: 'idle' | 'loading' | 'playing' | 'error'`
   plus a `playingRef`, with no notion of *what* is sounding
   (`src/app/index.tsx:151`–`155`). Quick-play introduces an **audio-source**
   distinction — main transport versus a specific record id. The transport
   label and the row feedback both read from it, and `stopPlayback` clears it
   regardless of source.
2. `applyPlayback` reads `bpm` from component state and passes it to
   `playStrudel(code, bpm)` (`src/app/index.tsx:207`). Quick-play at the
   record's saved BPM therefore requires the BPM to travel with the snapshot
   rather than being closed over. Extend `PlaybackSnapshot`
   (`src/app/index.tsx:114`) with the tempo, or pass it explicitly; do not
   mutate the global `bpm` state to achieve it, because quick-play must not
   modify the editor.

Quick-play must go through the `playbackRequest` token discipline of
`applyPlayback` so that a Stop or a rapid row switch cannot be overtaken by an
in-flight `playStrudel`. Note that the existing capture-preview handlers
(`src/app/index.tsx:381`, `419`) call `playStrudel` directly **without**
incrementing the token; that pattern must **not** be copied here, and those
handlers are out of scope to change.

Acceptance: V-05 and V-06 pass **by listening in a real browser**, not by
compiling.

CHECKPOINT → `feat(play-library): Phase 01 step 01.10 — quick-play with explicit audio source`

### Step 01.11 — Full validation pass and handoff

Run the complete gate and the V-01..V-14 matrix, then write
`docs/play-library/handoffs/phase-01-handoff.md` with an Acceptance Coverage
Table, the two in-phase verification results (palette adjacency; the chosen
non-nested-row approach and its screen-reader output), known limitations, and
the Phase 02 carry-over list.

Propose ADR 0036's status change from Proposed to Accepted for Pilot
ratification. Do not edit `docs/mobile-play/decisions.md` — only the Pilot
writes there; propose any entry in the handoff.

CHECKPOINT → `docs(play-library): Phase 01 handoff and ADR 0036 ratification proposal`

---

## Acceptance criteria

The standard `AGENTS.md` gate, which must be green at the end of every step:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build:web
```

Plus the Pilot's matrix (inventory §15), verbatim. Every row needs observed
evidence recorded in the handoff:

| # | Check | Evidence required |
|---|---|---|
| V-01 | Create and persist a resource; **survives a page reload** | Browser, after reload |
| V-02 | Modify and **overwrite** | Browser; `createdAt` preserved, `updatedAt` advanced |
| V-03 | **Save as new** without altering the original | Browser; both records present, original untouched |
| V-04 | **Load** with and without dirty state | Browser; discard Dialog appears / does not |
| V-05 | **Quick-play does not mutate the editor** (harmony, rhythm, scale, ids, baselines, dirty state) | **Listening**, then inspecting state |
| V-06 | **Stop during quick-play** stops it immediately | **Listening** |
| V-07 | **Delete the currently loaded resource** — content stays in the editor, `loadedId` cleared, becomes unsaved | Browser |
| V-08 | `localStorage` errors — blocked, quota — visible, recoverable, no false success, editor intact | Unit tests with injected stubs **and** a browser check with storage disabled |
| V-09 | **Partially corrupt document** — survivors load, aggregate notice shown | Unit test **and** a hand-corrupted key in a browser |
| V-10 | **200-record limit** per side — clear message, no silent eviction | Unit test for the cap; browser for the message |
| V-11 | **320×568 and 390×844** | Both breakpoints |
| V-12 | Mobile browser over **HTTPS** | Real device or tunnel |
| V-13 | **Chrome and Safari** if available | Both if available; state which |
| V-14 | **Native reports no false persistence** — no success message, no promise of retention | Native build or the native module path |

Plus the two in-phase verifications:

| # | Check |
|---|---|
| V-A | `sky` and `orchid` compared side by side against subdominant and dominant **at the real 10 px dot size** on `#050609`, contrast-verified; fallback applied if either fails |
| V-B | The chosen approach to non-nested row interactivity on web, stated explicitly and **verified with a screen reader** |

**Persistence itself does not use the microphone, but quick-play uses audio.**
Audible behavior is therefore not validated by a successful build: quick-play,
switching rows, and Stop each require observation in a real browser or device.
This follows the same standard as the capture phases (ADR 0032; ADR 0035 E-06).

### Native honesty (V-14)

A native build must never show a save-success message, never promise that
resources will be kept, never render an empty list in place of the unsupported
state, and never expose a SAVE button that silently does nothing. The native
module holds no records in memory. This is a deliberate departure from
`packages/audio/src/sensitivity-store.native.ts`, whose in-memory stub is
acceptable for one scalar and dishonest for user content (inventory §2.3,
§16).

---

## Parity: what may and may not be claimed

`AGENTS.md` states: *"Ports cite the exact reference source and include parity
tests."* That invariant is **not** weakened, reinterpreted, or narrowed by this
phase. This work is an **adaptation, not a line-by-line port**, and the
documentation states that difference explicitly rather than claiming a parity it
cannot demonstrate (inventory §14.5).

1. **Exact published sources** — the three URLs above, retrieved 2026-07-31,
   transcribed in inventory §14.
2. **What is actually published** — for Parallax Header: the top-level
   `AnimatedScrollView` composition file and the prop tables. For Dialog and
   Marquee: the full component source.
3. **What is not published** — `useAnimateScrollView`, `AnimatedHeader`,
   `AnimatedNavBar`, and `constants` are absent from the Parallax Header page.
   A line-by-line port of the collapse mathematics is therefore **impossible
   from this source, and no such claim may be made.**
4. **Deviation from legacy `Animated` to Reanimated** — the published component
   uses React Native's legacy `Animated` API; this repository standardizes on
   Reanimated 4.5.0 across every animated component, matching
   `components/parallax-carousel.tsx`. Behavior is preserved; the driver is not.
5. **Justified omission of `expo-linear-gradient`** — it scrims a header
   *photograph*. Orbifold Play's header is a live Skia instrument, not an image,
   so the dependency is unnecessary; a translucent `View` at the collapse
   boundary suffices if a scrim is wanted at all. This is the only new
   dependency any of the three components would have introduced, and it is not
   being added.
6. **Observable behavior that will be preserved**, stated concretely enough to
   be checked: the header translates at a reduced rate relative to scroll; the
   header scales on overscroll unless disabled; the overlay bar appears past the
   header height; `scrollEventThrottle` is 16.
7. **Manual evidence at 320×568 and 390×844.**
8. **A visual and functional comparison against the reference architecture**, in
   place of code parity tests — which are impossible for unpublished sources and
   **must not be faked**.

The mapping to the approved architecture: `AnimatedHeader` → the instrument
stage; `children` → `LibrarySection`; `AnimatedNavbar` → the sticky summary bar
carrying SAVE. Orbifold Play's app header, transport line, and PLAY/STOP chips
sit **outside** the `AnimatedScrollView`. `headerImage` and `imageStyle` are
unused, because the header is a live Skia surface rather than a bitmap, and the
`disableScale` behavior is re-derived for a canvas.

---

## Risks

1. **`src/app/index.tsx` is at its limit** — 936 lines, one component, ~20
   `useState` hooks. Step 01.5 performs a bounded extraction of library state
   only. Pre-existing transport, capture, and dialog state is not moved.
2. **Nested scrolling on `react-native-web` 0.21** — addressed first, in Step
   01.1, with a real browser check rather than at acceptance. Fine-tuning is
   Phase 02.
3. **Quick-play and transport ownership** — one engine, one clock, an explicit
   audio-source distinction, and the `playbackRequest` token discipline
   (Step 01.10).
4. **Vertical budget at 320×568** — inventory §2.5 computes a latent ~31 px
   overflow on the harmony page from the stylesheet. That is arithmetic, not a
   device measurement, and Step 01.1 must verify it on device. Making the page
   scrollable is expected to relieve it rather than cause it.
5. **Storage failure paths** — silent data loss is the worst outcome this
   feature can produce. The unreadable-document write-block exists precisely to
   prevent it.
6. **Web-only accessibility of nested interactive rows** — V-B, blocking.
7. **Test coverage boundary** — Vitest runs only `packages/**/*.test.ts` in a
   `node` environment and there is no component-test infrastructure. All
   verifiable logic lives in `packages/music-core` and `packages/storage`; UI
   correctness is browser/device verification, as in every prior phase.
8. **The rhythm orbits are tap-only today** — the brief's "drag an orbit to
   rotate it" is not implemented, so nothing currently competes for the
   vertical axis (inventory §2.4). The vertical scroll container becomes
   contested the day orbit rotation ships. Recorded as a forward constraint for
   whoever scopes that work.

## Known limitations to record in the handoff

- No export, import, or backup: clearing browser data deletes the library, and
  the UI says so plainly.
- No cloud sync, accounts, or servers.
- Persistence exists on web/PWA only; native is explicitly unsupported.
- Sorting is most-recently-modified only.
- Categories are per-record snapshots with no global management; renaming one
  record's category does not touch any other record.
- Truncated names only; the marquee is Phase 02.
