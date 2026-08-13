// SPDX-License-Identifier: AGPL-3.0-only
// The ReactICX Marquee's scroll arithmetic, extracted verbatim from the
// published component so it can be tested (play-library Phase 02 step 02.4).
//
// Source: https://www.reacticx.com/docs/components/marquee — the page publishes
// the full component source of `component/base/marquee.tsx`. Retrieved
// 2026-07-31 (phase-01-inventory.md §1) and re-fetched 2026-08-12 for this step,
// byte-identical both times at 338 134 bytes.
//
// This file is a PORT, not an adaptation: `advanceMarqueeOffset` reproduces the
// published `useFrameCallback` body line for line, which is what makes the
// parity tests in `marquee-offset.test.ts` meaningful. The published body is:
//
//     if (isPaused.value || contentWidth === 0) return;
//     const deltaTime = frameInfo.timeSincePreviousFrame ?? 0;
//     const distance = (speed * speedMultiplier.value * deltaTime) / 1000;
//     if (reverse) {
//       offset.value -= distance;
//       if (offset.value < -(contentWidth + spacing)) { offset.value = 0; }
//     } else {
//       offset.value += distance;
//       if (offset.value > contentWidth + spacing) { offset.value = 0; }
//     }
//
// The only change is shape: the published version mutates a Reanimated shared
// value in place, and this returns the next offset. Nothing about the numbers
// moves. In particular the wrap **snaps to 0 rather than subtracting the
// period**, so a frame that overshoots the wrap point loses its remainder. That
// is a real difference from a modulo, it is what the published component does,
// and it is preserved deliberately — at the shipped speed of 50 px/s a 16 ms
// frame advances 0.8 px, so the discarded remainder is under a pixel.
//
// `components/library-name-marquee.tsx` is where the adaptation lives, and its
// header states every deviation from the published component in the §14.5 style.

/** One frame of published Marquee motion. All distances in px, time in ms. */
export interface MarqueeFrame {
  contentWidth: number;
  /** `frameInfo.timeSincePreviousFrame ?? 0` at the call site. */
  deltaTime: number;
  offset: number;
  paused: boolean;
  reverse: boolean;
  spacing: number;
  /** Published default 50. */
  speed: number;
  /** Published `speedMultiplier.value`: 1, or `speedUpMultiplier` while held. */
  speedMultiplier: number;
}

/**
 * The next offset, given the current one. A paused marquee and one whose
 * content has not been measured yet both hold still, exactly as published.
 */
export function advanceMarqueeOffset(frame: MarqueeFrame): number {
  // Runs inside `useFrameCallback`, i.e. on the UI thread. Reanimated only
  // workletizes a function it is given directly, so an imported one must say so
  // itself or the frame callback throws on the first frame. Harmless in Vitest,
  // where it is an inert directive and the function is called from Node.
  'worklet';
  const { contentWidth, deltaTime, offset, paused, reverse, spacing, speed, speedMultiplier } =
    frame;
  if (paused || contentWidth === 0) return offset;

  const distance = (speed * speedMultiplier * deltaTime) / 1000;
  const period = contentWidth + spacing;

  if (reverse) {
    const next = offset - distance;
    return next < -period ? 0 : next;
  }
  const next = offset + distance;
  return next > period ? 0 : next;
}

/**
 * How many copies of the content a track needs before the visible window can
 * never run past the end of the content.
 *
 * This is NOT published — the reference hardcodes ten copies and states no
 * reason. It exists so the deviation to two copies in
 * `components/library-name-marquee.tsx` is a derivation with a test behind it
 * rather than one magic number swapped for a smaller one.
 *
 * Copy `i` sits at `i × period` where `period = contentWidth + spacing`, so `n`
 * copies reach `(n - 1) × period + contentWidth`. The offset runs over
 * `[0, period]`, so the visible window reaches at most `period + trackWidth`.
 * Requiring the first to cover the second gives
 * `n >= 2 + (trackWidth - contentWidth) / period`, and never fewer than two:
 * one copy alone leaves a gap the moment it starts scrolling off.
 *
 * Two copies therefore suffice exactly when `trackWidth <= contentWidth` — and
 * that is the condition under which our marquee mounts at all, since a name
 * that does not overflow its track is left static.
 */
export function marqueeCopiesNeeded(
  trackWidth: number,
  contentWidth: number,
  spacing: number,
): number {
  const period = contentWidth + spacing;
  if (period <= 0) return 2;
  return Math.max(2, 2 + Math.ceil((trackWidth - contentWidth) / period));
}
