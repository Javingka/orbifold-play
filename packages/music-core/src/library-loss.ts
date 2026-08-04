// SPDX-License-Identifier: AGPL-3.0-only
// The rule that stands between a partially unreadable library and a save that
// makes the damage permanent (play-library Phase 02 step 02.2, ADR 0037).
//
// Phase 01 shipped two failure modes for a stored document, and they are still
// correct: a document that fails to parse *entirely* blocks every write, and
// individually invalid records are skipped so the survivors load. What Phase 01
// did not have is the moment in between. `write()` re-encodes only the records
// the app holds, so the first successful save after a partial read rewrites the
// document without the entries the codec could not read — measured in `v0111-a`
// as six records in, three records out, with no second word to the user.
//
// This module is that missing rule, kept pure so it can be tested without a
// browser, a store, or a render. It decides *whether* a write may proceed; it
// does not decide what the user is shown, when they are asked, or by which
// component.
/**
 * What the last successful read learned about entries it could not decode, and
 * whether the user has since been told that saving destroys them.
 */
export interface UnreadableEntryState {
  /** Entries present in the stored document that this build cannot decode. */
  readonly count: number;
  /** True once the user has been told, in words, what the next write costs. */
  readonly acknowledged: boolean;
}

export const NO_UNREADABLE_ENTRIES: UnreadableEntryState = { count: 0, acknowledged: false };

/**
 * Folds a decode result into the state.
 *
 * A fresh read always resets acknowledgement: consent was given for a specific
 * loss the user was shown, and a re-read may find a different document — the
 * user may have opened a second tab, or another build may have rewritten the
 * library. Carrying consent across reads would let a save destroy entries
 * nobody was ever asked about.
 */
export function observeDecodedDocument(skipped: number): UnreadableEntryState {
  if (!Number.isInteger(skipped) || skipped <= 0) return NO_UNREADABLE_ENTRIES;
  return { count: skipped, acknowledged: false };
}

/** The user has been shown the count and chose to continue. */
export function acknowledgeUnreadableEntries(state: UnreadableEntryState): UnreadableEntryState {
  if (state.count === 0) return NO_UNREADABLE_ENTRIES;
  return { count: state.count, acknowledged: true };
}

/**
 * After a write lands, the entries are gone from the document, so there is
 * nothing left to warn about and nothing left to consent to.
 */
export function forgetUnreadableEntries(): UnreadableEntryState {
  return NO_UNREADABLE_ENTRIES;
}

/** True while a write would silently destroy entries nobody has agreed to lose. */
export function unreadableEntriesBlockWrite(state: UnreadableEntryState): boolean {
  return state.count > 0 && !state.acknowledged;
}

/**
 * The sentence that names the loss.
 *
 * It lives here rather than in the store or the page because both need it and
 * they must not drift: the store returns it as the refusal's message, and the
 * confirmation the user answers is built from the same count. Wording, not
 * presentation — nothing here decides what a dialog looks like.
 */
export function describeUnreadableLoss(count: number): string {
  if (count <= 0) return '';
  const items = count === 1 ? '1 saved item' : `${count} saved items`;
  const verb = count === 1 ? 'it' : 'them';
  return `${items} in your library could not be read, and saving now removes ${verb} from this device for good. Everything you can see stays.`;
}
