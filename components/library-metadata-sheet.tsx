// SPDX-License-Identifier: AGPL-3.0-only
// The library metadata form (play-library Phase 01 step 01.7, inventory §7).
// One sheet serves every entry point: saving a new resource, saving an existing
// one as new, and editing an existing one's details from the list — because
// they edit exactly the same three fields, and a second form would be a second
// place for the length limits and the trimming rule to drift.
//
// The form never writes. CONTINUE hands a draft back to the caller, which opens
// the confirmation dialog; only a confirmed action reaches storage (§7.1).
// DELETE likewise only asks: it opens the caller's destructive dialog.
//
// Keyboard and assistive technology (§12.4). The bottom sheet is not a `Modal`,
// so unlike `LibraryConfirmDialog` it inherits nothing from react-native-web:
// focus on open, focus restoration on close, Escape, and keeping Tab inside the
// sheet are all implemented here, on web only, where they mean something.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LIBRARY_CATEGORY_HEX } from '@/components/library-palette';
import { ReacticxBottomSheet } from '@/components/reacticx-bottom-sheet';
import {
  LIBRARY_CATEGORY_COLORS,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_RESOURCE_NAME_LENGTH,
  type LibraryCategoryColor,
  type LibraryCategorySnapshot,
} from '@/packages/music-core/src/library-record';

export interface LibraryMetadataDraft {
  name: string;
  category: LibraryCategorySnapshot;
}

interface LibraryMetadataSheetProps {
  /** Starting values. `Idea` and a preselected color for a new resource (§7.1). */
  initial: LibraryMetadataDraft;
  onClose: () => void;
  onContinue: (draft: LibraryMetadataDraft) => void;
  /** Omitted when there is nothing stored yet to delete (§7.4). */
  onRequestDelete?: () => void;
  /** The eyebrow: what this sheet is about to do. */
  title: string;
  /**
   * False while one of the flow's dialogs is open above the sheet. The dialog
   * is a `Modal` with its own Escape handling and its own focus trap; leaving
   * the sheet's listeners armed underneath made a single Escape close both
   * layers and reset the form.
   */
  topmost: boolean;
  visible: boolean;
}

/** Long enough to cover the bottom sheet's 180 ms exit before unmounting. */
const EXIT_GRACE = 240;

/** Everything focusable inside the sheet, in the order the browser tabs them. */
const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

const SWATCH_LABEL: Record<LibraryCategoryColor, string> = {
  ember: 'Ember, warm red',
  lime: 'Lime, yellow green',
  fern: 'Fern, green',
  sky: 'Sky, blue',
  iris: 'Iris, violet',
  graphite: 'Graphite, grey',
};

export function LibraryMetadataSheet({
  initial,
  onClose,
  onContinue,
  onRequestDelete,
  title,
  topmost,
  visible,
}: LibraryMetadataSheetProps) {
  const insets = useSafeAreaInsets();
  // The bottom sheet keeps its children mounted whether or not it is on screen,
  // so a closed form would otherwise leave eleven controls in the tab order and
  // in the accessibility tree, sitting invisibly under the library list.
  const [mounted, setMounted] = useState(visible);
  const [name, setName] = useState(initial.name);
  const [categoryName, setCategoryName] = useState(initial.category.name);
  const [colorToken, setColorToken] = useState<LibraryCategoryColor>(initial.category.colorToken);
  // Errors appear only after CONTINUE has been refused once. Marking a field
  // red before the user has finished typing it reads as an accusation.
  const [showErrors, setShowErrors] = useState(false);
  const containerRef = useRef<View | null>(null);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = setTimeout(() => setMounted(false), EXIT_GRACE);
    return () => clearTimeout(timer);
  }, [visible]);

  // Each opening starts from the values the caller passed, not from whatever
  // the previous opening left behind.
  useEffect(() => {
    if (!visible) return;
    setName(initial.name);
    setCategoryName(initial.category.name);
    setColorToken(initial.category.colorToken);
    setShowErrors(false);
  }, [initial, visible]);

  const trimmedName = name.trim();
  const trimmedCategory = categoryName.trim();
  const nameError = trimmedName.length === 0;
  const categoryError = trimmedCategory.length === 0;

  const handleContinue = useCallback((): void => {
    if (nameError || categoryError) {
      setShowErrors(true);
      return;
    }
    // Trimmed here as well as in the codec: what the confirmation dialog quotes
    // back must be the string that gets stored, not the one with the stray
    // space the user cannot see.
    onContinue({
      name: trimmedName,
      category: { name: trimmedCategory, colorToken },
    });
  }, [categoryError, colorToken, nameError, onContinue, trimmedCategory, trimmedName]);

  // Focus into the sheet on open and back out on close. The sheet container
  // takes focus rather than the name field: on a phone, focusing a text input
  // opens the keyboard over the very controls the user has not read yet.
  // Deliberately keyed on `visible` alone and not on `topmost`: a dialog
  // opening over the sheet must not run this cleanup, or it would pull focus
  // back to the library list the moment the dialog appeared.
  useEffect(() => {
    if (!visible || typeof document === 'undefined') return;
    const opener = document.activeElement;
    // On web the View ref is the DOM node; RN's type has no focus method.
    const root = containerRef.current as unknown as HTMLElement | null;
    root?.focus();
    return () => {
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
    };
  }, [visible]);

  // Escape closes, and Tab cycles inside the sheet instead of walking into the
  // library list behind it.
  useEffect(() => {
    if (!visible || !topmost || typeof document === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = containerRef.current as unknown as HTMLElement | null;
      if (root === null) return;
      const focusable = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === root)) {
        event.preventDefault();
        last.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, topmost, visible]);

  const sheetHeight = useMemo(
    () => 372 + (onRequestDelete === undefined ? 0 : 48) + Math.max(insets.bottom, 10),
    [insets.bottom, onRequestDelete],
  );

  if (!mounted) return null;

  return (
    <ReacticxBottomSheet
      height={sheetHeight}
      label="resource details"
      onClose={onClose}
      visible={visible}
    >
      {/* `tabIndex={-1}`: focusable by script, so opening the sheet moves focus
          into it, but not a nameless stop in the Tab cycle. */}
      <View
        ref={containerRef}
        style={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) }]}
        tabIndex={-1}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>{title.toUpperCase()}</Text>
            <Text style={styles.heading}>Details</Text>
          </View>
          <Pressable
            accessibilityLabel="Close resource details"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={styles.close}
          >
            <Text style={styles.closeGlyph}>×</Text>
          </Pressable>
        </View>

        <View style={styles.field}>
          <Text nativeID="library-name-label" style={styles.label}>
            NAME
          </Text>
          <TextInput
            accessibilityLabel="Name"
            accessibilityLabelledBy="library-name-label"
            autoCapitalize="sentences"
            autoCorrect={false}
            maxLength={MAX_RESOURCE_NAME_LENGTH}
            onChangeText={setName}
            onSubmitEditing={handleContinue}
            placeholder="Idea"
            placeholderTextColor="#4A5364"
            returnKeyType="next"
            selectTextOnFocus
            style={[styles.input, showErrors && nameError && styles.inputError]}
            value={name}
          />
          {showErrors && nameError ? (
            <Text style={styles.error}>Give it a name so you can find it later.</Text>
          ) : null}
        </View>

        <View style={styles.field}>
          <Text nativeID="library-category-label" style={styles.label}>
            CATEGORY
          </Text>
          <View style={styles.categoryRow}>
            <TextInput
              accessibilityLabel="Category name"
              accessibilityLabelledBy="library-category-label"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={MAX_CATEGORY_NAME_LENGTH}
              onChangeText={setCategoryName}
              onSubmitEditing={handleContinue}
              placeholder="SKETCHES"
              placeholderTextColor="#4A5364"
              returnKeyType="done"
              style={[
                styles.input,
                styles.categoryInput,
                showErrors && categoryError && styles.inputError,
              ]}
              value={categoryName}
            />
            {/* The colors carry no names on screen — which is why V-A insisted
                the six be told apart by hue alone. Each swatch says its own
                name to assistive technology. */}
            <View accessibilityRole="radiogroup" style={styles.swatches}>
              {LIBRARY_CATEGORY_COLORS.map((token) => (
                <Pressable
                  accessibilityLabel={SWATCH_LABEL[token]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: token === colorToken }}
                  key={token}
                  onPress={() => setColorToken(token)}
                  style={styles.swatch}
                >
                  <View
                    style={[
                      styles.swatchDot,
                      { backgroundColor: LIBRARY_CATEGORY_HEX[token] },
                      token === colorToken && styles.swatchDotSelected,
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          </View>
          {showErrors && categoryError ? (
            <Text style={styles.error}>Name the category too.</Text>
          ) : null}
        </View>

        <Pressable
          accessibilityLabel="Continue"
          accessibilityRole="button"
          onPress={handleContinue}
          style={({ pressed }) => [styles.continue, pressed && styles.continuePressed]}
        >
          <Text style={styles.continueLabel}>CONTINUE</Text>
        </Pressable>

        {onRequestDelete === undefined ? null : (
          <Pressable
            accessibilityLabel="Delete this resource"
            accessibilityRole="button"
            onPress={onRequestDelete}
            style={styles.delete}
          >
            <Text style={styles.deleteLabel}>⌫ DELETE</Text>
          </Pressable>
        )}
      </View>
    </ReacticxBottomSheet>
  );
}

// The six swatches sit beside the category field rather than on their own row:
// at 320 px six 44 px targets are 264 px, which fits, and keeping color next to
// the category name says plainly that the two describe one thing.
const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 18 },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  headerText: { flexShrink: 1 },
  eyebrow: { color: '#8AA0FF', fontSize: 7, fontWeight: '900', letterSpacing: 1.1 },
  heading: { color: '#F7F8FF', fontSize: 15, fontWeight: '800', marginTop: 3 },
  close: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    marginTop: -6,
    width: 36,
  },
  closeGlyph: { color: '#D9DEEA', fontSize: 19 },
  field: { paddingTop: 12 },
  label: { color: '#71808D', fontSize: 6.5, fontWeight: '900', letterSpacing: 0.9 },
  input: {
    backgroundColor: '#161C27',
    borderColor: '#2A3243',
    borderRadius: 10,
    borderWidth: 1,
    color: '#F7F8FF',
    fontSize: 14,
    height: 44,
    marginTop: 6,
    paddingHorizontal: 12,
  },
  inputError: { borderColor: '#E87BAC' },
  error: { color: '#E87BAC', fontSize: 11, marginTop: 6 },
  categoryRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  categoryInput: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  swatches: { flexDirection: 'row', marginTop: 6 },
  swatch: { alignItems: 'center', height: 44, justifyContent: 'center', width: 30 },
  swatchDot: {
    borderColor: 'transparent',
    borderRadius: 11,
    borderWidth: 2,
    height: 22,
    width: 22,
  },
  swatchDotSelected: { borderColor: '#F7F8FF' },
  continue: {
    alignItems: 'center',
    backgroundColor: '#8AA0FF',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    marginTop: 18,
  },
  continuePressed: { opacity: 0.75 },
  continueLabel: { color: '#08090C', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  delete: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    marginTop: 4,
  },
  deleteLabel: { color: '#E87BAC', fontSize: 9, fontWeight: '900', letterSpacing: 0.9 },
});
