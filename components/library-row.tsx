// SPDX-License-Identifier: AGPL-3.0-only
// One saved resource in the library list (play-library Phase 01 step 01.6,
// inventory §12). Layout is Option B: pressing the row loads it, an explicit
// quick-play button, a ⋯ button for metadata, and a load glyph that is a
// visual affordance rather than a third button.
//
// V-B — no nested interactive elements. The ReactICX reference wraps the whole
// row in a TouchableOpacity *containing* its icon buttons. On web that renders
// as a button inside a button: invalid in the accessibility tree, and badly
// handled by screen readers and keyboard navigation. Web is our only target, so
// the row's press target is an absolutely positioned SIBLING beneath the
// controls instead of their ancestor. The visual content sits above that layer
// with pointerEvents="none" so taps reach it, and the two controls are ordinary
// siblings painted above it. Nothing here is nested inside anything else.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LIBRARY_CATEGORY_HEX, LIBRARY_DOT_SIZE } from '@/components/library-palette';
import { LibraryNameMarquee } from '@/components/library-name-marquee';
import type { LibraryRecord } from '@/packages/music-core/src/library-record';

export const LIBRARY_ROW_HEIGHT = 60;

interface LibraryRowProps {
  /**
   * §11: the one row whose name may scroll if it overflows. Exactly one row in
   * the app receives `true` — the caller resolves it with `resolveActiveRowId`
   * rather than each row deciding for itself.
   */
  isActive: boolean;
  isDirty: boolean;
  isLoaded: boolean;
  isPlaying: boolean;
  onLoad: (record: LibraryRecord) => void;
  onOpenMetadata: (record: LibraryRecord) => void;
  onQuickPlay: (record: LibraryRecord) => void;
  record: LibraryRecord;
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** The same trio the rest of the app uses to take a subtree out of the a11y tree. */
const HIDDEN_FROM_AT = {
  accessibilityElementsHidden: true,
  'aria-hidden': true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function formatModified(updatedAt: number): string {
  return DATE_FORMAT.format(new Date(updatedAt));
}

/**
 * Everything the row shows visually, plus what it only shows by color or
 * position: the category name behind the dot, and both states (§12.3).
 *
 * The primary action is stated in the label, not in `accessibilityHint`:
 * react-native-web drops the hint entirely — the rendered button carries
 * `aria-label` and no `aria-describedby` — so a hint would be a promise no
 * screen reader could keep.
 */
function describeRow(
  record: LibraryRecord,
  isLoaded: boolean,
  isPlaying: boolean,
  isDirty: boolean,
): string {
  const kind = record.type === 'harmony' ? 'Harmony' : 'Rhythm';
  const parts = [
    record.name,
    kind,
    `Category ${record.category.name}`,
    `Modified ${formatModified(record.updatedAt)}`,
  ];
  if (isLoaded) parts.push('Loaded');
  if (isDirty) parts.push('Unsaved changes');
  if (isPlaying) parts.push('Playing');
  parts.push(`Loads this ${kind.toLowerCase()} into the editor`);
  return `${parts.join('. ')}.`;
}

export function LibraryRow({
  isActive,
  isDirty,
  isLoaded,
  isPlaying,
  onLoad,
  onOpenMetadata,
  onQuickPlay,
  record,
}: LibraryRowProps) {
  const color = LIBRARY_CATEGORY_HEX[record.category.colorToken];

  return (
    <View style={[styles.row, isLoaded && styles.rowLoaded]}>
      {/* Sibling press layer, not an ancestor — see the V-B note above. */}
      <Pressable
        accessibilityLabel={describeRow(record, isLoaded, isPlaying, isDirty)}
        accessibilityRole="button"
        onPress={() => onLoad(record)}
        style={({ pressed }) => [styles.pressLayer, pressed && styles.pressLayerActive]}
      />
      {/* The visual content is hidden from assistive technology: every word of
          it, plus the category name the dot only implies, is already in the
          press layer's label. Left visible it would be announced a second time
          as loose text, and the ⤓ glyph as a meaningless character. */}
      <View {...HIDDEN_FROM_AT} pointerEvents="none" style={styles.visualContent}>
        <View style={styles.dotColumn}>
          <View style={[styles.dot, { backgroundColor: color }]} />
        </View>
        <View style={styles.textColumn}>
          {/* Truncated with … on every row but the active one (§11). The full
              name is never only here: it is in the press layer's label above
              and in the metadata sheet. */}
          <LibraryNameMarquee
            active={isActive}
            style={[styles.name, isLoaded && styles.nameLoaded]}
            text={record.name}
          />
          <Text numberOfLines={1} style={styles.meta}>
            {/* Stated in words, not by colour alone, and first — it is the one
                thing on this line that is about the editor rather than the
                stored record (§01.9). */}
            {isDirty ? <Text style={styles.metaDirty}>UNSAVED CHANGES · </Text> : null}
            {record.category.name.toUpperCase()} · {record.bpm} BPM ·{' '}
            {formatModified(record.updatedAt)}
          </Text>
        </View>
        {/* The load affordance is decoration; the press layer is the action. */}
        <Text style={[styles.glyph, isLoaded && styles.glyphLoaded]}>⤓</Text>
      </View>
      <Pressable
        accessibilityLabel={isPlaying ? `Stop ${record.name}` : `Play ${record.name}`}
        accessibilityRole="button"
        accessibilityState={{ selected: isPlaying }}
        onPress={() => onQuickPlay(record)}
        style={[styles.control, isPlaying && styles.controlPlaying]}
      >
        <Text style={[styles.controlGlyph, isPlaying && styles.controlGlyphPlaying]}>
          {isPlaying ? '■' : '▶'}
        </Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`Edit ${record.name}`}
        accessibilityRole="button"
        onPress={() => onOpenMetadata(record)}
        style={styles.control}
      >
        <Text style={styles.controlGlyph}>⋯</Text>
      </Pressable>
    </View>
  );
}

// Width budget at 320 px (§12.1): 12 pad + 10 dot + 8 gap + [name] + 18 glyph
// + 44 + 44 + 6 pad = 142 fixed, leaving ≈178 px for the name column. The two
// controls are real 44×44 targets rather than small icons with hitSlop, whose
// expanded areas would overlap and fire each other's action.
const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderLeftColor: 'transparent',
    borderLeftWidth: 2,
    flexDirection: 'row',
    height: LIBRARY_ROW_HEIGHT,
    paddingLeft: 10,
    paddingRight: 6,
  },
  // Loaded and playing must be distinguishable even though they usually
  // coincide (§11): loaded is the row itself, playing is the control.
  rowLoaded: { backgroundColor: '#0d1018', borderLeftColor: '#AAB5CE' },
  pressLayer: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  pressLayerActive: { backgroundColor: 'rgba(170, 181, 206, 0.10)' },
  visualContent: {
    alignItems: 'center',
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  dotColumn: { paddingRight: 8 },
  dot: { borderRadius: LIBRARY_DOT_SIZE / 2, height: LIBRARY_DOT_SIZE, width: LIBRARY_DOT_SIZE },
  textColumn: { flexShrink: 1, flexGrow: 1, minWidth: 0 },
  name: { color: '#c9cfdd', fontSize: 14 },
  nameLoaded: { color: '#f7f8ff', fontWeight: '600' },
  meta: { color: '#697184', fontSize: 10, letterSpacing: 0.6, marginTop: 3 },
  metaDirty: { color: '#f3b15a', fontWeight: '800' },
  glyph: { color: '#3c4358', fontSize: 12, paddingRight: 6, width: 18 },
  glyphLoaded: { color: '#AAB5CE' },
  control: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  // Sounding is the control's own state, in the rhythm accent; loaded is the
  // row's, in the neutral one (§11 — the two normally coincide and must still
  // be told apart). Neither is carried by colour alone: the glyph changes to ■
  // and the accessible name to "Stop <name>".
  controlPlaying: { backgroundColor: 'rgba(86, 207, 196, 0.14)', borderRadius: 22 },
  controlGlyph: { color: '#AAB5CE', fontSize: 14 },
  controlGlyphPlaying: { color: '#56cfc4' },
});
