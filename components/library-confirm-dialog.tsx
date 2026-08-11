// SPDX-License-Identifier: AGPL-3.0-only
// Confirmation dialog for every library decision that changes stored data
// (play-library Phase 01 step 01.7, inventory §7). Adapted from the published
// ReactICX Dialog.
//
// What is kept from the published component: the `Modal` + `transparent` +
// `animationType="none"` shell driven entirely by Reanimated, the blurred
// backdrop over a solid tint, and the entrance transform — perspective,
// rotateX, translateY, scale — with a wider, faster curve on exit than on
// entry.
//
// What is deliberately not kept, and why (AGENTS.md §14.5):
//   - The compound `Dialog` / `Dialog.Trigger` / `Dialog.Content` /
//     `Dialog.Close` API with its own `useState`. Our dialogs are steps in a
//     save/overwrite/delete state machine that lives in the page, so open state
//     is a prop. A dialog that could close itself would let the machine and the
//     UI disagree about whether a write was confirmed.
//   - `TouchableWithoutFeedback` wrapping both the backdrop and the content.
//     On web that renders interactive elements inside one another, which is
//     the same defect verification V-B rules out for the list row. The backdrop
//     here is a sibling `Pressable` underneath the card, not its ancestor.
//   - Animating the blur `intensity` through `animatedProps`. On web `expo-blur`
//     is a `backdrop-filter`, and driving that prop per frame is neither
//     reliable nor cheap there; the blur is a fixed intensity whose opacity is
//     animated instead. The visible result is the same fade, on the only
//     platform we ship.
//   - `skewX`, and `LinearTransition` on the backdrop. Both read as glitch
//     rather than motion at this size.
//
// Added because the published component has none and inventory §12.4 requires
// it: reduced-motion support, and Escape plus focus handling, which come from
// `Modal` itself on react-native-web — it renders `role="dialog"`,
// `aria-modal`, traps Tab inside the dialog, and returns focus to whatever
// opened it.
import { BlurView } from 'expo-blur';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type LibraryDialogTone = 'default' | 'primary' | 'destructive';

export interface LibraryDialogAction {
  id: string;
  label: string;
  onPress: () => void;
  tone: LibraryDialogTone;
}

interface LibraryConfirmDialogProps {
  actions: readonly LibraryDialogAction[];
  /**
   * Backdrop and Escape dismissal. A dialog reporting a storage failure sets
   * this false so the message cannot be lost by a stray tap.
   */
  dismissible?: boolean;
  message: string;
  /** Escape, backdrop, and the Android back button all arrive here. */
  onDismiss: () => void;
  title: string;
  visible: boolean;
}

const ENTER_DURATION = 260;
const EXIT_DURATION = 190;

export function LibraryConfirmDialog({
  actions,
  dismissible = true,
  message,
  onDismiss,
  title,
  visible,
}: LibraryConfirmDialogProps) {
  // The Modal has to outlive `visible` or the exit animation never plays: it
  // would unmount on the first frame of the fade out.
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let frame: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const duration = reduceMotion ? 0 : visible ? ENTER_DURATION : EXIT_DURATION;

    if (visible) {
      setMounted(true);
      progress.value = reduceMotion ? 1 : 0;
      frame = requestAnimationFrame(() => {
        progress.value = withTiming(1, { duration, easing: Easing.out(Easing.cubic) });
      });
    } else {
      progress.value = withTiming(0, { duration, easing: Easing.in(Easing.cubic) });
      timer = setTimeout(() => setMounted(false), duration);
    }

    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [progress, reduceMotion, visible]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6, 1], [0, 0.8, 1], Extrapolation.CLAMP),
    transform: [
      { perspective: 1000 },
      { rotateX: `${interpolate(progress.value, [0, 1], [-22, 0], Extrapolation.CLAMP)}deg` },
      { translateY: interpolate(progress.value, [0, 1], [18, 0], Extrapolation.CLAMP) },
      { scale: interpolate(progress.value, [0, 1], [0.9, 1], Extrapolation.CLAMP) },
    ],
  }));

  if (!mounted) return null;

  const handleDismiss = (): void => {
    if (dismissible) onDismiss();
  };

  return (
    <Modal
      animationType="none"
      onRequestClose={handleDismiss}
      statusBarTranslucent
      transparent
      visible
    >
      <View style={styles.root}>
        {/* The card comes first in the DOM and is lifted with zIndex, rather
            than being painted after the backdrop. react-native-web's focus trap
            focuses the first focusable descendant of the modal, so with the
            backdrop first a screen reader opened this dialog by announcing
            "Dismiss, button" instead of the question being asked. */}
        <Animated.View style={[styles.card, cardStyle]}>
          {/* Focusable by script but not by Tab: the trap lands here, so the
              question is read first, without adding a nameless tab stop. */}
          <View style={styles.prompt} tabIndex={-1}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Text style={styles.message}>{message}</Text>
          </View>
          <View style={styles.actions}>
            {actions.map((action) => (
              <Pressable
                accessibilityLabel={action.label}
                accessibilityRole="button"
                key={action.id}
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.action,
                  action.tone === 'primary' && styles.actionPrimary,
                  action.tone === 'destructive' && styles.actionDestructive,
                  pressed && styles.actionPressed,
                ]}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    action.tone === 'primary' && styles.actionLabelPrimary,
                    action.tone === 'destructive' && styles.actionLabelDestructive,
                  ]}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <BlurView intensity={22} pointerEvents="none" style={StyleSheet.absoluteFill} tint="dark" />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdropTint]} />
          {/* Sibling of the card, never its ancestor — see the V-B note above.
              `focusable={false}` keeps it out of the tab order: Escape and the
              CANCEL button are the keyboard ways out, and a tab stop called
              "Dismiss" between them would be a third, unexplained one. */}
          <Pressable
            accessibilityLabel={`Dismiss: ${title}`}
            accessibilityRole="button"
            disabled={!dismissible}
            focusable={false}
            onPress={handleDismiss}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

// Actions stack rather than sit in a row: the overwrite dialog carries three of
// them, and at 320 px a row leaves each about 95 px — too narrow for SAVE AS
// NEW without truncating the very word that distinguishes it from OVERWRITE.
const styles = StyleSheet.create({
  root: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 20 },
  backdropTint: { backgroundColor: 'rgba(5, 6, 9, 0.72)' },
  card: {
    backgroundColor: '#101721',
    borderColor: 'rgba(138, 160, 255, 0.28)',
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 380,
    paddingBottom: 14,
    paddingHorizontal: 18,
    paddingTop: 20,
    width: '100%',
    zIndex: 1,
  },
  prompt: { paddingBottom: 18 },
  title: { color: '#F7F8FF', fontSize: 16, fontWeight: '700' },
  message: { color: '#8A93A6', fontSize: 13, lineHeight: 19, marginTop: 8 },
  actions: { gap: 8 },
  action: {
    alignItems: 'center',
    backgroundColor: '#1B2231',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
  },
  actionPrimary: { backgroundColor: '#8AA0FF' },
  actionDestructive: { backgroundColor: 'rgba(232, 123, 172, 0.14)' },
  actionPressed: { opacity: 0.72 },
  actionLabel: { color: '#D9DEEA', fontSize: 12, fontWeight: '800', letterSpacing: 0.9 },
  actionLabelPrimary: { color: '#08090C' },
  actionLabelDestructive: { color: '#E87BAC' },
});
