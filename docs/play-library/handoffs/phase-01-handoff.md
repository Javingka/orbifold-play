# play-library Phase 01 — handoff

Named-resource persistence for harmonies and rhythms, on web/PWA, with no new
dependencies. Eleven steps on one branch, `play-library/phase-01`, one commit
each. This document is the phase's account of itself: what shipped, what each
acceptance row was checked against, what is still owed, and what the next phase
inherits.

The detailed observations live in
[`phase-01-verifications.md`](phase-01-verifications.md); this file cites them
rather than repeating them.

---

## What shipped

| Area | Files |
| --- | --- |
| Record model, codec, validation | `packages/music-core/src/library-record.ts` |
| Normalizer and dirty comparison | `packages/music-core/src/library-snapshot.ts` |
| Pure state transitions | `packages/music-core/src/library-mutations.ts` |
| Storage adapters | `packages/storage/src/library-store{,-types,.web,.native}.ts` |
| Library state hook | `components/use-library.ts` |
| Row, list, palette | `components/library-row.tsx`, `library-section.tsx`, `library-palette.ts` |
| Metadata sheet, confirmations | `components/library-metadata-sheet.tsx`, `library-confirm-dialog.tsx` |
| Parallax header shell | `components/parallax-header-scroll.tsx` |
| Wiring, save/load/quick-play | `src/app/index.tsx` |

Roughly 7,700 added lines, of which 1,600 are unit tests and 2,600 are the
inventory, phase and verification documents.

**Zero new dependencies.** No AsyncStorage, no SQLite, no FileSystem, no
IndexedDB, no `expo-linear-gradient`. Web persistence is `localStorage` under one
key, `orbifold-play:library:v1`.

---

## Acceptance coverage

| # | Check | Status | Evidence |
| --- | --- | --- | --- |
| V-01 | Create and persist; survives reload | **Pass** | Browser `v018-a`/`v018-c`; record stored with payload, metadata and both timestamps, listed again after reload — verifications §V-D |
| V-02 | Modify and overwrite | **Pass** | Browser `v018-a`; same `id`, `createdAt` preserved, `updatedAt` advanced — §V-D |
| V-03 | Save as new without altering the original | **Pass** | Browser `v018-a`; original payload **and** `updatedAt` byte-identical — §V-D |
| V-04 | Load with and without dirty state | **Pass** | Browser `v019-a`/`v019-b`, 47/47; discard dialog appears only when dirty, both sides — §V-04 |
| V-05 | Quick-play does not mutate the editor | **Pass (measured)**, ear pass owed | Browser `v0110-a`, 35/35; Web Audio graph measured, editor state byte-identical throughout — §V-05/V-06 |
| V-06 | Stop during quick-play stops it immediately | **Pass (measured)**, ear pass owed | Browser `v0110-a`; 0 voices scheduled in the 2.5 s after Stop — §V-05/V-06 |
| V-07 | Delete the loaded resource | **Pass** | Browser `v018-b`; record gone, music still in the editor as unsaved content, `loadedId` cleared — §V-D |
| V-08 | Storage errors: blocked, quota | **Pass** | Unit tests with injected stubs; browser `v018-b` and `v0111-a` — quota refused and recoverable, blocked storage named and survivable |
| V-09 | Partially corrupt document | **Pass** | Unit tests; browser `v0111-a` — 2 survivors loaded, 4 damaged skipped and counted in words |
| V-10 | 200-record cap per side | **Pass** | Unit tests; browser `v018-b` and `v0111-a` — refusal message, nothing evicted, per side |
| V-11 | 320×568 and 390×844 | **Pass** | Browser `v0111-a` at both sizes; no page-level horizontal overflow, 44 px controls, nothing unreachable |
| V-12 | Mobile browser over HTTPS | **Owed — Pilot** | Not yet run |
| V-13 | Chrome and Safari | **Partial** | Chrome 150 headless throughout; Safari owed — Pilot |
| V-14 | Native reports no false persistence | **Pass (code path)** | `library-store.native.ts` returns `unsupported` from every call and holds no state; `use-library.ts` maps it to its own status, never an empty list; no native build was run |
| V-A | Palette adjacency at the real dot size | **Pass** | ΔE2000 measured for all pairs; `orchid` replaced by graphite on the Pilot's decision — §V-A |
| V-B | No nested interactive rows on web | **Pass (structure)**, screen-reader pass owed | Sibling press layer, verified in the a11y tree; VoiceOver pass owed — Pilot |

Four rows are owed and all four need a human: V-12, V-13, the V-05/V-06 ear
pass, and the V-B screen-reader pass. They are listed again at the end with what
exactly to do.

## Gate

```sh
pnpm typecheck   # clean
pnpm lint        # clean
pnpm test        # 171 passed
pnpm build:web   # exported to dist
```

---

## What the phase decided, and why

- **Identity, not presentation, is what gets saved** (§5). A record stores the
  musical content and its BPM; it does not store the view, the channel toggles,
  or the transport.
- **Categories are per-record snapshots.** Renaming one record's category does
  not touch any other record. No global category registry exists.
- **The unsaved indicator beside SAVE reports the side on screen**, because SAVE
  saves the side on screen. The per-row `UNSAVED CHANGES ·` marker is the
  view-independent one.
- **Quick-play ignores the editor's channel toggles.** H/R are the editor's mix;
  a saved record is not the editor's mix. Muting harmony in the editor does not
  silence a quick-played harmony.
- **An unreadable document blocks writes.** A library that failed to parse is
  never overwritten by whatever the session happens to hold; only an explicit
  reset clears the block, and it says what it destroys.
- **Native holds nothing in memory.** The `unsupported` result is the whole
  answer — no success message, no list, no promise of retention. This is a
  deliberate departure from `sensitivity-store.native.ts`, whose in-memory stub
  is acceptable for one scalar and dishonest for user content.

## Findings worth carrying, not just fixing

- **The device pass found something the browser runs could not.** The Pilot
  quick-played a saved rhythm and stopped it with the bottom transport chip; the
  H/R tray opened on the press that *stopped* the sound. The adapted
  `StackedChips` counted trigger presses, and quick-play changes the transport
  without one, so the two drifted apart by exactly one press. Fixed by making the
  tray controlled by the page's transport state rather than by the press count —
  see the channel-tray section of the verifications file. The general lesson for
  Phase 02: any adapted component that holds state the app also owns will drift
  the moment a second path touches that state.

- **A save rewrites the document without the entries it could not read.** After
  a partial-corruption load, the user is told *"4 saved items could not be read
  and were skipped"* — and the next successful save makes that permanent, with
  no second warning. Measured in `v0111-a`: a 6-record document with 4 damaged
  entries becomes a clean 3-record document. Defensible (the entries were
  unreadable anyway) but currently silent at the moment of loss. Phase 02 should
  either say so at save time or keep the unreadable entries aside.
- **The harmony chip strip is virtualised**, so the DOM holds only the chips near
  the viewport. Any future check that counts chips is counting scroll position,
  not content.
- **`Page.addScriptToEvaluateOnNewDocument` is how audio gets measured.** The
  probe must be installed before app scripts run; measuring after the fact misses
  the nodes already created.

---

## Known limitations

- No export, import, or backup. Clearing browser data deletes the library, and
  the UI says so in those words.
- No cloud sync, accounts, or servers.
- Persistence is web/PWA only; native is explicitly unsupported, not degraded.
- Sorting is most-recently-modified only.
- Categories have no global management, by decision above.
- Names are truncated; the marquee is Phase 02.
- The cap is 200 records per side, refused with a message rather than evicted.

## Parity statement (AGENTS.md §14.5)

This work is an **adaptation of ReactICX components, not a line-by-line port**,
and no parity claim is made that cannot be demonstrated.

- **Published and used**: the Parallax Header's top-level `AnimatedScrollView`
  composition file and prop tables; the full source of Dialog and Marquee.
- **Not published**: `useAnimateScrollView`, `AnimatedHeader`, `AnimatedNavBar`,
  `constants`. A line-by-line port of the collapse mathematics is therefore
  impossible from this source and is not claimed.
- **Deliberate deviation**: legacy `Animated` → Reanimated 4.5.0, matching the
  rest of this repository. Behaviour preserved, driver replaced.
- **Justified omission**: `expo-linear-gradient` scrims a header *photograph*;
  this header is a live Skia surface, so the dependency is unnecessary — and it
  is the only new dependency any of the three components would have added.
- **Evidence in place of parity tests**: manual verification at 320×568 and
  390×844, recorded in `phase-01-verifications.md`. Parity tests against
  unpublished sources would be fabricated, and are not written.

---

## Proposal for Pilot ratification — ADR 0036

`docs/adr/0036-named-resource-persistence-boundary-and-storage-architecture.md`
is **Proposed**, with its own condition: *"Pilot ratifies after device
validation (V-01..V-14, V-A, V-B)."*

Eleven of fourteen matrix rows plus V-A are verified; V-12, V-13 and the two
human passes are outstanding. **The proposal is therefore: ratify once those four
are done, not before.** The decision itself — `localStorage` under one key, a
typed-result store, no new dependencies, native unsupported rather than faked —
is implemented exactly as the ADR describes, and nothing in the implementation
contradicts it.

Per `AGENTS.md`, `docs/mobile-play/decisions.md` is the Pilot's file; this
paragraph is a proposal, not an edit.

## Carry-over to Phase 02

1. **The four owed verifications** below.
2. **Marquee for long names** (deferred from 01.6).
3. **Loss at save time after a partial-corruption read** — the finding above.
4. **Nested-scroll fine-tuning**, explicitly deferred from 01.1.
5. **Orbit rotation vs the vertical scroll container** — the day a drag gesture
   rotates an orbit, it competes with the scroll axis this phase introduced.
6. **`src/app/index.tsx` is still the largest file in the repository.** Step 01.5
   extracted library state only; transport, capture and dialog state were left
   where they were, on purpose, to keep this phase's diff reviewable.

## What is owed, and by whom

These need a person with a device; none of them can be closed from here.

| Owed | What to do |
| --- | --- |
| **V-05 / V-06 by ear** | Quick-play a saved rhythm and a saved harmony: does it sound like what was saved, at that tempo? Does STOP cut immediately? Does an edit while a row sounds leave the row playing? |
| **V-B / V-C / V-04 with VoiceOver** | Each row announced as one thing with its two buttons separate; the unsaved indicator announced; the discard dialog reachable and its focus sane. |
| **V-12** | Load over HTTPS on a phone and save, reload, load a record. |
| **V-13** | Repeat the quick-play sequence in Safari as well as Chrome. |
