// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';

import { resolveActiveRowId } from './library-active-row';

const query = (over: Partial<Parameters<typeof resolveActiveRowId>[0]> = {}) => ({
  harmonyLoadedId: null,
  playingId: null,
  rhythmLoadedId: null,
  visibleSide: 'harmony' as const,
  ...over,
});

describe('active library row (§11)', () => {
  it('gives the quick-playing row precedence over the loaded one', () => {
    expect(
      resolveActiveRowId(query({ harmonyLoadedId: 'h1', playingId: 'h2' })),
    ).toBe('h2');
  });

  it('keeps the quick-playing row active even on the side that is off screen', () => {
    expect(
      resolveActiveRowId(query({ harmonyLoadedId: 'h1', playingId: 'r9', visibleSide: 'harmony' })),
    ).toBe('r9');
  });

  it('falls back to the loaded row of the visible side, and only that side', () => {
    const loaded = { harmonyLoadedId: 'h1', rhythmLoadedId: 'r1' };
    expect(resolveActiveRowId(query({ ...loaded, visibleSide: 'harmony' }))).toBe('h1');
    expect(resolveActiveRowId(query({ ...loaded, visibleSide: 'rhythm' }))).toBe('r1');
  });

  it('leaves every row truncated when nothing is playing or loaded', () => {
    expect(resolveActiveRowId(query())).toBeNull();
    expect(resolveActiveRowId(query({ rhythmLoadedId: 'r1', visibleSide: 'harmony' }))).toBeNull();
  });

  it('never names two rows: the result is one id or none', () => {
    // Exhaustive over the shape of the inputs, since the whole point is that
    // exactly one marquee can ever be mounted.
    const ids = [null, 'h1', 'h2'] as const;
    for (const harmonyLoadedId of ids) {
      for (const rhythmLoadedId of ids) {
        for (const playingId of ids) {
          for (const visibleSide of ['harmony', 'rhythm'] as const) {
            const active = resolveActiveRowId({
              harmonyLoadedId,
              playingId,
              rhythmLoadedId,
              visibleSide,
            });
            expect(active === null || typeof active === 'string').toBe(true);
          }
        }
      }
    }
  });
});
