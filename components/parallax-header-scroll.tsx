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
// appears past the header height, and scrollEventThrottle is 16.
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

interface ParallaxHeaderScrollProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  disableScale?: boolean;
  header: React.ReactNode;
  headerHeight: number;
  // Height of the collapsed overlay bar; the overlay appears once the header
  // has scrolled past all but this much of itself.
  overlay?: React.ReactNode;
  overlayHeight?: number;
  // Effective header movement rate relative to scroll. 1 scrolls with the
  // content (no parallax); lower values hold the header back.
  parallaxRate?: number;
  scrollEnabled?: boolean;
}

const DEFAULT_OVERLAY_HEIGHT = 44;
const DEFAULT_PARALLAX_RATE = 0.55;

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

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scroll.value = event.contentOffset.y;
      scheduleOnRN(applyCollapsed, event.contentOffset.y >= collapseThreshold);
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
    if (reduceMotion) return { opacity: scroll.value >= collapseThreshold ? 1 : 0 };
    return {
      opacity: interpolate(
        scroll.value,
        [Math.max(0, collapseThreshold - 24), collapseThreshold],
        [0, 1],
        Extrapolation.CLAMP,
      ),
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
        style={styles.scroll}
      >
        <Animated.View style={[{ height: headerHeight }, headerStyle]}>{header}</Animated.View>
        {/* The header is transformed, so on web it paints in the positioned
            layer and would sit above plain in-flow content no matter the
            document order. The content rides over the trailing header, so it
            has to win: give it its own stacking context above the header.

            The minimum height is what makes the overlay reachable at all: it
            only appears once the header has been scrolled past, and content
            shorter than the pane cannot scroll that far. Without it a nearly
            empty page strands the collapsed bar — and anything living in it —
            permanently out of reach. `pane - overlayHeight` is the exact
            content height at which the last scrollable pixel is the collapse
            threshold. */}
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
