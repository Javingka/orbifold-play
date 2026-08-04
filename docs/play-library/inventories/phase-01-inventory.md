<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# Phase 01 Inventory — Saved rhythm and harmony library (parallax-header shell)

**Date:** 2026-07-31
**Initiative:** `play-library`
**Status:** Decisions resolved by the Pilot 2026-07-31. Awaiting Pilot approval
of this updated inventory before `phase-01.md`, ADR 0036, or a branch exist.
**No source changes; planning only.**
**Trigger:** Pilot request — the app generates rhythms and harmonies but cannot
store them. Add device-local persistence, surfaced through a ReactICX
**Parallax Header** shell (the instrument area is the header; scrolling down
reveals the saved-resource list for the active side), with compact full-width
rows, a **Bottom Sheet** metadata form, and a **Dialog** confirmation.

**Document status:** every decision below is **resolved**. Rejected alternatives
are retained, explicitly marked, because `AGENTS.md` requires documentation to
record them. Where an earlier draft of this inventory recommended something the
Pilot overruled, the superseded recommendation is recorded in §16 rather than
left in place to contradict the decision.

---

## 0. Governance — the brief amendment (resolved)

`ORBIFOLD_PLAY_BRIEF.md:98` §"Deferred capabilities" states:

> Sessions, composition timeline, AI authoring, song import, **persistence**,
> staff editing, and desktop layouts are intentionally deferred until the core
> mobile instrument is delightful and stable.

ADR 0035 §"Persistence boundary (OD-4)" scoped the sensitivity preference as *a
single scalar device-local preference*, explicitly "distinct from the content
persistence the product brief defers", and closed with:

> If the mechanism (e.g. `localStorage`) is later reused for content, that
> remains a separate, brief-level decision.

**This initiative is that brief-level decision, and the Pilot has made it.**

### Repository-boundary check requested by the Pilot

The Pilot asked whether §0 had imported desktop-Orbifold concepts, noting that
Orbifold Play has nothing like staff notation. Verified:

- the quoted sentence is `ORBIFOLD_PLAY_BRIEF.md:98`, in **this** repository's
  own brief, dated 2026-07-16 and committed under `mobile-play` Phase 01
  (`88c31df`). It is not imported from the desktop repository;
- the desktop repository was never opened, read, or executed during this
  inventory. Every command ran inside
  `/Users/virtualmachine/Development/personal/orbifold-play`.

### Decision (OD-1)

The brief is amended to un-defer **persistence of named resources only** — a
user-named, categorized rhythm or harmony that can be saved, listed,
quick-played, reloaded, edited, and deleted on-device. Sessions, composition
timeline, AI authoring, song import, staff editing, and desktop layouts remain
deferred.

The amendment is **surgical**: it removes only the word `persistence` from that
sentence and adds a precise scope statement. Every other deferred item in the
sentence stays untouched and unexamined. ADR 0036 records the new boundary and
supersedes the "separate, brief-level decision" clause of ADR 0035.

---

## 1. What the Pilot asked for (restated for acceptance)

1. **Persistence** of generated rhythms and harmonies in device-local storage,
   targeting the devices where test users run Orbifold Play **today**.
2. **Parallax Header shell**: the creation/playback area is the header; scroll
   down reveals the saved list — rhythms when the Rhythm side is active,
   harmonies when the Harmony side is active.
3. **Compact full-width rows** in the current visual language, each carrying a
   name (truncated, marquee when active and overflowing), a quick-play button,
   a load action, a last-modified reference, a category shown as a colored dot,
   and an edit affordance opening the metadata form.
4. **SAVE button** in the header area, beside the creation/playback controls.
5. Saving a resource that came from the list offers **OVERWRITE** vs
   **SAVE AS NEW**, confirmed through a ReactICX **Dialog**.
6. The metadata form uses a ReactICX **Bottom Sheet**.

### Reference sources — retrieved

The `reacticx.com` pages return **HTTP 403** to the fetch tool and the browser
extension is not connected, but `curl` with a browser `User-Agent` retrieves
them normally (HTTP 200). Retrieved 2026-07-31:

| Page | URL | Bytes |
|---|---|---|
| Parallax Header | `https://www.reacticx.com/docs/components/parallax-header` | 446 279 |
| Dialog | `https://www.reacticx.com/docs/components/dialog` | 378 933 |
| Marquee | `https://www.reacticx.com/docs/components/marquee` | 338 134 |

Bottom Sheet was not re-fetched: it is **already adapted in this repository** as
`components/reacticx-bottom-sheet.tsx` ("Adapted from Reactix Bottom Sheet"), in
use by the harmony-capture note editor. The metadata form mounts on that
existing component rather than porting a second one.

The cited specification is §14.

---

## 2. Current architecture (what exists today)

### 2.1 Screen composition — `src/app/index.tsx` (937 lines, one component)

A single `SafeAreaView` column, top to bottom:

| Band | Content | Height |
|---|---|---|
| `styles.header` | `ORBIFOLD / PLAY` eyebrow, view title, swipe hint, `GooeyViewSwitch` | ~76 |
| `styles.transportLine` | scale/sound menu button, mic capture button, transport dot + label | 28 |
| `styles.carouselArea` | `ParallaxCarousel` with the `harmony` and `rhythm` pages | `flex: 1`, `minHeight: 316` |
| `styles.controls` | `StackedChips` PLAY/STOP + Harmony/Rhythm channel tray | ~65 |

Each carousel page (`styles.instrumentPage`) is itself a column:

- **harmony**: `stage` (Skia `TonnetzArtifact` + `ScaleDialog` overlay,
  `max(284, min(420, h*0.5))`) → `readout` (~54) → `ViewModeIndicator` (24) →
  `HarmonySequence` (48).
- **rhythm**: `stage` (Skia `RhythmOrbits` + `RhythmSoundDialog` overlay,
  `max(270, min(360, h*0.43))`) → `readout` (~54) → `ViewModeIndicator` (24) →
  `pageFooterSpacer` (48).

All application state lives in `useState` inside `Page()`. There is no store, no
context, no router state beyond `expo-router`'s `Slot`.

### 2.2 The musical data actually worth persisting

| Concept | Type | Source |
|---|---|---|
| Harmony progression | `readonly HarmonySequenceEntry[]` = `{ duration: HarmonyDuration; face: FiniteTonnetzFace; muted: boolean }` | `packages/music-core/src/harmony-sequence.ts` |
| Rhythm layers | `AppRhythmLayer[]` = `{ id, label, color, steps: number[], role: 'pulse'\|'click'\|'air', soundId: RhythmSoundId, audioOrbit }` | `src/app/index.tsx` + `components/rhythm-orbits.tsx` |
| Tempo | `bpm: number` | `src/app/index.tsx` |
| Scale | `ScaleCarouselOption` (`id`, `rootPc`, `mode`, titles) | `src/app/index.tsx` `SCALE_OPTIONS` |
| Channel inclusion | `harmonyIncluded` / `rhythmIncluded` | `src/app/index.tsx` |

`FiniteTonnetzFace` is **derived, not authored**: `id`, `cell {i,j}`, `rootPc`,
`quality`, `pitchClasses`, `vertices` are all produced by
`createFiniteTonnetz()`. Persisting the whole face would freeze generated
geometry into user data. The minimal identity is `{ rootPc, quality }`.

`AppRhythmLayer` likewise mixes **content** (`steps`, `soundId`) with
**presentation** (`label`, `color`) and **audio routing** (`audioOrbit`,
`role`). Only `steps` + `soundId`, keyed by `role`, are user content.

Channel inclusion (`harmonyIncluded` / `rhythmIncluded`) is a **transport
mixing state, not resource content**, and is deliberately excluded from the
persisted model.

### 2.3 The one persistence precedent — and where this initiative departs from it

`packages/audio/src/sensitivity-store.{ts,web.ts,native.ts}` (ADR 0035):

- base file re-exports the native variant; Metro substitutes `.web.ts` on web;
- web uses `localStorage` under `orbifold-play:rhythm-sensitivity`, wrapped in
  `try/catch` so a blocked/missing store degrades to a default instead of
  throwing;
- **native is an in-memory stub** that silently keeps the value for the session;
- the API is **synchronous**.

Two of these are deliberately **not** copied:

1. **The in-memory native stub is rejected for content.** For a single
   sensitivity scalar, silently holding a value in memory is harmless. For user
   content it is a lie: the user would name and "save" a groove that vanishes
   on reload. The native adapter must report `unsupported` (§4.2).
2. **The synchronous API is rejected.** Every realistic future backend is
   async; shipping sync and converting later is a breaking refactor through
   every call site.

### 2.4 Touch/gesture surfaces a vertical scroll would sit on top of

| Surface | Mechanism | Vertical-drag conflict? |
|---|---|---|
| Tonnetz face selection | `Pressable` per face (`tonnetz-artifact.tsx:669`) | No — tap only |
| Tonnetz zoom | `onStartShouldSetResponder` gated on `touches.length >= 2` (`tonnetz-artifact.tsx:562`) | No — two-finger only |
| Rhythm step toggle | `Pressable` per step (`rhythm-orbits.tsx:119`) | No — tap only |
| Harmony sequence strip | horizontal `ScrollView` (`harmony-sequence.tsx:250`) | Orthogonal |
| Scale / rhythm-sound carousels | horizontal `Animated.ScrollView` | Orthogonal |
| Bottom sheet drag | `Gesture.Pan().activeOffsetY([-8, 8])` (`reacticx-bottom-sheet.tsx:48`) | Only while open; sheet is absolute above everything |
| Carousel page swipe | horizontal `Animated.FlatList`, `pagingEnabled` | Orthogonal |

**The rhythm orbits are tap-only today** — the brief's "drag an orbit to rotate
it" is not implemented (`rhythm-orbits.tsx` has no pan gesture). No existing
instrument surface competes for vertical drags, so a vertical scroll container
is architecturally available now. It becomes contested the day orbit rotation
ships; recorded as a forward constraint.

### 2.5 A latent 320×568 overflow this initiative relieves

Arithmetic from the stylesheet (not a device measurement — Phase 01 must verify
on device):

```
320×568, top safe area ≈ 20
available for carouselArea = 568 − 20 − 76 (header) − 28 (transport) − 65 (controls) ≈ 379
harmony page needs           = 284 (stage) + 54 (readout) + 24 (indicator) + 48 (sequence) = 410
                                                                          overflow ≈ 31 px
```

`styles.stage` is `flexShrink: 0`, so the shortfall is absorbed by the readout /
sequence band, and `HarmonyDurationEditor` (`position: absolute; bottom: 46`
inside a 48 px panel) is the most likely casualty. Making the page vertically
scrollable **fixes** this rather than causing it.

---

## 3. Layer map

```
src/app/index.tsx
  └─ per carousel page: ParallaxHeaderScroll          (new)
        ├─ header  = existing stage + readout + sequence/spacer  (collapses on scroll)
        ├─ sticky  = summary bar + SAVE                          (Phase 02 final form)
        └─ body    = LibrarySection                              (new)
                       ├─ LibraryRow × n                         (new)
                       ├─ empty state / unsupported state
                       └─ aggregate "N items could not be read" notice

components/
  parallax-header-scroll.tsx   ReactICX Parallax Header adaptation (Reanimated)
  library-section.tsx          list, sort, empty / unsupported / partial-corrupt states
  library-row.tsx              compact full-width row
  library-name-marquee.tsx     active-row-only marquee (ReactICX Marquee adaptation)
  library-metadata-sheet.tsx   Bottom Sheet — name, category name, color, DELETE
  library-confirm-dialog.tsx   Modal-based ReactICX Dialog — save / overwrite / discard / delete

packages/music-core/src/
  library-record.ts            pure: encode / decode / validate / migrate / sort / normalize
  library-record.test.ts       pure tests

packages/storage/src/
  library-store.ts             base — re-exports the native variant
  library-store.web.ts         localStorage implementation
  library-store.native.ts      returns `unsupported`
```

`@/*` already maps to the repository root in `tsconfig.json`, and
`vitest.config.mts` already globs `packages/**/*.test.ts`, so **no configuration
change is required** for the new package. `AGENTS.md` gains one
runtime-ownership line for `packages/storage/`.

**Rejected alternatives for the package location.** Putting the store in
`packages/audio/` (it is a platform adapter, but not an audio one — this would
make the audio package the dump for every future adapter) and putting it in
`components/` (platform access leaking into the UI layer).

---

## 4. Platform and storage (resolved)

### 4.1 Target

Orbifold Play ships as a **web/PWA** application. Phase 01 persistence targets
**React Native Web / PWA via `localStorage`**, which covers phone, tablet, and
desktop browsers. This is the platform test users are on today, and it is the
whole scope.

Expo-native persistence is **not** in this initiative. **No new dependencies:**
no AsyncStorage, no SQLite, no FileSystem, no IndexedDB wrapper. **Total new
dependencies: zero.**

The library UI may be declared **web/PWA-only** while the native audio runtime
remains out of scope.

### 4.2 The native adapter must refuse, not pretend

`library-store.native.ts` returns an explicit `unsupported` result from every
operation. It must **not** hold records in memory and report success.

Consequences the phase must implement:

- a native build never shows a save-success message;
- a native build never promises that resources will be kept;
- the library surface renders an explicit unavailable state on native, not an
  empty list (an empty list reads as "you have no saved items", which is a
  different and false claim);
- SAVE is unavailable on native rather than silently no-op.

### 4.3 API shape

`packages/storage/src/library-store.ts` exposes a **Promise-based API from day
one**, even though the web implementation is synchronous underneath, so a future
native backend is an adapter swap rather than a refactor.

Every operation returns a discriminated result rather than throwing:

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

### 4.4 Web storage rules

- One versioned key: **`orbifold-play:library:v1`**.
- Every `localStorage` access is guarded. On block, quota, or failure:
  - **no crash;**
  - **no false success message;**
  - a **visible, recoverable** error is shown to the user;
  - the content the user is editing **stays intact** — a failed save never
    clears the editor, the metadata form, or the pending selection.
- Limits: **200 harmonies and 200 rhythms.** Reaching a limit blocks the save
  with a clear message telling the user to delete something. **No silent
  eviction of the oldest record** — that would be data loss disguised as a
  feature.

### 4.5 Honest communication about durability

No cloud sync, no account, no server, no export/import, no backup in this
initiative. The UI must say plainly that **clearing browser data deletes the
library**. The empty state is the natural place for this, and it must not be
softened into a promise of permanence the implementation cannot keep.

Export/import is the real answer to that fragility and stays deferred.

---

## 5. Persisted model (resolved)

Musical **identity** is stored; geometry and derived visual data are not.

### 5.1 Record shape

```ts
type LibraryResourceType = 'harmony' | 'rhythm';

type LibraryCategoryColor =
  | 'ember' | 'lime' | 'fern' | 'sky' | 'iris' | 'orchid';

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
  updatedAt: number;            // epoch ms — drives the row's "last modified" and the sort
  bpm: number;
  payload: HarmonyPayloadV1 | RhythmPayloadV1;   // versioned
}

interface HarmonyPayloadV1 {
  version: 1;
  scaleId: string;              // e.g. 'c-dorian' — must exist in SCALE_OPTIONS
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

Rehydration resolves `{ rootPc, quality }` against `createFiniteTonnetz()` and
merges rhythm layers onto `INITIAL_RHYTHM_LAYERS` by `role`. Presentation
(`label`, `color`, `audioOrbit`, face geometry) never enters user data, so
future visual changes cannot be frozen into saved records.

`colorToken` is stored, **not** a hex value. The palette hex can be retuned
without migrating user data.

### 5.2 Validation on read

Validation checks **bounds, enums, lengths, and ranges**: `rootPc` integer
0..11; `quality` and `role` in their enums; `duration` in
`HARMONY_DURATION_STEPS`; `soundId` in `RHYTHM_SOUND_OPTIONS`; `scaleId` in
`SCALE_OPTIONS`; `steps` a non-empty array of 0|1 within a sane length bound;
`bpm` within the app's supported range; `name` 1..80; `category.name` 1..30;
`colorToken` in the palette; timestamps finite and positive; record count within
the cap.

Two distinct failure modes, deliberately handled differently:

- **Individual invalid records are skipped**, the rest still load, and the user
  sees an **aggregate notice** ("2 saved items could not be read"). Silence here
  would hide data loss.
- **A wholly unreadable document is a visible error**, and — critically — it
  **must never be silently overwritten as if it were empty**. A parse failure
  therefore puts the store into a read-failed state in which **writes are
  blocked**. The only path that overwrites an unreadable document is an
  explicit, user-confirmed reset that states what it destroys. *(This
  writes-blocked mechanism is the phase-level derivation of the Pilot's rule; it
  is the part `phase-01.md` must specify precisely.)*

### 5.3 Required tests (`packages/music-core/src/library-record.test.ts`)

- harmony round-trip (encode → decode → structural equality);
- rhythm round-trip;
- empty document;
- corrupt records — skipped individually, survivors intact, aggregate count
  correct;
- unknown/future version;
- limits: name length, category-name length, BPM range, steps length/values,
  record count cap;
- ordering by `updatedAt` descending;
- read failure and write failure paths;
- versioned migration prepared for a future v2 (a v1 fixture upgrading through
  a defined path).

---

## 6. Categories (resolved)

Phase 01 does **not** become a category-management system. There is **no global
category collection and no `categoryId`.** Each record carries an independent
**snapshot** of its category (§5.1).

Decisions:

- the user **types** the category name;
- the user **picks one of six predefined colors**;
- renaming one record's category **does not touch any other record**;
- **no** global CRUD, **no** filters, **no** free color picker;
- the **category name is always in the accessibility label**, even though the
  row shows only the colored dot;
- the form may start prefilled with the name **`Idea`** and a preselected color;
- resource name: required, trimmed, **max 80**;
- category name: required, trimmed, **max 30**;
- duplicate resource names are allowed — real identity is the `id`.

### 6.1 Palette (proposed tokens, to be verified in the phase)

The six category colors must be visually compatible with Orbifold Play but
**distinct from the four colors reserved for tonal function** — tonic
`#f3b15a`, subdominant `#56cfc4`, dominant `#e87bac`, accent `#8aa0ff`. None of
those four may be reused as a category color, and the harmony list in particular
must not show a dot that reads as a tonal-function marker.

| Token | Proposed hex | Hue | Nearest reserved hue | Separation |
|---|---|---|---|---|
| `ember` | `#E4564E` | ~5° | tonic ~38° | 33° |
| `lime` | `#B7D64F` | ~72° | tonic ~38° | 34° |
| `fern` | `#5CC46E` | ~128° | subdominant ~175° | 47° |
| `sky` | `#45B0E0` | ~200° | subdominant ~175° | 25° |
| `iris` | `#A46FE2` | ~268° | accent ~228° | 40° |
| `orchid` | `#D562D8` | ~305° | dominant ~334° | 29° |

Two of these need an explicit check during the phase, and the phase must not
skip it: **`sky` vs subdominant** (25°) and **`orchid` vs dominant** (29°). Both
must be compared **side by side at the real 10 px dot size** on `#050609`, and
contrast-verified. If either fails, the fallback is a graphite token in place of
`orchid` and a bluer `sky`. Hex values are presentation only — changing them
requires no data migration, because the stored value is the token.

---

## 7. Save flow (resolved — explicit state machine)

### 7.1 New resource

1. User presses **SAVE**.
2. The **Bottom Sheet** metadata form opens.
3. User enters resource name, category name, and color.
4. User presses **CONTINUE**.
5. A confirmation **Dialog** opens with **SAVE** and **CANCEL**.
6. **Only a confirmed SAVE writes to storage.**
7. On success the new resource becomes the **loaded** resource for that side and
   the side becomes **clean**.
8. On storage failure, the editor and the form both remain **recoverable** —
   nothing is cleared, nothing reports success.

### 7.2 Previously loaded resource

Pressing **SAVE** opens a Dialog offering **OVERWRITE**, **SAVE AS NEW**, and
**CANCEL**.

**OVERWRITE**
- replaces payload and metadata on the **same `id`**;
- **preserves `createdAt`**;
- **updates `updatedAt`**;
- requires explicit confirmation **within the same Dialog** — there is no second
  confirmation step;
- leaves the side **clean** on success.

**SAVE AS NEW**
- opens the Bottom Sheet **prefilled with the current metadata**;
- allows changing name and category;
- **CONTINUE** opens the confirmation;
- generates a **new `id`** and a **new `createdAt`**;
- **does not modify the original record.**

**CANCEL** changes neither storage nor musical state.

### 7.3 Editing metadata from the list

The **⋯** button opens the **same Bottom Sheet**, editing **only**:

- resource name;
- category name;
- category color.

Saving requires **Dialog** confirmation. It must **not** change the musical
payload, the BPM, or `createdAt` — only metadata and `updatedAt`.

### 7.4 Delete

**DELETE** lives **inside the Bottom Sheet** and opens a **separate destructive
Dialog**.

If the deleted record is the one currently loaded:

- it is removed **from the library only**;
- the **musical content stays in the editor**;
- its `loadedId` is cleared;
- the side becomes **new, unsaved content**.

---

## 8. Loaded state and unsaved changes (resolved)

Harmony and Rhythm keep **independent** identity and baseline:

- `loadedHarmonyId` / `loadedRhythmId`;
- a persisted **baseline** per side;
- **dirty state computed by comparing the normalized musical state against its
  baseline** — *not* inferred from having received an edit event. A user who
  edits and then undoes back to the original state is **not** dirty.

This requires a pure normalizer plus structural comparison in
`packages/music-core`, which is unit-testable and belongs with the record codec.

An unsaved-changes indicator must be visible.

Before **any** operation that would discard modified content, a **Dialog** with
**DISCARD AND CONTINUE** and **CANCEL** must appear. At minimum:

- loading another resource on the same side;
- clearing the current resource;
- replacing it via capture;
- any future operation that substitutes the whole payload.

**Switching between Harmony and Rhythm discards nothing and requires no
confirmation.**

**BPM is part of the saved snapshot and is global.** Changing it can therefore
mark *both* loaded sides dirty when their baselines no longer match. This is
accepted, intended behavior, and the phase must make the indicator reflect it
rather than special-case BPM out of the comparison.

---

## 9. Load behavior (resolved)

**Pressing the row is the LOAD action.**

LOAD:

- **replaces** the content of the corresponding side;
- applies the **saved BPM**;
- **stops current playback before replacing state**;
- on Harmony, also restores the **saved scale**;
- on Rhythm, restores **steps and sounds**;
- **never appends or concatenates**;
- sets the loaded `id` and the baseline;
- leaves the side **clean**.

If unsaved changes exist, the discard Dialog from §8 runs first.

**There is no "apply tempo" toggle in this phase.** Loading a resource restores
its BPM because BPM is part of the resource. *(This overrules the earlier draft
recommendation to mirror the capture dialogs' `onApply(analysis, applyTempo)`
pattern — see §16.)*

---

## 10. Quick-play (resolved)

Quick-play lets the user hear a resource **without loading it**. Exact contract:

- plays **only** the selected saved resource;
- **does not mix** it with the other side's current content;
- uses the **saved BPM**;
- **stops or replaces** any previous playback;
- uses the **single existing Strudel engine**;
- **does not modify** Harmony, Rhythm, scale, loaded IDs, baselines, or dirty
  state;
- the **global transport must show that audio is active**;
- the **global Stop must stop it immediately**;
- the sounding row must have **visible feedback**;
- quick-play on another row **replaces** the previous one;
- quick-play again on the same row **may stop it**.

**No second engine and no invisible audio path.**

Implementation consequence the phase must handle: today
`src/app/index.tsx` tracks `transport: 'idle' | 'loading' | 'playing' | 'error'`
plus a `playingRef`, with no notion of *what* is sounding. Quick-play introduces
an **audio-source** distinction (main transport vs. a specific record id). The
transport label and the row feedback both read from it, and Stop clears it
regardless of source.

---

## 11. Active row and marquee (resolved)

Exactly **one** row may be "active" for marquee purposes:

1. if a row is quick-playing, **that** row is active;
2. otherwise, the **loaded row of the visible side** is active;
3. every other row stays **truncated with `…`**.

The marquee:

- mounts **only if the name actually overflows**;
- uses **Reanimated**;
- uses **at most two copies**, not the ten in the ReactICX example;
- **unmounts** when the row stops being active;
- is **disabled under reduced motion**;
- never hides information: the full name always remains in the
  `accessibilityLabel` and in the Bottom Sheet.

**The loaded row and the currently-playing row must have visually distinct
feedback**, even though they normally coincide.

---

## 12. Layout and accessibility (resolved)

Row layout keeps **Option B**:

- **pressing the row loads it**;
- an **explicit quick-play button**;
- a **⋯ button** for metadata;
- a **load glyph as a visual affordance, not a third separate button**.

### 12.1 Touch targets

Icons may be small, but their `Pressable` areas must be **genuinely close to
44×44**. `hitSlop` alone is **not** acceptable where two adjacent controls'
expanded areas could overlap — overlapping slop produces a control that
sometimes triggers its neighbor, which is worse than a small target.

Width budget with two real 44×44 controls at 320 px:

```
12 (pad) + 10 (dot) + 8 (gap) + [NAME] + 18 (load glyph + gap) + 44 + 44 + 6 (pad) = 142 fixed
→ name column ≈ 178 px at 320 px  ·  ≈ 248 px at 390 px
```

Row height ≈ **60 px**: two text lines (~34 px) plus 13 px vertical padding each
side, which also accommodates the 44 px controls. Reference density is 72 px
with a 48 px thumbnail (§14.2); our 10 px dot replaces the thumbnail.

### 12.2 Nested interactive elements — a web-specific finding

The ReactICX reference wraps the entire row in a `TouchableOpacity` **containing**
its icon buttons. That is fine on native and is an **accessibility defect on
web**: `react-native-web` renders these as nested interactive elements, which
screen readers and keyboard navigation handle badly, and which is invalid in the
accessibility tree.

Since web/PWA is our **only** target, the phase must avoid literal nesting —
e.g. by making the row's press target a sibling layer beneath the controls
rather than their ancestor, or by exposing the load action through
`accessibilityActions` on a row that is not itself a nested button. `phase-01.md`
must state which approach it takes and verify it with a screen reader.

### 12.3 Row accessibility content

Every row's accessibility must include:

- the **full name**;
- the **type**;
- the **category name**;
- the **modification date**;
- the **loaded** state;
- the **playing** state;
- the **primary load action**.

### 12.4 Verification required

Keyboard navigation on web, Bottom Sheet / Dialog focus handling, Escape,
backdrop dismissal, reduced motion, and screen-reader output.

---

## 13. Scroll architecture and phase split (resolved)

### 13.1 Architecture — Option 1 (approved)

- the main header and transport status stay **pinned at the top**;
- **Play/Stop stays pinned at the bottom**;
- only the instrument page scrolls;
- the instrument **is** the parallax header;
- the list appears **below it**;
- the **sticky summary carries state**; SAVE sits on the pinned transport row —
  see the recorded exception below.

This is what preserves the `AGENTS.md` invariant *"Playing state and Stop are
always obvious."*

```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ ORBIFOLD / PLAY      [◉◯]    │   │ ORBIFOLD / PLAY      [◉◯]    │  pinned
│ Harmonic object              │   │ Harmonic object              │
│ ♪ ⏺  ● READY · 4 CHORDS      │   │ ♪ ⏺  ● READY · 4 CHORDS      │  pinned
├──────────────────────────────┤   ├──────────────────────────────┤
│                              │   │ ● 4 CHORDS · 120 BPM         │  sticky
│      ◇ Tonnetz artifact ◇    │   ├──────────────────────────────┤
│                              │   │ ● Verse loop         ⤒ ▶ ⋯   │
│           C  m               │   │ ● Chorus lift        ⤒ ▶ ⋯   │
│  TAP TRIANGLES · BUILD…      │   │ ● Bridge idea        ⤒ ▶ ⋯   │  scrolls
│           ▬▬  ▭              │   │ ● Late night pad     ⤒ ▶ ⋯   │
│  [C][Am][F][G]      CLEAR    │   │ ● Turnaround         ⤒ ▶ ⋯   │
│  ──────── SAVED ────────     │   │ ● Slow four          ⤒ ▶ ⋯   │
│ ● Verse loop         ⤒ ▶ ⋯   │   │                              │
├──────────────────────────────┤   ├──────────────────────────────┤
│ ( ▶ PLAY  ＋ )  UNSAVED SAVE │   │ ( ▶ PLAY  ＋ )  UNSAVED SAVE │  pinned
└──────────────────────────────┘   └──────────────────────────────┘
        at rest                          scrolled down
```

**Rejected alternatives.** A full-page collapsing scroll (closest to the Spotify
reference, but it forces PLAY/STOP into the collapsed bar — a large change to a
control tuned across several prior phases) and a pull-up panel library (smallest
change, but abandons the parallax-header pattern the Pilot asked for).

#### Recorded exception: SAVE is on the transport row, not in the sticky bar

The diagram above originally placed SAVE inside the sticky summary
(`● 4 CHORDS · 120 BPM  [SAVE]`). What shipped puts SAVE — with the UNSAVED
indicator beside it — on the pinned transport row, and leaves the sticky bar
carrying identity only (`SAVED HARMONIES · 5`). **This is a justified departure,
approved by the Pilot on 2026-08-04 and recorded here so it is not read as an
inaccuracy in the implementation.**

The reason is reachability, and it is measured, not asserted. The sticky bar
lives inside the scrolling pane and fades in over the last 24 px of travel
(`parallax-header-scroll.tsx:106`). With an empty library — the first-run case,
and exactly the case where the user has something to save and nothing saved yet —
maximum scroll equals the collapse threshold to the pixel (366 px at 320×568,
502 px at 390×844), so the bar only reaches full opacity at the final pixel the
pane can travel. A SAVE button placed there would be, for a new user, a control
that must be scrolled to before it can be pressed and that is invisible until the
scroll ends. The pinned transport row is always on screen at both breakpoints, so
SAVE placed there is always pressable, and it sits next to the transport whose
state it saves. See `src/app/index.tsx:165` for the same reasoning at the call
site, and §2 and finding F-2 of
[`phase-02-inventory.md`](phase-02-inventory.md) for the measurements.

The rest of Option 1 is unchanged: the sticky bar still exists, still belongs to
the scrolling pane, and still reports the side on screen. Phase 02's *"definitive
sticky summary"* (§13.3) inherits this shape, not the original one.

### 13.2 Phase 01 — must deliver a complete working flow

- schema and validation;
- web/PWA storage;
- save;
- save as new;
- overwrite;
- edit metadata;
- delete;
- load;
- quick-play;
- dirty-state protection;
- the compact list;
- working vertical scroll;
- **parallax motion minimally sufficient for the list to be reachable.**

**Phase 01 may not be declared the visual completion of the initiative.**

### 13.3 Phase 02 — completes

- final collapse/parallax mathematics;
- definitive sticky summary;
- marquee;
- transitions and responsive polish;
- fine-tuning of nested scroll against the horizontal web carousel;
- final visual evidence.

---

## 14. Cited ReactICX specification (retrieved 2026-07-31)

### 14.1 Parallax Header — `AnimatedScrollView`

Published dependencies: `expo-blur`, `expo-linear-gradient`.
Published composition (the page publishes **only** the top-level file):

```tsx
<Animated.ScrollView ref={ref} scrollEnabled onScroll={onScroll} scrollEventThrottle={16} {...props}>
  <AnimatedHeader
    HeaderComponent={renderHeaderComponent ? renderHeaderComponent() : HeaderComponent}
    headerImage={headerImage} imageStyle={imageStyle} imageHeight={imageHeight}
    translateYDown={translateYDown} translateYUp={translateYUp} scale={scale}
    OverlayHeaderContent={renderOveralComponent ? renderOveralComponent() : OverlayHeaderContent}
  />
  {children}
</Animated.ScrollView>
<AnimatedNavbar
  headerElevation={headerElevation} headerHeight={headerNavHeight}
  scroll={scroll} imageHeight={imageHeight}
  OverflowHeaderComponent={…} TopNavbarComponent={…}
/>
```

Driver hook: `useAnimateScrollView(imageHeight, disableScale)` returning
`[scroll, onScroll, scale, translateYDown, translateYUp]`. Constants
`HEADER_HEIGHT` (collapsed bar) and `IMG_HEADER_HEIGHT` (expanded header).

Published prop tables — `AnimatedHeaderProps`: `imageHeight: number`,
`OverlayHeaderContent?: ReactNode`, `translateYUp: object | 0`,
`translateYDown: any`, `scale: 1 | object`, `imageStyle?: StyleProp<object>`,
`HeaderComponent?: object`, `headerImage?: array | object | number`.
`AnimatedScrollViewTitleProps`: `children: ReactNode`, `size?: number`,
`style?: StyleProp<object>`. Top-level extras: `headerMaxHeight`,
`topBarHeight`, `topBarElevation`, `disableScale`, plus `render*` function
variants of each slot component.

**Mapping to the approved architecture.** `AnimatedHeader` → the instrument
stage; `children` → `LibrarySection`; `AnimatedNavbar` → the sticky summary bar
with SAVE. Orbifold Play's app header, transport line, and PLAY/STOP chips sit
**outside** the `AnimatedScrollView`. `headerImage` and `imageStyle` are unused —
our header is a live Skia surface, so `HeaderComponent` carries it and the
`disableScale` behavior is re-derived for a canvas rather than a bitmap.

### 14.2 The Spotify reference row — exact published spec

```
songRow      flexDirection row · alignItems center · paddingVertical 12 · justifyContent space-between
songLeft     row · center · flex 1
songNumber   width 24 · marginRight 16 · fontSize 16 · weight 500 · #9CA3AF
songImage    48×48 · borderRadius 6 · marginRight 16
songInfo     flex 1
songTitle    fontSize 16 · weight 500 · marginBottom 4 · numberOfLines={1} · white
songMeta     row → songArtist 12px #9CA3AF · songPlays 12px #6B7280
songRight    row · center · gap 16
  likeButton   icon 16 · padding 4
  songDuration fontSize 14 · minWidth 40 · textAlign right · #9CA3AF
  moreButton   ellipsis 16 · padding 4
```

Three findings:

1. **Row height is 72 px** (48 image + 2×12 padding). With a 10 px dot instead
   of a 48 px thumbnail, **60 px** is the equivalent density.
2. **The whole row is a `TouchableOpacity`**, with only the like button, the
   duration text, and the ellipsis as separate targets — independently
   confirming the approved Option B. Our mapping is 1:1: ▶ quick-play ↔
   likeButton, relative date ↔ songDuration (`minWidth 40`, right-aligned), ⋯
   metadata sheet ↔ moreButton. See §12.2 for the web nesting caveat.
3. **The reference has no marquee** — `numberOfLines={1}` truncation only. The
   marquee is a separate ReactICX component (§14.3).

### 14.3 Marquee

Published dependency: `react-native-reanimated` — **already installed**.
Mechanism: `useFrameCallback` advances a shared `offset` by
`(speed × speedMultiplier × deltaTime) / 1000`, wrapping at
`contentWidth + spacing`; the content is rendered as **10 copies** in a row and
translated with `translateX: -offset`. Props: `speed = 50`, `spacing = 20`,
`reverse = false`, `pauseOnPress = false`, `holdToSpeedUp = false`,
`speedUpMultiplier = 3`. `contentWidth` is measured via `onLayout` on copy 0.

Adaptations per §11: **two copies**, mounted only for the **active row** and
only when the text overflows, unmounted otherwise, and suppressed under
`useReducedMotion()` (which the published component does not implement).
`useFrameCallback(…, true)` runs every frame for every mounted instance, so
mounting it per-row would be a real performance defect — the constraint and the
Pilot's design agree.

### 14.4 Dialog

Published dependencies: `react-native-reanimated`, `expo-blur`,
`react-native-worklets` — **all three already installed. Zero new
dependencies.**

Compound component over React Native's `Modal`: `Dialog` owns `isOpen`,
`isAnimating`, and an `animationProgress` shared value in context;
`Dialog.Trigger` supports `asChild` (clones the child with `onPress`);
`Dialog.Backdrop` takes `blurAmount = 20`,
`backgroundColor = "rgba(0,0,0,0.5)"`, `blurType = "dark"` and drives an
`AnimatedBlurView` whose `intensity` is animated through `useAnimatedProps` +
`withSpring`, with `LinearTransition` layout; plus `Dialog.Content` and
`Dialog.Close`. Exit uses `scheduleOnRN` to hop from the UI thread back to
React — the same mechanism `reacticx-bottom-sheet.tsx:60` already uses.

The existing `components/scale-dialog.tsx` is a **different**, stage-local
adaptation — no `Modal`, no compound API, positioned inside the instrument
stage. The library confirmations (save, overwrite, discard, delete) use the
published `Modal`-based compound pattern, because they are blocking
confirmations over the whole screen. `scale-dialog.tsx` is **not** reshaped;
both adaptations coexist serving different jobs.

### 14.5 Parity — what may and may not be claimed

`AGENTS.md` states: *"Ports cite the exact reference source and include parity
tests."* That invariant is **not** weakened, reinterpreted, or narrowed here.

This work is an **adaptation, not a line-by-line port**, and the documentation
must make that distinction explicit rather than claim a parity it cannot
demonstrate. ADR 0036 and `phase-01.md` must record:

1. **The exact published source** — the three URLs and retrieval date in §1.
2. **What is actually published** — for Parallax Header: the top-level
   `AnimatedScrollView` composition file and the prop tables. For Dialog and
   Marquee: the full component source.
3. **What is not published** — `useAnimateScrollView`, `AnimatedHeader`,
   `AnimatedNavBar`, and `constants` are absent from the Parallax Header page.
   A line-by-line port of the collapse mathematics is therefore **impossible
   from this source**, and no such claim may be made.
4. **The deviation from legacy `Animated` to Reanimated.** The published
   component uses React Native's legacy `Animated` API; this repository
   standardizes on Reanimated 4.5.0 across every animated component, matching
   `parallax-carousel.tsx`. Behavior is preserved; the driver is not.
5. **The justified omission of `expo-linear-gradient`.** It is used for a scrim
   over a header *photograph*. Orbifold Play's header is a live Skia instrument,
   not an image, so the dependency is unnecessary; a translucent `View` at the
   collapse boundary suffices if a scrim is wanted at all. **This is the only
   new dependency any of the three components would have introduced, and it is
   not being added.**
6. **The observable behavior that will be preserved** — stated concretely
   enough to be checked: header translates at a reduced rate relative to scroll,
   header scales on overscroll unless disabled, the overlay bar appears past the
   header height, `scrollEventThrottle` 16.
7. **Manual evidence at 320×568 and 390×844.**
8. **A visual/functional comparison against the reference architecture**, in
   place of code parity tests — which are impossible for unpublished sources and
   must not be faked.

---

## 15. Validation (resolved)

Beyond the standard `AGENTS.md` gate — `pnpm typecheck`, `pnpm lint`,
`pnpm test`, `pnpm build:web` — Phase 01 must verify:

| # | Check |
|---|---|
| V-01 | Create and persist a resource; **survives a page reload** |
| V-02 | Modify and **overwrite** |
| V-03 | **Save as new** without altering the original |
| V-04 | **Load** with and without dirty state (discard Dialog appears / does not) |
| V-05 | **Quick-play does not mutate the editor** (harmony, rhythm, scale, IDs, baselines, dirty state) |
| V-06 | **Stop during quick-play** stops it immediately |
| V-07 | **Delete the currently loaded resource** — content stays in the editor, `loadedId` cleared, becomes unsaved |
| V-08 | `localStorage` errors — blocked, quota — visible, recoverable, no false success, editor intact |
| V-09 | **Partially corrupt document** — survivors load, aggregate notice shown |
| V-10 | **200-record limit** per side — clear message, no silent eviction |
| V-11 | **320×568 and 390×844** |
| V-12 | Mobile browser over **HTTPS** |
| V-13 | **Chrome and Safari** if available |
| V-14 | **Native reports no false persistence** — no success message, no promise of retention |

Persistence itself does not use the microphone, but **quick-play uses audio**.
Audible behavior is therefore **not validated by a successful build**:
quick-play, switching rows, and Stop each require observation in a real
browser/device. This follows the same standard as the capture phases (ADR 0032,
ADR 0035 E-06).

---

## 16. Superseded recommendations (recorded, not in effect)

Earlier drafts of this inventory recommended the following. The Pilot overruled
each one; they are kept only so the reasoning is traceable and nobody
re-introduces them.

| Superseded recommendation | Replaced by | Why the Pilot's decision is better |
|---|---|---|
| Native adapter as an in-memory stub, mirroring `sensitivity-store.native.ts` | `unsupported` result (§4.2) | An in-memory stub for *content* tells the user their named resource was saved when it was not. Acceptable for one scalar; dishonest for user work. |
| Global `categories` collection referenced by `categoryId` | Per-record category snapshot (§6) | Avoids turning Phase 01 into category administration, and removes referential-integrity handling (rename, delete, orphaned references) from a first phase. |
| An "apply tempo" toggle on load, mirroring `onApply(analysis, applyTempo)` | BPM always restored (§9) | BPM is part of the resource. A toggle adds a decision to every load for a case the user can fix in one gesture afterwards. |
| Category palette = four brand colors + two new hues | Six colors distinct from all four tonal-function colors (§6.1) | A `#f3b15a` dot in the *harmony* list reads as "tonic". Reusing reserved semantic colors in a musical context is a real ambiguity, not a cosmetic one. |
| Reading `AGENTS.md`'s parity invariant as applying only to musical ports | Invariant unchanged; adaptation documented honestly (§14.5) | Narrowing a project invariant to fit the work is the wrong direction. The correct response is to document precisely what can and cannot be demonstrated. |

Also superseded: the earlier `hitSlop`-based 44 pt reasoning is replaced by the
requirement for genuinely ~44×44 targets (§12.1), and the earlier row budget
(154 px name column with three buttons) is replaced by the two-control budget
(178 px at 320 px).

---

## 17. Risks and constraints (carried forward)

1. **`src/app/index.tsx` is at its limit.** 937 lines, one component, ~20
   `useState` hooks. Phase 01 performs a **bounded extraction**: only library
   state leaves the file (a `useLibrary` hook or a `library/` module).
   Pre-existing transport, capture, and dialog state is **not** moved — this
   stays a feature phase, not a refactor phase.
2. **Nested scrolling on `react-native-web`.** A vertical scroll inside a
   horizontal `pagingEnabled` `FlatList` is standard on native but historically
   flakier on `react-native-web` 0.21, particularly momentum handoff and
   trackpad two-axis gestures. §2.4 shows nothing competes for the vertical
   axis. Phase 01 needs a real browser check **early in implementation**, not at
   acceptance; Phase 02 owns the fine-tuning.
3. **Quick-play and transport ownership** (§10) — one engine, one clock, an
   explicit audio-source distinction.
4. **Vertical budget at 320×568** (§2.5) — tune the collapse for the small
   breakpoint first.
5. **Storage failure paths** (§4.4, §5.2) — silent data loss is the worst
   outcome this feature can produce, and the unreadable-document rule exists
   precisely to prevent it.
6. **Web-only accessibility of nested interactive rows** (§12.2).
7. **Test coverage boundary.** Vitest runs only `packages/**/*.test.ts` in a
   `node` environment; there is no component-test infrastructure. All verifiable
   logic lives in `packages/music-core` and `packages/storage`; UI correctness is
   device/browser verification, as in every prior phase.
8. **Marquee frame cost** (§14.3) — active row only.

---

## 18. Deferred (explicitly out of scope)

- Expo-native persistence, and any native storage dependency;
- cloud sync, accounts, servers;
- export, import, and backup — the real answer to §4.5 fragility;
- global category management, filters, free color picking;
- combined harmony + rhythm resources (this edges into the deferred *sessions*
  concept);
- sorting beyond most-recently-modified;
- simultaneous multi-lane onset splitting and the other `detection-uplift`
  deferrals, which are untouched by this initiative.

---

## 19. Resolved decisions register

| ID | Decision | Resolution |
|---|---|---|
| OD-1 | Amend the brief | **Resolved** — un-defer named-resource persistence only; surgical edit (§0) |
| OD-2 | Reference source | **Resolved** — three pages retrieved and cited (§1, §14) |
| OD-3 | Scroll architecture | **Resolved** — Option 1, pinned transport (§13.1) |
| OD-4 | New `packages/storage/` | **Resolved** — yes, independent package (§3) |
| OD-5 | Async store API | **Resolved** — Promise-based from day one (§4.3) |
| OD-6 | Storage backend | **Resolved** — web `localStorage`; native returns `unsupported`; zero new dependencies (§4) |
| OD-7 | Row layout | **Resolved** — Option B, with real 44×44 targets (§12) |
| OD-8 | Quick-play ownership | **Resolved** — single engine, explicit contract (§10) |
| OD-9 | Category palette | **Resolved** — six tokens distinct from tonal-function colors (§6.1) |
| OD-10 | Gap resolutions | **Resolved** — §7 (save/edit/delete), §8 (dirty), §9 (load), §4.4 (limits) |
| OD-11 | Refactor allowance | **Resolved** — bounded extraction of library state only (§17.1) |
| OD-12 | Phase split | **Resolved** — two phases (§13.2, §13.3) |
| OD-13 | Initiative name | **Resolved** — `play-library` |

**No open decisions remain.** Two items require verification *during* the phase
rather than a decision now: the `sky`/`orchid` palette adjacency check (§6.1)
and the chosen approach to non-nested row interactivity on web (§12.2).

---

## 20. What this inventory is not

No ADR, no phase file, no branch, no code — inventory-first per `AGENTS.md`.
On Pilot approval of this document, the next artifacts are:

- `docs/play-library/phases/phase-01.md`;
- `docs/adr/0036-*.md` (persistence boundary and storage architecture);
- the surgical amendment to `ORBIFOLD_PLAY_BRIEF.md:98`;
- the `packages/storage/` runtime-ownership line in `AGENTS.md`;
- branch `play-library/phase-01`.
