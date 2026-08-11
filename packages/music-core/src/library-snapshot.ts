// SPDX-License-Identifier: AGPL-3.0-only
// Pure normalization and structural comparison behind the library's
// unsaved-changes indicator (play-library Phase 01, inventory §8).
//
// Dirty state is COMPUTED by comparing normalized musical state against a
// baseline — never inferred from having received an edit event. A user who
// edits and then undoes back to the original state is not dirty, and that is
// only expressible as a comparison.
import type { HarmonyDuration } from './harmony-duration';
import type { TonnetzQuality } from './finite-tonnetz';
import type { HarmonyPayloadV1, RhythmPayloadV1 } from './library-record';
import type { RhythmOrbitRole, RhythmSoundId } from './rhythm-sounds';
import type { ScaleMode } from './scales';

/** Canonical layer order, so reordering alone never reads as an edit. */
const ROLE_ORDER: readonly RhythmOrbitRole[] = ['pulse', 'click', 'air'];

export interface HarmonySnapshotInput {
  bpm: number;
  rootPc: number;
  mode: ScaleMode;
  entries: readonly {
    rootPc: number;
    quality: TonnetzQuality;
    duration: HarmonyDuration;
    muted: boolean;
  }[];
}

export interface RhythmSnapshotInput {
  bpm: number;
  layers: readonly {
    role: RhythmOrbitRole;
    steps: readonly number[];
    soundId: RhythmSoundId;
  }[];
}

export interface HarmonySnapshot {
  bpm: number;
  payload: HarmonyPayloadV1;
}

export interface RhythmSnapshot {
  bpm: number;
  payload: RhythmPayloadV1;
}

export type LibrarySnapshot = HarmonySnapshot | RhythmSnapshot;

/**
 * BPM is part of the saved snapshot and is global, so changing it can mark both
 * loaded sides dirty when their baselines no longer match. That is intended
 * behavior (inventory §8) and is deliberately not special-cased away here.
 */
function normalizeBpm(bpm: number): number {
  return Math.round(bpm);
}

export function normalizeHarmonySnapshot(input: HarmonySnapshotInput): HarmonySnapshot {
  return {
    bpm: normalizeBpm(input.bpm),
    payload: {
      version: 1,
      rootPc: input.rootPc,
      mode: input.mode,
      entries: input.entries.map((entry) => ({
        rootPc: entry.rootPc,
        quality: entry.quality,
        duration: entry.duration,
        muted: entry.muted,
      })),
    },
  };
}

export function normalizeRhythmSnapshot(input: RhythmSnapshotInput): RhythmSnapshot {
  const layers = [...input.layers]
    .sort((left, right) => ROLE_ORDER.indexOf(left.role) - ROLE_ORDER.indexOf(right.role))
    .map((layer) => ({
      role: layer.role,
      // Steps arrive from the app as number[]; the persisted shape is 0 | 1.
      steps: layer.steps.map((step): 0 | 1 => (step ? 1 : 0)),
      soundId: layer.soundId,
    }));
  return { bpm: normalizeBpm(input.bpm), payload: { version: 1, layers } };
}

function harmonyPayloadsEqual(left: HarmonyPayloadV1, right: HarmonyPayloadV1): boolean {
  if (left.rootPc !== right.rootPc) return false;
  if (left.mode !== right.mode) return false;
  if (left.entries.length !== right.entries.length) return false;
  return left.entries.every((entry, index) => {
    const other = right.entries[index];
    if (other === undefined) return false;
    return (
      entry.rootPc === other.rootPc &&
      entry.quality === other.quality &&
      entry.duration === other.duration &&
      entry.muted === other.muted
    );
  });
}

function rhythmPayloadsEqual(left: RhythmPayloadV1, right: RhythmPayloadV1): boolean {
  if (left.layers.length !== right.layers.length) return false;
  return left.layers.every((layer, index) => {
    const other = right.layers[index];
    if (other === undefined) return false;
    if (layer.role !== other.role) return false;
    if (layer.soundId !== other.soundId) return false;
    if (layer.steps.length !== other.steps.length) return false;
    return layer.steps.every((step, stepIndex) => step === other.steps[stepIndex]);
  });
}

export function librarySnapshotsEqual(left: LibrarySnapshot, right: LibrarySnapshot): boolean {
  if (left.bpm !== right.bpm) return false;
  const leftPayload = left.payload;
  const rightPayload = right.payload;
  if ('entries' in leftPayload && 'entries' in rightPayload) {
    return harmonyPayloadsEqual(leftPayload, rightPayload);
  }
  if ('layers' in leftPayload && 'layers' in rightPayload) {
    return rhythmPayloadsEqual(leftPayload, rightPayload);
  }
  return false;
}

/**
 * True when the side has drifted from the resource it was loaded from. With no
 * baseline there is nothing to have drifted from — the side is unsaved new
 * content, which the caller tracks separately from dirtiness.
 */
export function isLibrarySideDirty(
  current: LibrarySnapshot,
  baseline: LibrarySnapshot | null,
): boolean {
  if (baseline === null) return false;
  return !librarySnapshotsEqual(current, baseline);
}
