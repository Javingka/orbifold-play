// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';

import {
  MAX_CATEGORY_NAME_LENGTH,
  MAX_RECORDS_PER_TYPE,
  MAX_RESOURCE_NAME_LENGTH,
  MAX_RHYTHM_STEPS,
  canAddRecordOfType,
  countRecordsOfType,
  createEmptyLibraryDocument,
  decodeLibraryDocument,
  encodeLibraryDocument,
  isSupportedBpm,
  normalizeName,
  sortLibraryRecords,
  validateLibraryRecord,
  type LibraryRecord,
} from './library-record';

function harmonyRecord(overrides: Partial<LibraryRecord> = {}): LibraryRecord {
  return {
    id: 'h1',
    type: 'harmony',
    name: 'Verse loop',
    category: { name: 'Idea', colorToken: 'sky' },
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_100_000,
    bpm: 120,
    payload: {
      version: 1,
      rootPc: 0,
      mode: 'dorian',
      entries: [
        { rootPc: 0, quality: 'maj', duration: 1, muted: false },
        { rootPc: 9, quality: 'min', duration: 0.5, muted: true },
      ],
    },
    ...overrides,
  };
}

function rhythmRecord(overrides: Partial<LibraryRecord> = {}): LibraryRecord {
  return {
    id: 'r1',
    type: 'rhythm',
    name: 'Chorus lift',
    category: { name: 'Grooves', colorToken: 'ember' },
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_200_000,
    bpm: 96,
    payload: {
      version: 1,
      layers: [
        { role: 'pulse', steps: [1, 0, 0, 1], soundId: 'kit' },
        { role: 'click', steps: [0, 1, 0, 1], soundId: 'cajon' },
      ],
    },
    ...overrides,
  };
}

/** Round-trips through JSON the way the storage adapter actually will. */
function roundTrip(records: readonly LibraryRecord[]) {
  return decodeLibraryDocument(JSON.parse(JSON.stringify(encodeLibraryDocument(records))));
}

describe('library record round-trip', () => {
  it('round-trips a harmony record through encode and decode', () => {
    const result = roundTrip([harmonyRecord()]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.skipped).toBe(0);
    expect(result.records).toEqual([harmonyRecord()]);
  });

  it('round-trips a rhythm record through encode and decode', () => {
    const result = roundTrip([rhythmRecord()]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records).toEqual([rhythmRecord()]);
  });

  it('round-trips an empty document', () => {
    const result = decodeLibraryDocument(createEmptyLibraryDocument());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records).toEqual([]);
    expect(result.skipped).toBe(0);
  });
});

describe('scale identity is stored as rootPc + mode', () => {
  it('rejects an unknown mode', () => {
    const record = harmonyRecord();
    const broken = {
      ...record,
      payload: { ...record.payload, mode: 'c-dorian' },
    };
    expect(validateLibraryRecord(broken)).toBeNull();
  });

  it('accepts every mode the pure scale table defines', () => {
    for (const mode of ['major', 'minor', 'lydian', 'harmonic:minor'] as const) {
      const record = harmonyRecord({
        payload: { version: 1, rootPc: 0, mode, entries: [] },
      });
      expect(validateLibraryRecord(record)).not.toBeNull();
    }
  });

  it('decodes a valid identity that no current carousel option matches', () => {
    // rootPc 7 is not in SCALE_OPTIONS today; the record must still load so the
    // app can fall back to the current scale rather than discard user content.
    const record = harmonyRecord({
      payload: { version: 1, rootPc: 7, mode: 'phrygian', entries: [] },
    });
    expect(validateLibraryRecord(record)).not.toBeNull();
  });

  it('rejects an out-of-range root pitch class', () => {
    for (const rootPc of [-1, 12, 1.5]) {
      const record = harmonyRecord({
        payload: { version: 1, rootPc, mode: 'major', entries: [] },
      });
      expect(validateLibraryRecord(record)).toBeNull();
    }
  });
});

describe('corrupt records are skipped individually', () => {
  it('keeps survivors, counts the skipped, and never fails the document', () => {
    const document = {
      version: 1,
      records: [
        harmonyRecord(),
        { id: 'bad-1', type: 'harmony' },
        rhythmRecord(),
        { nonsense: true },
      ],
    };
    const result = decodeLibraryDocument(document);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records.map((record) => record.id)).toEqual(['r1', 'h1']);
    expect(result.skipped).toBe(2);
  });

  it('skips duplicate ids rather than making delete ambiguous', () => {
    const result = decodeLibraryDocument({
      version: 1,
      records: [harmonyRecord(), harmonyRecord({ name: 'Duplicate id' })],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records).toHaveLength(1);
    expect(result.skipped).toBe(1);
  });
});

describe('a wholly unreadable document fails instead of decoding empty', () => {
  it.each([
    ['not an object', 42],
    ['null', null],
    ['an array', []],
    ['missing version', { records: [] }],
    ['records missing', { version: 1 }],
    ['records not an array', { version: 1, records: 'nope' }],
  ])('reports %s as unreadable', (_label, raw) => {
    const result = decodeLibraryDocument(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unreadable');
  });

  it('refuses a document written by a newer version rather than clobbering it', () => {
    const result = decodeLibraryDocument({ version: 2, records: [] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain('newer version');
  });

  it('migrates a current-version document through the defined path', () => {
    // v1 is current, so the path is identity; the chain exists so a future v2
    // upgrades stored v1 data instead of discarding it.
    const result = decodeLibraryDocument({ version: 1, records: [harmonyRecord()] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records).toHaveLength(1);
  });
});

describe('limits', () => {
  it('rejects an over-long resource name and accepts one at the boundary', () => {
    expect(
      normalizeName('a'.repeat(MAX_RESOURCE_NAME_LENGTH), MAX_RESOURCE_NAME_LENGTH),
    ).toHaveLength(MAX_RESOURCE_NAME_LENGTH);
    expect(
      normalizeName('a'.repeat(MAX_RESOURCE_NAME_LENGTH + 1), MAX_RESOURCE_NAME_LENGTH),
    ).toBeNull();
  });

  it('rejects an over-long category name', () => {
    const record = harmonyRecord({
      category: { name: 'c'.repeat(MAX_CATEGORY_NAME_LENGTH + 1), colorToken: 'sky' },
    });
    expect(validateLibraryRecord(record)).toBeNull();
  });

  it('rejects blank and whitespace-only names', () => {
    expect(normalizeName('   ', MAX_RESOURCE_NAME_LENGTH)).toBeNull();
    expect(normalizeName('', MAX_RESOURCE_NAME_LENGTH)).toBeNull();
  });

  it('trims names rather than storing incidental whitespace', () => {
    const record = validateLibraryRecord(harmonyRecord({ name: '  Verse loop  ' }));
    expect(record?.name).toBe('Verse loop');
  });

  it('bounds BPM to the range the capture dialogs allow', () => {
    expect(isSupportedBpm(40)).toBe(true);
    expect(isSupportedBpm(280)).toBe(true);
    expect(isSupportedBpm(39)).toBe(false);
    expect(isSupportedBpm(281)).toBe(false);
    expect(isSupportedBpm(Number.NaN)).toBe(false);
  });

  it('rejects empty, over-long, and non-binary step arrays', () => {
    const base = rhythmRecord();
    for (const steps of [[], new Array(MAX_RHYTHM_STEPS + 1).fill(1), [0, 2, 1], [0, '1', 1]]) {
      const record = {
        ...base,
        payload: { version: 1, layers: [{ role: 'pulse', steps, soundId: 'kit' }] },
      };
      expect(validateLibraryRecord(record)).toBeNull();
    }
  });

  it('rejects an unknown sound id and an unknown role', () => {
    const base = rhythmRecord();
    expect(
      validateLibraryRecord({
        ...base,
        payload: { version: 1, layers: [{ role: 'pulse', steps: [1], soundId: 'trombone' }] },
      }),
    ).toBeNull();
    expect(
      validateLibraryRecord({
        ...base,
        payload: { version: 1, layers: [{ role: 'bass', steps: [1], soundId: 'kit' }] },
      }),
    ).toBeNull();
  });

  it('rejects an unknown category color token', () => {
    // A raw hex color is exactly what a hand-edited or older document might
    // hold; the type assertion is the point of the test, not a shortcut.
    const record = { ...harmonyRecord(), category: { name: 'Idea', colorToken: '#45B0E0' } };
    expect(validateLibraryRecord(record)).toBeNull();
  });

  it('rejects non-positive or non-finite timestamps', () => {
    expect(validateLibraryRecord(harmonyRecord({ createdAt: 0 }))).toBeNull();
    expect(validateLibraryRecord(harmonyRecord({ updatedAt: Number.NaN }))).toBeNull();
  });

  it('blocks adding past the per-type cap without evicting anything', () => {
    const records = Array.from({ length: MAX_RECORDS_PER_TYPE }, (_, index) =>
      harmonyRecord({ id: `h${index}` }),
    );
    expect(canAddRecordOfType(records, 'harmony')).toBe(false);
    // The cap is per type, so the other side is unaffected.
    expect(canAddRecordOfType(records, 'rhythm')).toBe(true);
    expect(countRecordsOfType(records, 'harmony')).toBe(MAX_RECORDS_PER_TYPE);
  });

  it('loads an over-cap document in full rather than silently evicting', () => {
    const records = Array.from({ length: MAX_RECORDS_PER_TYPE + 5 }, (_, index) =>
      harmonyRecord({ id: `h${index}` }),
    );
    const result = decodeLibraryDocument({ version: 1, records });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records).toHaveLength(MAX_RECORDS_PER_TYPE + 5);
    expect(result.skipped).toBe(0);
  });
});

describe('ordering', () => {
  it('sorts most recently modified first', () => {
    const older = harmonyRecord({ id: 'a', updatedAt: 1_000 });
    const newer = harmonyRecord({ id: 'b', updatedAt: 2_000 });
    expect(sortLibraryRecords([older, newer]).map((record) => record.id)).toEqual(['b', 'a']);
  });

  it('breaks ties on id so the order is stable', () => {
    const first = harmonyRecord({ id: 'a', updatedAt: 5_000 });
    const second = harmonyRecord({ id: 'b', updatedAt: 5_000 });
    expect(sortLibraryRecords([second, first]).map((record) => record.id)).toEqual(['a', 'b']);
  });

  it('encodes in sorted order', () => {
    const document = encodeLibraryDocument([
      harmonyRecord({ id: 'a', updatedAt: 1_000 }),
      harmonyRecord({ id: 'b', updatedAt: 9_000 }),
    ]);
    expect(document.records.map((record) => record.id)).toEqual(['b', 'a']);
  });
});
