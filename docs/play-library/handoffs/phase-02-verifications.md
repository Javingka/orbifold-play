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
