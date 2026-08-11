<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# ADR 0036 — Named-resource persistence boundary and device-local storage architecture

- **Status:** Proposed — play-library Phase 01. Pilot ratifies after device
  validation (V-01..V-14, V-A, V-B).
- **Date:** 2026-07-31
- **Initiative / Phase:** play-library / Phase 01
- **Deciders:** Pilot (Javier)

## Context

`ORBIFOLD_PLAY_BRIEF.md` §"Deferred capabilities" deferred `persistence`
alongside sessions, composition timeline, AI authoring, song import, staff
editing, and desktop layouts, until the core mobile instrument is delightful and
stable.

ADR 0035 §"Persistence boundary (OD-4)" then introduced the first device-local
preference — a single detection-sensitivity scalar — and drew a deliberate line
around it: a settings-style preference, explicitly *not* musical-content
persistence, setting **no precedent** for the latter. It closed with:

> If the mechanism (e.g. `localStorage`) is later reused for content, that
> remains a separate, brief-level decision.

The app now generates harmonies and rhythms that a player cannot keep. Every
groove and progression is lost on reload. The Pilot requested content
persistence surfaced through a ReactICX Parallax Header shell, and resolved all
thirteen decisions in
`docs/play-library/inventories/phase-01-inventory.md` on 2026-07-31.

**This ADR is the separate, brief-level decision ADR 0035 called for.** It
supersedes that clause. ADR 0035's detection behavior, sensitivity model, and
its own scalar-preference scoping are otherwise untouched and remain in force.

## Decision

### 1. The persistence boundary moves, narrowly

The brief is amended to un-defer **persistence of named resources only**: a
user-named, categorized rhythm *or* harmony that can be saved, listed,
quick-played, reloaded, edited, and deleted on-device.

Still deferred, unchanged: **sessions**, composition timeline, AI authoring,
song import, **staff editing**, and desktop layouts. Also still deferred, and
explicitly out of scope here: cloud sync, accounts, servers, and export /
import / backup.

The brief amendment is **surgical** — it removes the single word `persistence`
from `ORBIFOLD_PLAY_BRIEF.md:98` and adds a precise scope statement. Every other
deferred item in that sentence stays untouched and unexamined.

The boundary that keeps this from drifting into *sessions*: a record holds
**one** resource of **one** type. A combined harmony + rhythm resource is
deliberately not supported, because that is where "a saved thing" becomes "a
saved session".

### 2. Musical identity is persisted; presentation and geometry are not

`FiniteTonnetzFace` is derived, not authored — `id`, `cell`, `pitchClasses`, and
`vertices` are produced by `createFiniteTonnetz()`. Persisting a face would
freeze generated geometry into user data. The minimal identity is
`{ rootPc, quality }`.

`AppRhythmLayer` mixes content (`steps`, `soundId`) with presentation (`label`,
`color`) and audio routing (`audioOrbit`, `role`). Only `steps` and `soundId`,
keyed by `role`, are user content.

**Scale identity is stored as `{ rootPc, mode }`, not as a `SCALE_OPTIONS` id.**
The inventory's first draft specified `scaleId: string`. That would have been
both a layering violation and a category error: `SCALE_OPTIONS` lives in
`src/app/index.tsx` (application layer) while validation belongs in pure
`packages/music-core`, and a carousel option `id` is presentation — it travels
with `title` and `subtitle`. `ScaleMode` and `SCALE_INTERVALS` are already
exported from `packages/music-core/src/scales.ts`, so `{ rootPc, mode }`
validates purely and unit-testably. Rehydration resolves it back to a
`ScaleCarouselOption`; if no option matches, the record still loads and the
scale falls back to the current selection.

`colorToken` is stored rather than a hex value, so the category palette can be
retuned without migrating user data.

Channel inclusion (`harmonyIncluded` / `rhythmIncluded`) is transport mixing
state, not resource content, and is not persisted.

### 3. Storage lives in a new `packages/storage/`, not in `packages/audio/`

The store is a platform adapter but not an audio one. Putting it in
`packages/audio/` would make the audio package the dump for every future
adapter; putting it in `components/` would leak platform access into the UI
layer. `packages/storage/` is a peer of `packages/audio/`, and `AGENTS.md`
gains one runtime-ownership line for it.

It follows the base/`.web`/`.native` module-resolution pattern already proven by
`packages/audio/src/sensitivity-store.*`: the base file re-exports the native
variant and Metro substitutes `.web.ts` on web.

### 4. Web/PWA `localStorage`, and **zero new dependencies**

Orbifold Play ships as a web/PWA application, which is the platform its test
users are on today. Phase 01 persistence targets React Native Web / PWA via
`localStorage`, under one versioned key `orbifold-play:library:v1`.

**No new dependencies:** no AsyncStorage, no SQLite, no FileSystem, no
IndexedDB wrapper. The ReactICX Dialog and Marquee dependencies
(`react-native-reanimated`, `expo-blur`, `react-native-worklets`) are already
installed, and `expo-linear-gradient` — the only dependency the three referenced
components would have introduced — is justifiably omitted because it scrims a
header photograph and Orbifold Play's header is a live Skia surface.

### 5. The native adapter returns `unsupported` and holds nothing

`library-store.native.ts` returns an explicit `unsupported` result from every
operation. It must **not** hold records in memory and report success.

This is a deliberate departure from `sensitivity-store.native.ts`. For a single
sensitivity scalar, silently holding a value for the session is harmless. For
user content it is a lie: the player would name and "save" a groove that
vanishes on reload. Concretely, a native build never shows a save-success
message, never promises retention, renders an explicit unavailable state rather
than an empty list — an empty list reads as "you have no saved items", a
different and false claim — and does not expose a SAVE button that silently
no-ops.

### 6. The API is Promise-based and result-returning from day one

Even though the web implementation is synchronous underneath. Every realistic
future backend is async, and shipping a synchronous API then converting it is a
breaking refactor through every call site.

Operations return a discriminated result rather than throwing:

```ts
type LibraryStoreFailure = 'unsupported' | 'blocked' | 'quota' | 'unreadable' | 'unknown';

type LibraryStoreResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: LibraryStoreFailure; message: string };
```

### 7. Data loss is never silent

Three distinct rules, each addressing a different way a library can quietly lose
a user's work:

- **Individually invalid records are skipped**, survivors load, and an
  aggregate notice tells the user how many could not be read.
- **A wholly unreadable document blocks writes.** It is never overwritten as if
  it were empty. The store holds a `readFailed` flag; while set, every write
  returns `unreadable` without touching `localStorage`. Only an explicit,
  user-confirmed reset — whose copy states what it destroys — clears it.
- **Record caps (200 per type) block the save with a clear message.** No silent
  eviction of the oldest record; that is data loss disguised as a feature.

On any storage failure the content the user is editing stays intact: a failed
save never clears the editor, the metadata form, or the pending selection, and
never reports success.

### 8. Durability is communicated honestly

There is no cloud sync, account, server, export, import, or backup. The UI
states plainly that clearing browser data deletes the library, and this must not
be softened into a promise of permanence the implementation cannot keep.
Export/import is the real answer to that fragility and stays deferred.

### 9. ReactICX work is an adaptation, documented as such

`AGENTS.md`'s invariant — *"Ports cite the exact reference source and include
parity tests"* — is **not** weakened, narrowed, or reinterpreted. Instead, the
documentation records precisely what can and cannot be demonstrated.

The Parallax Header page publishes only the top-level `AnimatedScrollView`
composition and the prop tables; `useAnimateScrollView`, `AnimatedHeader`,
`AnimatedNavBar`, and `constants` are **not published**. A line-by-line port of
the collapse mathematics is therefore impossible from this source, and no such
claim is made. The driver also deviates deliberately from the published legacy
`Animated` API to Reanimated 4.5.0, matching
`components/parallax-carousel.tsx`.

In place of code parity tests — impossible for unpublished sources, and which
must not be faked — the evidence is a stated set of preserved observable
behaviors (reduced-rate header translation, overscroll scale, overlay bar past
the header height, `scrollEventThrottle` 16) plus manual verification at
320×568 and 390×844. Prototype parity remains fully in force everywhere it
applies; this decision does not touch it.

## Alternatives rejected

### Keep persistence deferred entirely

Rejected by the Pilot. The instrument generates material the player cannot
keep; every session starts from nothing. This is the point at which the deferral
costs more than it protects.

### Un-defer persistence wholesale

Rejected. Removing the deferral without a boundary invites sessions, composition
timeline, and song import to follow by implication. The named-resource scope is
narrow, and §1 states exactly where it stops.

### Mirror `sensitivity-store.native.ts` with an in-memory native stub

Rejected — see §5. Acceptable for one scalar; dishonest for user work.

### A global `categories` collection referenced by `categoryId`

Rejected. Each record carries an independent snapshot of its category (name plus
one of six predefined color tokens). This keeps Phase 01 from becoming category
administration and removes referential-integrity handling — rename, delete,
orphaned references — from a first phase. Renaming one record's category does
not touch any other record.

### Reuse the four tonal-function colors as category colors

Rejected. A `#f3b15a` dot in the *harmony* list reads as "tonic". Reusing
reserved semantic colors in a musical context is a real ambiguity, not a
cosmetic one. The six category tokens are distinct from tonic `#f3b15a`,
subdominant `#56cfc4`, dominant `#e87bac`, and accent `#8aa0ff`, and the two
closest — `sky` and `orchid` — must be verified side by side at the real 10 px
dot size before the phase is accepted.

### An "apply tempo" toggle on load

Rejected. BPM is part of the resource, so loading restores it. A toggle adds a
decision to every load for a case the user can fix in one gesture afterwards.

### A second audio engine for quick-play

Rejected. Quick-play uses the single existing Strudel engine with an explicit
audio-source distinction, so the global transport always shows that audio is
active and the global Stop always stops it. No invisible audio path.

### A full-page collapsing scroll, or a pull-up panel library

Rejected. A full-page collapse forces PLAY/STOP into the collapsed bar — a large
change to a control tuned across several prior phases, and a direct risk to the
`AGENTS.md` invariant that playing state and Stop are always obvious. A pull-up
panel is the smallest change but abandons the parallax-header pattern the Pilot
asked for. The chosen architecture pins the app header, transport status, and
PLAY/STOP outside the scroll container, and scrolls only the instrument page.

## Consequences

- A player can keep, name, categorize, reload, and audition their work on
  web/PWA, and the app tells the truth about where that work lives and how it
  can be lost.
- The brief's deferral list is one word shorter and materially unchanged
  otherwise; the boundary is written down rather than implied.
- A third pure module family (record codec, validation, normalizer, structural
  comparison) joins `pyin.ts` / `onset-detection.ts` in `packages/music-core` —
  deterministic, dependency-free, unit-testable.
- A new `packages/storage/` exists as the home for future platform adapters
  that are not audio.
- Native builds gain an honest unsupported surface rather than a silent
  non-feature. Native persistence remains deferred behind a dependency decision.
- Dirty state is computed by structural comparison against a baseline, not
  inferred from edit events, so an edit-then-undo is correctly clean. Because
  BPM is global and part of the snapshot, changing it can mark both loaded sides
  dirty; this is intended and is not special-cased away.
- Known limitation: clearing browser data deletes the library. Export/import is
  the answer and is deferred.
- Known limitation: the vertical scroll container is uncontested only because
  rhythm orbits are tap-only today. The brief's "drag an orbit to rotate it" is
  not implemented; whoever scopes it inherits a gesture conflict on the vertical
  axis.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web` pass.
- The V-01..V-14 matrix in `docs/play-library/phases/phase-01.md`, with
  quick-play, row switching, and Stop **verified by listening** in a real
  browser or device — a successful build is not audio validation (the standard
  set by ADR 0032 and ADR 0035 E-06).
- V-A: `sky` and `orchid` compared side by side against subdominant and dominant
  at the real 10 px dot size on `#050609`, contrast-verified.
- V-B: the chosen approach to non-nested row interactivity on web, stated
  explicitly and verified with a screen reader.
- `package.json` gains no dependency.
- `packages/storage/src/library-store.native.ts` holds no module-level record
  state.
