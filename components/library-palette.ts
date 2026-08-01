// SPDX-License-Identifier: AGPL-3.0-only
// Presentation-only mapping from category token to color (play-library
// Phase 01, inventory §6.1). The stored value is the token, never the hex, so
// changing any value here requires no data migration.
//
// These six must stay visually distinct from the four colors reserved for
// tonal function — tonic #f3b15a, subdominant #56cfc4, dominant #e87bac,
// accent #8aa0ff — and none of those four may be reused here: a dot in the
// harmony list that reads as a tonal-function marker is a false statement
// about the music.
//
// `graphite` is the one non-chromatic token and it is deliberate. Verification
// V-A measured the proposed `orchid` #D562D8 at ΔE2000 14.0 from dominant and
// 10.1 from `iris` — the tightest pair in the whole set, and between two
// categories the user picks between. Every saturated alternative in that arc
// collides with accent or dominant, both reserved. Graphite lifts the worst
// pair anywhere in the palette to 16.2, level with lime/fern.
import type { LibraryCategoryColor } from '@/packages/music-core/src/library-record';

export const LIBRARY_CATEGORY_HEX: Record<LibraryCategoryColor, string> = {
  ember: '#E4564E',
  lime: '#B7D64F',
  fern: '#5CC46E',
  sky: '#45B0E0',
  iris: '#A46FE2',
  graphite: '#7C8698',
};

/** Reserved elsewhere in the app; listed so the adjacency check has one source. */
export const RESERVED_TONAL_HEX = {
  tonic: '#f3b15a',
  subdominant: '#56cfc4',
  dominant: '#e87bac',
  accent: '#8aa0ff',
} as const;

export const LIBRARY_DOT_SIZE = 10;
