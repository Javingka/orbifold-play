// SPDX-License-Identifier: AGPL-3.0-only
// Adapted from the ReactICX Marquee, retrieved 2026-07-31 from
// https://www.reacticx.com/docs/components/marquee and re-fetched 2026-08-12
// for this step, byte-identical both times (338 134 bytes).
//
// play-library Phase 02 step 02.4, inventory §11 and §14.3.
//
// What is published (§14.5 point 2): the full component source of
// `component/base/marquee.tsx`, including the `useFrameCallback` body. Unlike
// the Parallax Header, whose collapse mathematics is absent from its page, this
// component's arithmetic CAN be ported line for line and checked — it is, in
// `packages/ui-core/src/marquee-offset.ts`, and
// `packages/ui-core/src/marquee-offset.test.ts` runs our copy against a
// transcription of the published body over a full wrap in both directions.
// A parity claim is made for the offset arithmetic and for nothing else.
//
// Deviations from the published component, each with its reason:
//
//   1. TWO copies, not ten. Not a taste change: the reference hardcodes 10 and
//      states no reason, and `marqueeCopiesNeeded` derives that two suffice
//      whenever the content is at least as wide as the track — which is the
//      only condition under which this mounts. Eight extra copies of the name
//      would be eight extra text nodes per active row for nothing.
//
//   2. Mounted only when the name actually OVERFLOWS, and only on the active
//      row (§11). `useFrameCallback(…, true)` runs on every frame for every
//      mounted instance, so a per-row marquee is a measurable frame cost, not a
//      stylistic one — inventory §16 lists it as risk 8.
//
//   3. Suppressed under `useReducedMotion()`, which the published component
//      does not implement at all. Motion off, function intact: the name then
//      truncates with an ellipsis, and the whole name is still in the row's
//      `accessibilityLabel` and in the metadata sheet (§11 — the marquee may
//      never be the only way to read a name).
//
//   4. No `Pressable`, and therefore no `pauseOnPress`, `holdToSpeedUp`, or
//      `speedUpMultiplier`. The published component wraps its content in a
//      Pressable for those two props. This row's press target is a SIBLING
//      layer beneath the visual content (V-B, see `library-row.tsx`), and the
//      content is `pointerEvents="none"` inside an aria-hidden subtree, so a
//      Pressable here would be both dead and, on web, a button inside a button.
//      The arithmetic keeps `speedMultiplier` as a parameter — parity is with
//      the published formula, not with a subset of it — and this caller passes
//      the published resting value of 1.
//
//   5. `reverse` is not exposed. The published default is `false` and a
//      right-to-left name scroll is not a decision this step is making.
//
// Speed and spacing keep the published defaults (50 px/s, 20 px).
//
// Step 02.4 flagged the resulting cycle at 320 px as possibly too slow and left
// the judgement to 02.6. Measured on the running app at 320 × 568 with a
// 54-character name: the copy is 381 px wide in a 181 px track, the offset
// advances at 50.0 px/s — the published speed exactly — the full cycle is 8.0 s,
// and the 200 px that do not fit have all passed by within 4.0 s. Kept. The 8 s
// is a consequence of the NAME's length, not of the speed: the constant sets
// reading pace, so raising it to shorten the cycle would make every overflowing
// name harder to read, including the ones that only just overflow. And no
// reader is ever waiting on it — the whole name is in the row's accessibility
// label and in the metadata sheet (§11).
import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';

import { advanceMarqueeOffset } from '@/packages/ui-core/src/marquee-offset';

/** Published defaults. */
const SPEED = 50;
const SPACING = 20;
/** Deviation 1, derived by `marqueeCopiesNeeded`. */
const COPIES = 2;

interface LibraryNameMarqueeProps {
  /** §11: exactly one row in the whole app may pass `true`. */
  active: boolean;
  style?: StyleProp<TextStyle>;
  text: string;
}

export function LibraryNameMarquee({ active, style, text }: LibraryNameMarqueeProps) {
  const reduceMotion = useReducedMotion();

  // Deviations 2 and 3, as an unmount rather than a paused animation: an
  // inactive or reduced-motion row runs no frame callback at all, because a
  // marquee that is merely stopped still costs a frame callback per row.
  if (!active || reduceMotion) {
    return (
      <Text numberOfLines={1} style={style}>
        {text}
      </Text>
    );
  }
  return <MarqueeTrack style={style} text={text} />;
}

/**
 * Measures, and only then decides. Until both widths are known nothing scrolls:
 * the published guard `contentWidth === 0` holds the offset at 0, and here the
 * motion is not even mounted yet.
 */
function MarqueeTrack({ style, text }: { style?: StyleProp<TextStyle>; text: string }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);

  const measureTrack = useCallback((event: LayoutChangeEvent): void => {
    setTrackWidth(event.nativeEvent.layout.width);
  }, []);
  const measureContent = useCallback((event: LayoutChangeEvent): void => {
    setContentWidth(event.nativeEvent.layout.width);
  }, []);

  // Half a pixel of tolerance: subpixel text metrics make an exactly-fitting
  // name report a hair wider than its track, and a name that fits must not
  // scroll. Anything genuinely too long exceeds this by whole pixels.
  const overflows = trackWidth > 0 && contentWidth > trackWidth + 0.5;

  return (
    <View onLayout={measureTrack} style={styles.track}>
      {overflows ? (
        <MarqueeMotion
          contentWidth={contentWidth}
          onMeasureContent={measureContent}
          style={style}
          text={text}
        />
      ) : (
        // The measuring pass, and also the resting state of a name that fits.
        // No `numberOfLines`: the copy has to report its NATURAL width, and a
        // clamped copy would report the track's width instead — which reads as
        // "it fits" and would silently disable the marquee for every long name.
        // Not wrapping is what `flexShrink: 0` in a row buys: the copy sizes to
        // max-content and overflows the clipped track instead of reflowing.
        <View style={styles.row}>
          <View onLayout={measureContent} style={styles.copy}>
            <Text style={style}>{text}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function MarqueeMotion({
  contentWidth,
  onMeasureContent,
  style,
  text,
}: {
  contentWidth: number;
  onMeasureContent: (event: LayoutChangeEvent) => void;
  style?: StyleProp<TextStyle>;
  text: string;
}) {
  const offset = useSharedValue(0);

  useFrameCallback((frameInfo) => {
    offset.value = advanceMarqueeOffset({
      contentWidth,
      deltaTime: frameInfo.timeSincePreviousFrame ?? 0,
      offset: offset.value,
      paused: false,
      reverse: false,
      spacing: SPACING,
      speed: SPEED,
      speedMultiplier: 1,
    });
  }, true);

  const scrollStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -offset.value }],
  }));

  return (
    <Animated.View style={[styles.row, scrollStyle]}>
      {Array.from({ length: COPIES }, (_, index) => (
        <View
          key={index}
          // Published behaviour: `contentWidth` comes from copy 0 only.
          onLayout={index === 0 ? onMeasureContent : undefined}
          style={[styles.copy, index > 0 ? { marginLeft: SPACING } : null]}
        >
          <Text style={style}>{text}</Text>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The row must not grow when the marquee mounts: the whole point is that a
  // long name is readable without the layout moving.
  track: { flexDirection: 'row', overflow: 'hidden', width: '100%' },
  row: { flexDirection: 'row' },
  copy: { flexShrink: 0 },
});
