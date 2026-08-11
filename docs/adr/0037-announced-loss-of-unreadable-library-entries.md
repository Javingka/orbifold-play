<!--
SPDX-License-Identifier: AGPL-3.0-only
-->

# ADR 0037 — Unreadable library entries are lost only after the user is told

- **Status:** Proposed — play-library Phase 02 step 02.2. Pilot ratifies after
  the browser reproduction and a device pass.
- **Date:** 2026-08-04
- **Initiative / Phase:** play-library / Phase 02
- **Deciders:** Pilot (Javier)

## Context

ADR 0036 §7 committed this feature to a plain rule: *data loss is never silent*.
It named three mechanisms — individually invalid records are skipped and
counted, a wholly unreadable document blocks writes, and the record cap refuses
rather than evicts.

Phase 01's verification pass found a fourth case that none of the three covers,
and it is the one where the rule actually breaks. `read()` returns
`{ records, skipped }` and discards the entries it could not decode; `write()`
re-encodes only the records the app holds. So the **first successful save after
a partial read is what makes the damage permanent**, and it says nothing.

Measured in `v0111-a` and recorded in the Phase 01 handoff: a six-record
document with four damaged entries loads as two records, the user is told *"4
saved items could not be read and were skipped"*, and the next save writes a
clean two-record document. The word *skipped* is true at load and misleading
five seconds later — nothing warned the user that the entries stopped existing,
and nothing could have, because only the store knows what the document still
holds.

This is not the whole-document block from ADR 0036 §7. That mechanism works and
is untouched: a document that fails to parse **entirely** still refuses every
write until an explicit, user-confirmed reset. Partial damage simply had no
equivalent.

The Phase 02 inventory (§8) put two answers to the Pilot as **OD-3**, and the
Pilot resolved it on 2026-08-04.

## Decision

### 1. A write that would destroy unreadable entries is refused once, with a count

The web store remembers what the last successful read could not decode. While
that count is greater than zero and unacknowledged, `write()` returns
`{ ok: false, reason: 'would-discard', discarded: n }` **before touching
`localStorage`**. Nothing is written, so cancelling costs the user nothing and
the stored document survives byte for byte.

The check runs before the storage handle is resolved, deliberately: asking
someone to confirm a loss and then failing on quota is the wrong order of
questions.

### 2. Consent is explicit, scoped to one document, and spent by the write

`acknowledgeUnreadableLoss()` records that the user has seen the count and
chosen to continue. It is callable only after that question has been answered.

- **A fresh read revokes it.** Consent was given for a specific loss the user was
  shown; a re-read may find a different document — a second tab, another build.
  Carrying consent across reads would let a save destroy entries nobody was
  asked about.
- **A successful write spends it.** Afterwards the document is exactly what was
  encoded, the unreadable entries are gone, and there is nothing left to warn
  about. The next save is an ordinary save.

### 3. The rule is pure, and lives in `packages/music-core`

`library-loss.ts` holds the state shape and the four transitions —
`observeDecodedDocument`, `acknowledgeUnreadableEntries`,
`forgetUnreadableEntries`, `unreadableEntriesBlockWrite` — plus
`describeUnreadableLoss`, the one sentence that names the loss. No browser, no
store, no render is needed to test any of it.

The sentence lives beside the rule because both the store's refusal message and
the confirmation the user answers are built from it. Two copies of that wording
would drift, and the copy that drifts is the one the user reads at the moment of
loss.

### 4. Every write path asks, not just Save

Saving a new resource, overwriting, renaming, and deleting all re-encode the
whole document, so all four destroy the unreadable entries. The refusal is
therefore handled in the single funnel every library write already passes
through (`runLibraryWrite` in `src/app/index.tsx`), not at four call sites where
one could be forgotten.

### 5. Reset is exempt, because it already asks

`reset()` is the one path allowed to overwrite an unreadable document, and its
own dialog states what it destroys (ADR 0036 §7). A second question about the
unreadable entries would be the same question asked twice.

### 6. The native adapter gains no state

`unreadableEntryCount()` returns `0` and `acknowledgeUnreadableLoss()` does
nothing. Nothing was read, so nothing can be lost — the zero is the truth here,
not a placeholder. ADR 0036 §5 stands.

## Alternatives rejected

### Option B — carry the unreadable entries through the write untouched

The other answer the inventory put to the Pilot, and the more generous-sounding
one: preserve the raw entries in the document so a future codec fix could
recover them.

It was rejected on cost. The document contract would have to change — the codec
must round-trip values it cannot understand — which probably means a version
bump, an ADR trigger of its own. Every count in the system becomes ambiguous:
do unreadable entries occupy the 200-per-side cap? Are they listed? And the
recovery story rests on a codec fix nobody has scheduled, while the library
accumulates permanent garbage in the meantime. Option A tells the truth at the
moment of loss, which is the standard this store already holds itself to.

### Warn at load instead of at save

Already shipped, and it is exactly what is not enough. The load-time notice is
accurate and appears before anything is lost; the loss happens later, on a save
the user does not connect to it. The moment of loss is the moment to ask.

### Block writes entirely, as the whole-document case does

Disproportionate. A partially damaged library is still a working library, and
locking the user out of saving until they reset — which destroys *everything* —
would trade a small loss for a total one.

### Let the store keep asking on every write

Consent that cannot be spent would produce the same dialog on every save for as
long as the session lasts, which is how users learn to dismiss dialogs without
reading them.

## Consequences

- The rule ADR 0036 §7 already stated now actually holds in the fourth case. No
  path exists where entries stop existing without the user being told first.
- Cancelling is genuinely free: no write is attempted, and the stored document is
  untouched.
- The load-time notice (*"N saved items could not be read and were skipped"*) is
  cleared once the loss has been made permanent, because *"the rest of your
  library is intact"* would then imply the entries are still recoverable. The
  dialog the user confirmed is the record of the loss.
- Deleting a record while unreadable entries are pending asks about the
  unreadable entries first. That is correct — the delete is what destroys them —
  but it means the question can appear in front of an operation the user did not
  think of as risky.
- `LibraryStoreResult`'s failure variant gains an optional `discarded` count, so
  callers word their own question instead of parsing a message string.
- Known limitation: consent is per store instance and per read. A second tab
  holding the same library is not coordinated, and neither was any earlier part
  of this store — `localStorage` events are not observed. Unchanged from ADR
  0036.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build:web` pass.
- Unit tests carry the exact Phase 01 scenario as a regression case: six
  records, four damaged, and the write refused with `discarded: 4` while the
  stored bytes stay identical.
- The whole-document block from ADR 0036 §7 is tested to be unchanged, including
  that acknowledgement cannot unblock it.
- A browser reproduction of the `v0111-a` scenario against the new behaviour,
  recording the record count in and out, in
  `docs/play-library/handoffs/phase-02-verifications.md`.
- The native adapter holds no new state.
