// SPDX-License-Identifier: AGPL-3.0-only
// Adapted from the ReactICX Parallax Header (AnimatedScrollView), retrieved
// 2026-07-31 from https://www.reacticx.com/docs/components/parallax-header.
//
// Adaptation, not a line-by-line port (play-library Phase 01, ADR 0036 §9).
// The reference page publishes only the top-level AnimatedScrollView
// composition and its prop tables; useAnimateScrollView, AnimatedHeader,
// AnimatedNavBar, and constants are NOT published, so the collapse mathematics
// below is re-derived rather than ported, and no parity claim is made for it.
//
// Deliberate deviations, all recorded in docs/play-library/phases/phase-01.md:
//   - Reanimated instead of the published legacy Animated API, matching
//     components/parallax-carousel.tsx and every other animated component here.
//   - No expo-linear-gradient: the reference scrims a header photograph, while
//     our header is a live Skia instrument surface. Zero new dependencies.
//   - headerImage/imageStyle are unused; the header is a component slot.
//
// Preserved observable behavior: the header translates at a reduced rate
// relative to scroll, scales on overscroll unless disabled, the overlay bar
// appears as the header scrolls past, and scrollEventThrottle is 16. Where the
// bar arrives within that travel is ours, not the reference's — see
// BAR_ARRIVAL_FRACTION.
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { containsVerticalChaining } from '@/components/gesture-arbitration';

interface ParallaxHeaderScrollProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  disableScale?: boolean;
  header: React.ReactNode;
  headerHeight: number;
  // Height of the collapsed overlay bar. The header's collapse travel is what
  // is left of it once this much is subtracted, and the bar arrives at a
  // fraction of that travel.
  overlay?: React.ReactNode;
  overlayHeight?: number;
  // Effective header movement rate relative to scroll. 1 scrolls with the
  // content (no parallax); lower values hold the header back.
  parallaxRate?: number;
  scrollEnabled?: boolean;
}

const DEFAULT_OVERLAY_HEIGHT = 44;
const DEFAULT_PARALLAX_RATE = 0.55;

// Where the overlay bar finishes arriving, as a fraction of this header's own
// collapse travel, and how much of that travel it fades over (OD-6, resolved
// 2026-08-04). Two headers of different heights keep their own thresholds —
// they genuinely are different heights — but the bar arrives at the same point
// in each one's travel, so swiping between sides does not read as a bug.
//
// It finishes before the end rather than at it, which is finding F-2 of
// `phase-02-inventory.md`: the slack past the threshold was measured at 0 px in
// three of four cases, so a bar that reached full opacity at the threshold
// reached it only on the final scrollable pixel, and a rounding difference or a
// rubber-band on a real device left the user just short of it.
//
// Step 02.6 carried in the question of whether 0.82 is the right number, to be
// judged on the running app rather than argued. Measured with an empty library
// — the worst case, where the pane's whole scroll travel IS the collapse
// threshold: the bar reaches full opacity at 411 px of 501 px of travel at
// 390 × 844, and at 300 px of 365 px at 320 × 568. That is 90 px and 65 px of
// slack past the arrival, against the 0 px that finding F-2 measured for a
// fraction of 1. Left at 0.82. Raising it spends exactly the slack the constant
// exists to buy; lowering it brings the bar to full opacity while the header is
// still tall, so the side's name is printed twice, once over the instrument.
const BAR_ARRIVAL_FRACTION = 0.82;
const BAR_FADE_FRACTION = 0.25;

export function ParallaxHeaderScroll({
  children,
  contentContainerStyle,
  disableScale = false,
  header,
  headerHeight,
  overlay,
  overlayHeight = DEFAULT_OVERLAY_HEIGHT,
  parallaxRate = DEFAULT_PARALLAX_RATE,
  scrollEnabled = true,
}: ParallaxHeaderScrollProps) {
  const scroll = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(false);
  const [paneHeight, setPaneHeight] = useState(0);

  // The overlay is a plain View so its pointerEvents can be toggled on the JS
  // thread; an opacity-0 animated view would still swallow taps meant for the
  // instrument underneath.
  const applyCollapsed = useCallback((next: boolean): void => {
    if (collapsedRef.current === next) return;
    collapsedRef.current = next;
    setCollapsed(next);
  }, []);

  const collapseThreshold = Math.max(0, headerHeight - overlayHeight);
  // The bar is opaque and interactive from the same offset: an invisible bar
  // that swallows taps and a visible bar that ignores them are both lies.
  const barArrival = collapseThreshold * BAR_ARRIVAL_FRACTION;
  const barFadeStart = Math.max(0, barArrival - collapseThreshold * BAR_FADE_FRACTION);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scroll.value = event.contentOffset.y;
      scheduleOnRN(applyCollapsed, event.contentOffset.y >= barArrival);
    },
  });

  const headerStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const offset = scroll.value;
    // Hold the header back so it rises at `parallaxRate` of the scroll rate,
    // clamped so it stops trailing once fully scrolled past.
    const translateY = interpolate(
      offset,
      [0, headerHeight],
      [0, headerHeight * (1 - parallaxRate)],
      Extrapolation.CLAMP,
    );
    // Overscroll (offset < 0) grows the header, unless disabled.
    const scale =
      disableScale || offset >= 0
        ? 1
        : interpolate(offset, [-headerHeight, 0], [1.6, 1], Extrapolation.CLAMP);
    return { transform: [{ translateY }, { scale }] };
  });

  const overlayStyle = useAnimatedStyle(() => {
    // OD-5: motion off, function intact. The bar switches on at the same offset
    // it would have finished fading in at, so nothing becomes unreachable.
    if (reduceMotion) return { opacity: scroll.value >= barArrival ? 1 : 0 };
    return {
      opacity: interpolate(scroll.value, [barFadeStart, barArrival], [0, 1], Extrapolation.CLAMP),
    };
  });

  return (
    <View style={styles.wrapper}>
      <Animated.ScrollView
        contentContainerStyle={contentContainerStyle}
        onLayout={(event) => setPaneHeight(event.nativeEvent.layout.height)}
        onScroll={onScroll}
        scrollEnabled={scrollEnabled}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        // The end of the library list is the end of the vertical gesture:
        // without this the browser hands the rest of the drag outward, and on a
        // phone that is where pull-to-refresh and the address bar live.
        // Vertical only — this pane must keep letting horizontal gestures
        // through, because the pager behind it is what turns the page (step
        // 02.5).
        style={[styles.scroll, containsVerticalChaining]}
      >
        <Animated.View style={[{ height: headerHeight }, headerStyle]}>{header}</Animated.View>
        {/* The header is transformed, so on web it paints in the positioned
            layer and would sit above plain in-flow content no matter the
            document order. The content rides over the trailing header, so it
            has to win: give it its own stacking context above the header.

            The minimum height is what makes the overlay reachable at all: it
            only appears as the header is scrolled past, and content shorter
            than the pane cannot scroll that far. Without it a nearly empty page
            strands the collapsed bar — and anything living in it — permanently
            out of reach. `pane - overlayHeight` is the exact content height at
            which the last scrollable pixel is the collapse threshold, so the
            bar, arriving at BAR_ARRIVAL_FRACTION of that travel, is reached
            with the rest of the travel to spare. */}
        <View
          style={[
            styles.content,
            paneHeight > overlayHeight ? { minHeight: paneHeight - overlayHeight } : null,
          ]}
        >
          {children}
        </View>
      </Animated.ScrollView>
      {overlay ? (
        <View
          pointerEvents={collapsed ? 'box-none' : 'none'}
          style={[styles.overlay, { height: overlayHeight }]}
        >
          <Animated.View style={[styles.overlayInner, overlayStyle]}>{overlay}</Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  scroll: { flex: 1 },
  content: { position: 'relative', zIndex: 1 },
  overlay: { left: 0, position: 'absolute', right: 0, top: 0 },
  overlayInner: { flex: 1 },
});
