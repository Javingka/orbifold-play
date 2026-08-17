// SPDX-License-Identifier: AGPL-3.0-only
// The saved-resource list for one side (play-library Phase 01 step 01.6).
//
// Every state is explicit, and none of them is allowed to make a claim the
// implementation cannot keep:
//   - unsupported is its own state, never an empty list. "You have nothing
//     saved" would be false on a build that never stored anything.
//   - the empty state carries the durability statement (§4.5): clearing
//     browser data deletes the library. No cloud, no export, no backup.
//   - records the codec had to drop are counted and shown, not hidden.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { LibraryRow } from '@/components/library-row';
import type { LibraryRecord, LibraryResourceType } from '@/packages/music-core/src/library-record';
import type { LibraryFailure, LibraryStatus } from '@/components/use-library';

interface LibrarySectionProps {
  /**
   * The one row in the whole app whose name may scroll (§11). Resolved once by
   * the caller with `resolveActiveRowId` and handed to both sides, so "exactly
   * one" is structural: there is a single value, and at most one row can match
   * it. Two sections each deciding locally could both find a candidate.
   */
  activeId: string | null;
  failure: LibraryFailure | null;
  /** Whether the editor has drifted from the resource `loadedId` names (§8). */
  loadedDirty: boolean;
  loadedId: string | null;
  onLoad: (record: LibraryRecord) => void;
  onOpenMetadata: (record: LibraryRecord) => void;
  onQuickPlay: (record: LibraryRecord) => void;
  playingId: string | null;
  records: readonly LibraryRecord[];
  skipped: number;
  status: LibraryStatus;
  type: LibraryResourceType;
}

// Enter and exit transitions for the two things this list is made of (step
// 02.6). Both are short and both are opacity only: a row that slides in is a
// row whose position is a lie for 200 ms, and this list is scrolled with a
// thumb while it changes.
//
// ReduceMotion.System is Reanimated's default and is stated here rather than
// left implicit, because "the default happens to be right" is not a thing a
// reader of this file can check. Under reduced motion the row simply appears —
// function intact, motion gone (OD-5).
const ENTER = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const EXIT = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <Animated.View entering={ENTER} exiting={EXIT} style={styles.notice}>
      <Text style={styles.noticeText}>{children}</Text>
    </Animated.View>
  );
}

export function LibrarySection({
  activeId,
  failure,
  loadedDirty,
  loadedId,
  onLoad,
  onOpenMetadata,
  onQuickPlay,
  playingId,
  records,
  skipped,
  status,
  type,
}: LibrarySectionProps) {
  const visible = records.filter((record) => record.type === type);

  return (
    // The section carries no title of its own: the collapsed bar in the
    // parallax header already names the side and shows the count, and both on
    // screen at once read as the same heading printed twice.
    <View style={styles.section}>
      {status === 'loading' ? <Notice>Loading your library…</Notice> : null}

      {status === 'unsupported' ? (
        <Notice>
          Saving is not available in this build, so nothing is stored. Open Orbifold Play in a
          browser to use the library.
        </Notice>
      ) : null}

      {status === 'failed' ? (
        <Notice>
          {failure?.message ?? 'The library could not be read.'} Your current work is unaffected and
          nothing has been overwritten.
        </Notice>
      ) : null}

      {status === 'ready' && skipped > 0 ? (
        <Notice>
          {skipped} saved {skipped === 1 ? 'item' : 'items'} could not be read and{' '}
          {skipped === 1 ? 'was' : 'were'} skipped. The rest of your library is intact.
        </Notice>
      ) : null}

      {status === 'ready' && visible.length === 0 ? (
        <Notice>
          Nothing saved yet. Saved {type === 'harmony' ? 'harmonies' : 'rhythms'} live on this
          device only — clearing your browser data deletes them.
        </Notice>
      ) : null}

      {visible.map((record) => (
        <Animated.View entering={ENTER} exiting={EXIT} key={record.id}>
          <LibraryRow
            isActive={record.id === activeId}
            // Only the loaded row can be dirty: dirtiness is a statement about
            // the distance between the editor and one particular resource.
            isDirty={record.id === loadedId && loadedDirty}
            isLoaded={record.id === loadedId}
            isPlaying={record.id === playingId}
            onLoad={onLoad}
            onOpenMetadata={onOpenMetadata}
            onQuickPlay={onQuickPlay}
            record={record}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingBottom: 28, paddingTop: 10 },
  notice: { paddingHorizontal: 12, paddingVertical: 10 },
  noticeText: { color: '#697184', fontSize: 12, lineHeight: 17 },
});
