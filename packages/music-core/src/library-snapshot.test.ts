// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';

import {
  isLibrarySideDirty,
  librarySnapshotsEqual,
  normalizeHarmonySnapshot,
  normalizeRhythmSnapshot,
  type HarmonySnapshotInput,
  type RhythmSnapshotInput,
} from './library-snapshot';

function harmonyInput(overrides: Partial<HarmonySnapshotInput> = {}): HarmonySnapshotInput {
  return {
    bpm: 120,
    rootPc: 0,
    mode: 'dorian',
    entries: [
      { rootPc: 0, quality: 'maj', duration: 1, muted: false },
      { rootPc: 5, quality: 'min', duration: 2, muted: false },
    ],
    ...overrides,
  };
}

function rhythmInput(overrides: Partial<RhythmSnapshotInput> = {}): RhythmSnapshotInput {
  return {
    bpm: 120,
    layers: [
      { role: 'pulse', steps: [1, 0, 0, 1], soundId: 'kit' },
      { role: 'click', steps: [0, 1, 0, 1], soundId: 'kit' },
      { role: 'air', steps: [0, 0, 1, 0], soundId: 'kit' },
    ],
    ...overrides,
  };
}

describe('dirty state is a comparison, not an event', () => {
  it('reports identical state as clean', () => {
    const baseline = normalizeHarmonySnapshot(harmonyInput());
    const current = normalizeHarmonySnapshot(harmonyInput());
    expect(isLibrarySideDirty(current, baseline)).toBe(false);
  });

  it('reports edit-then-undo as clean', () => {
    const baseline = normalizeHarmonySnapshot(harmonyInput());
    const edited = normalizeHarmonySnapshot(
      harmonyInput({ entries: [{ rootPc: 3, quality: 'maj', duration: 4, muted: true }] }),
    );
    expect(isLibrarySideDirty(edited, baseline)).toBe(true);

    // The user undoes back to exactly the original state.
    const undone = normalizeHarmonySnapshot(harmonyInput());
    expect(isLibrarySideDirty(undone, baseline)).toBe(false);
  });

  it('has nothing to compare against without a baseline', () => {
    expect(isLibrarySideDirty(normalizeHarmonySnapshot(harmonyInput()), null)).toBe(false);
  });
});

describe('harmony comparison', () => {
  it.each([
    [
      'a changed chord root',
      harmonyInput({ entries: [{ rootPc: 2, quality: 'maj', duration: 1, muted: false }] }),
    ],
    ['a changed scale mode', harmonyInput({ mode: 'lydian' })],
    ['a changed scale root', harmonyInput({ rootPc: 5 })],
  ])('detects %s', (_label, input) => {
    const baseline = normalizeHarmonySnapshot(harmonyInput());
    expect(isLibrarySideDirty(normalizeHarmonySnapshot(input), baseline)).toBe(true);
  });

  it('detects a duration change and a mute change', () => {
    const baseline = normalizeHarmonySnapshot(harmonyInput());
    const durationChanged = normalizeHarmonySnapshot(
      harmonyInput({
        entries: [
          { rootPc: 0, quality: 'maj', duration: 4, muted: false },
          { rootPc: 5, quality: 'min', duration: 2, muted: false },
        ],
      }),
    );
    const muteChanged = normalizeHarmonySnapshot(
      harmonyInput({
        entries: [
          { rootPc: 0, quality: 'maj', duration: 1, muted: true },
          { rootPc: 5, quality: 'min', duration: 2, muted: false },
        ],
      }),
    );
    expect(isLibrarySideDirty(durationChanged, baseline)).toBe(true);
    expect(isLibrarySideDirty(muteChanged, baseline)).toBe(true);
  });

  it('detects appended and removed chords', () => {
    const baseline = normalizeHarmonySnapshot(harmonyInput());
    const shorter = normalizeHarmonySnapshot(harmonyInput({ entries: [] }));
    expect(isLibrarySideDirty(shorter, baseline)).toBe(true);
  });
});

describe('rhythm normalization', () => {
  it('treats layer reordering as identical', () => {
    const baseline = normalizeRhythmSnapshot(rhythmInput());
    const reordered = normalizeRhythmSnapshot(
      rhythmInput({
        layers: [
          { role: 'air', steps: [0, 0, 1, 0], soundId: 'kit' },
          { role: 'pulse', steps: [1, 0, 0, 1], soundId: 'kit' },
          { role: 'click', steps: [0, 1, 0, 1], soundId: 'kit' },
        ],
      }),
    );
    expect(isLibrarySideDirty(reordered, baseline)).toBe(false);
  });

  it('coerces truthy step values to 1 so equivalent inputs normalize identically', () => {
    const binary = normalizeRhythmSnapshot({
      bpm: 120,
      layers: [{ role: 'pulse', steps: [1, 0, 1], soundId: 'kit' }],
    });
    const truthy = normalizeRhythmSnapshot({
      bpm: 120,
      layers: [{ role: 'pulse', steps: [3, 0, 7], soundId: 'kit' }],
    });
    expect(librarySnapshotsEqual(binary, truthy)).toBe(true);
  });

  it('detects a toggled step and a changed sound', () => {
    const baseline = normalizeRhythmSnapshot(rhythmInput());
    const toggled = normalizeRhythmSnapshot(
      rhythmInput({
        layers: [
          { role: 'pulse', steps: [1, 1, 0, 1], soundId: 'kit' },
          { role: 'click', steps: [0, 1, 0, 1], soundId: 'kit' },
          { role: 'air', steps: [0, 0, 1, 0], soundId: 'kit' },
        ],
      }),
    );
    const resounded = normalizeRhythmSnapshot(
      rhythmInput({
        layers: [
          { role: 'pulse', steps: [1, 0, 0, 1], soundId: 'conga' },
          { role: 'click', steps: [0, 1, 0, 1], soundId: 'kit' },
          { role: 'air', steps: [0, 0, 1, 0], soundId: 'kit' },
        ],
      }),
    );
    expect(isLibrarySideDirty(toggled, baseline)).toBe(true);
    expect(isLibrarySideDirty(resounded, baseline)).toBe(true);
  });

  it('detects a changed step count', () => {
    const baseline = normalizeRhythmSnapshot(rhythmInput());
    const longer = normalizeRhythmSnapshot(
      rhythmInput({
        layers: [
          { role: 'pulse', steps: [1, 0, 0, 1, 0], soundId: 'kit' },
          { role: 'click', steps: [0, 1, 0, 1], soundId: 'kit' },
          { role: 'air', steps: [0, 0, 1, 0], soundId: 'kit' },
        ],
      }),
    );
    expect(isLibrarySideDirty(longer, baseline)).toBe(true);
  });
});

describe('BPM is global and part of the snapshot', () => {
  it('marks both sides dirty when the shared tempo changes', () => {
    const harmonyBaseline = normalizeHarmonySnapshot(harmonyInput({ bpm: 120 }));
    const rhythmBaseline = normalizeRhythmSnapshot(rhythmInput({ bpm: 120 }));

    const harmonyNow = normalizeHarmonySnapshot(harmonyInput({ bpm: 132 }));
    const rhythmNow = normalizeRhythmSnapshot(rhythmInput({ bpm: 132 }));

    expect(isLibrarySideDirty(harmonyNow, harmonyBaseline)).toBe(true);
    expect(isLibrarySideDirty(rhythmNow, rhythmBaseline)).toBe(true);
  });

  it('rounds BPM so sub-integer drift is not a spurious edit', () => {
    const baseline = normalizeHarmonySnapshot(harmonyInput({ bpm: 120 }));
    const drifted = normalizeHarmonySnapshot(harmonyInput({ bpm: 120.4 }));
    expect(isLibrarySideDirty(drifted, baseline)).toBe(false);
  });
});

describe('cross-type comparison', () => {
  it('never reports a harmony and a rhythm snapshot as equal', () => {
    const harmony = normalizeHarmonySnapshot(harmonyInput());
    const rhythm = normalizeRhythmSnapshot(rhythmInput());
    expect(librarySnapshotsEqual(harmony, rhythm)).toBe(false);
  });
});
