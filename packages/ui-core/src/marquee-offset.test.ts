// SPDX-License-Identifier: AGPL-3.0-only
// Parity tests for the ReactICX Marquee arithmetic (play-library Phase 02
// step 02.4). AGENTS.md: "Ports cite the exact reference source and include
// parity tests." The Marquee page publishes the full component source, so
// unlike the Parallax Header collapse mathematics this one CAN be checked
// against the reference — and is, here.
//
// The oracle below is the published `useFrameCallback` body transcribed
// independently, mutating a `{ value }` object the way the published code
// mutates a shared value. If `advanceMarqueeOffset` ever drifts from the
// reference, these disagree.
import { describe, expect, it } from 'vitest';

import { advanceMarqueeOffset, marqueeCopiesNeeded } from './marquee-offset';

/**
 * Published source, transcribed. Do not refactor this into the implementation:
 * a test that calls the code under test as its own oracle proves nothing.
 */
function publishedFrame(
  offset: { value: number },
  opts: {
    contentWidth: number;
    isPaused: boolean;
    reverse: boolean;
    spacing: number;
    speed: number;
    speedMultiplier: number;
    timeSincePreviousFrame: number | null;
  },
): void {
  if (opts.isPaused || opts.contentWidth === 0) return;
  const deltaTime = opts.timeSincePreviousFrame ?? 0;
  const distance = (opts.speed * opts.speedMultiplier * deltaTime) / 1000;

  if (opts.reverse) {
    offset.value -= distance;
    if (offset.value < -(opts.contentWidth + opts.spacing)) {
      offset.value = 0;
    }
  } else {
    offset.value += distance;
    if (offset.value > opts.contentWidth + opts.spacing) {
      offset.value = 0;
    }
  }
}

/** Published defaults, from the component's parameter list. */
const DEFAULTS = { speed: 50, spacing: 20, speedUpMultiplier: 3 } as const;

const frame = (over: Partial<Parameters<typeof advanceMarqueeOffset>[0]> = {}) => ({
  contentWidth: 240,
  deltaTime: 16,
  offset: 0,
  paused: false,
  reverse: false,
  spacing: DEFAULTS.spacing,
  speed: DEFAULTS.speed,
  speedMultiplier: 1,
  ...over,
});

describe('ReactICX Marquee offset arithmetic (parity)', () => {
  it('advances by (speed × speedMultiplier × deltaTime) / 1000', () => {
    // 50 px/s over 16 ms is 0.8 px, and the multiplier scales it linearly.
    expect(advanceMarqueeOffset(frame())).toBeCloseTo(0.8, 12);
    expect(advanceMarqueeOffset(frame({ speedMultiplier: DEFAULTS.speedUpMultiplier }))).toBeCloseTo(
      2.4,
      12,
    );
    expect(advanceMarqueeOffset(frame({ deltaTime: 8 }))).toBeCloseTo(0.4, 12);
  });

  it('holds still while paused and before the content is measured', () => {
    expect(advanceMarqueeOffset(frame({ offset: 37, paused: true }))).toBe(37);
    // contentWidth === 0 is the published guard, and it is exactly zero, not
    // "small": an unmeasured marquee must not creep.
    expect(advanceMarqueeOffset(frame({ contentWidth: 0, offset: 37 }))).toBe(37);
  });

  it('wraps forward at contentWidth + spacing, by snapping to 0', () => {
    const period = 240 + 20;
    // One frame short of the period: still running. The step is 0.8 px, so
    // starting 1 px out lands at 259.8 and has not reached 260 yet.
    const near = advanceMarqueeOffset(frame({ offset: period - 1 }));
    expect(near).toBeCloseTo(period - 0.2, 12);
    expect(near).toBeLessThan(period);
    // Half a step out, the same frame does cross and resets.
    expect(advanceMarqueeOffset(frame({ offset: period - 0.4 }))).toBe(0);
    // Past it: snapped to 0, and the overshoot is discarded rather than carried.
    expect(advanceMarqueeOffset(frame({ offset: period }))).toBe(0);
    expect(advanceMarqueeOffset(frame({ deltaTime: 1000, offset: period - 1 }))).toBe(0);
  });

  it('wraps in reverse at -(contentWidth + spacing)', () => {
    const period = 240 + 20;
    expect(advanceMarqueeOffset(frame({ offset: 0, reverse: true }))).toBeCloseTo(-0.8, 12);
    expect(advanceMarqueeOffset(frame({ offset: -period, reverse: true }))).toBe(0);
  });

  it('matches the published frame callback over a full wrap, in both directions', () => {
    for (const reverse of [false, true]) {
      for (const speedMultiplier of [1, DEFAULTS.speedUpMultiplier]) {
        const mine = { value: 0 };
        const theirs = { value: 0 };
        // Long enough to cross the wrap several times at either multiplier.
        for (let i = 0; i < 3000; i += 1) {
          // Vary the frame time: a fixed 16 ms would hide any dependence on it.
          const deltaTime = 8 + (i % 5) * 4.25;
          mine.value = advanceMarqueeOffset({
            contentWidth: 240,
            deltaTime,
            offset: mine.value,
            paused: false,
            reverse,
            spacing: DEFAULTS.spacing,
            speed: DEFAULTS.speed,
            speedMultiplier,
          });
          publishedFrame(theirs, {
            contentWidth: 240,
            isPaused: false,
            reverse,
            spacing: DEFAULTS.spacing,
            speed: DEFAULTS.speed,
            speedMultiplier,
            timeSincePreviousFrame: deltaTime,
          });
          expect(mine.value).toBe(theirs.value);
        }
        // The run has to have actually wrapped, or it proved only that adding
        // works. 3000 frames at ~0.85 px each is well past several periods.
        expect(Math.abs(mine.value)).toBeLessThanOrEqual(260);
      }
    }
  });

  it('treats a missing frame time as the published `?? 0` does', () => {
    const theirs = { value: 12 };
    publishedFrame(theirs, {
      contentWidth: 240,
      isPaused: false,
      reverse: false,
      spacing: 20,
      speed: 50,
      speedMultiplier: 1,
      timeSincePreviousFrame: null,
    });
    expect(theirs.value).toBe(12);
    expect(advanceMarqueeOffset(frame({ deltaTime: 0, offset: 12 }))).toBe(12);
  });
});

describe('copies needed (our deviation from the published ten)', () => {
  it('is two exactly when the content is at least as wide as the track', () => {
    expect(marqueeCopiesNeeded(178, 240, 20)).toBe(2);
    expect(marqueeCopiesNeeded(240, 240, 20)).toBe(2);
    // One pixel of overflow is still overflow, which is the mount condition.
    expect(marqueeCopiesNeeded(241, 240, 20)).toBe(3);
  });

  it('never returns fewer than two, however short the content', () => {
    expect(marqueeCopiesNeeded(0, 240, 20)).toBe(2);
    expect(marqueeCopiesNeeded(10, 1000, 20)).toBe(2);
    expect(marqueeCopiesNeeded(178, 0, 0)).toBe(2);
  });

  it('covers the visible window at the last offset before the wrap', () => {
    // The property the number is for, checked directly rather than trusted:
    // content must reach the far edge of the window at the worst-case offset.
    for (const trackWidth of [80, 178, 240, 320, 700]) {
      for (const contentWidth of [40, 100, 240, 260]) {
        const spacing = 20;
        const copies = marqueeCopiesNeeded(trackWidth, contentWidth, spacing);
        const period = contentWidth + spacing;
        const contentReach = (copies - 1) * period + contentWidth;
        expect(contentReach).toBeGreaterThanOrEqual(period + trackWidth);
      }
    }
  });

  it('agrees with two copies on the shipped 320 px budget', () => {
    // §12.1 leaves ≈178 px for the name column at 320 px wide. Any name that
    // overflows it has contentWidth > 178, so two copies is right for every
    // name the marquee will ever mount for.
    for (const contentWidth of [179, 200, 400, 2000]) {
      expect(marqueeCopiesNeeded(178, contentWidth, 20)).toBe(2);
    }
  });
});
