// SPDX-License-Identifier: AGPL-3.0-only
// Which single library row is "active" for marquee purposes
// (play-library Phase 02 step 02.4, phase-01-inventory.md §11).
//
// The rule is small enough to inline and easy enough to get wrong that it is
// worth stating once, in one place, with tests: `useFrameCallback(…, true)`
// runs every frame for every mounted instance, so "exactly one" is a
// performance constraint, not only a design preference. Two active rows is a
// defect that looks like a design choice.
import type { LibraryResourceType } from '../../music-core/src/library-record';

export interface ActiveRowQuery {
  harmonyLoadedId: string | null;
  /** The globally quick-playing record, if any — there is only ever one. */
  playingId: string | null;
  rhythmLoadedId: string | null;
  /** The side currently on screen in the pager. */
  visibleSide: LibraryResourceType;
}

/**
 * §11, in order: a quick-playing row wins, whichever side it is on; otherwise
 * the loaded row of the visible side; otherwise nothing is active and every
 * row stays truncated.
 *
 * The quick-playing row wins even when it is on the side the user cannot see.
 * That is deliberate: it keeps the answer to "which row is active" independent
 * of which side is showing, so a swipe cannot silently start a second marquee
 * while the first is still sounding.
 */
export function resolveActiveRowId(query: ActiveRowQuery): string | null {
  if (query.playingId !== null) return query.playingId;
  return query.visibleSide === 'harmony' ? query.harmonyLoadedId : query.rhythmLoadedId;
}
