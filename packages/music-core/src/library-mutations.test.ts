// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';

import {
  addLibraryRecord,
  deleteLibraryRecord,
  editLibraryRecordMetadata,
  overwriteLibraryRecord,
  type LibraryRecordDraft,
} from './library-mutations';
import {
  MAX_RECORDS_PER_TYPE,
  MAX_RESOURCE_NAME_LENGTH,
  type LibraryRecord,
} from './library-record';

const CREATED = 1_700_000_000_000;
const NOW = 1_700_000_500_000;

function harmonyDraft(overrides: Partial<LibraryRecordDraft> = {}): LibraryRecordDraft {
  return {
    type: 'harmony',
    name: 'Verse loop',
    category: { name: 'Idea', colorToken: 'sky' },
    bpm: 120,
    payload: {
      version: 1,
      rootPc: 0,
      mode: 'dorian',
      entries: [{ rootPc: 0, quality: 'maj', duration: 1, muted: false }],
    },
    ...overrides,
  };
}

function rhythmDraft(overrides: Partial<LibraryRecordDraft> = {}): LibraryRecordDraft {
  return {
    type: 'rhythm',
    name: 'Chorus lift',
    category: { name: 'Grooves', colorToken: 'ember' },
    bpm: 96,
    payload: { version: 1, layers: [{ role: 'pulse', steps: [1, 0, 1, 0], soundId: 'kit' }] },
    ...overrides,
  };
}

/** A stored record, as it would come back from the codec. */
function stored(overrides: Partial<LibraryRecord> = {}): LibraryRecord {
  return {
    id: 'h1',
    type: 'harmony',
    name: 'Verse loop',
    category: { name: 'Idea', colorToken: 'sky' },
    createdAt: CREATED,
    updatedAt: CREATED,
    bpm: 120,
    payload: {
      version: 1,
      rootPc: 0,
      mode: 'dorian',
      entries: [{ rootPc: 0, quality: 'maj', duration: 1, muted: false }],
    },
    ...overrides,
  };
}

describe('add', () => {
  it('adds a record with both timestamps at the given instant', () => {
    const result = addLibraryRecord([], harmonyDraft(), 'new-1', NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.id).toBe('new-1');
    expect(result.record.createdAt).toBe(NOW);
    expect(result.record.updatedAt).toBe(NOW);
    expect(result.records).toHaveLength(1);
  });

  it('leaves the existing records untouched and returns a new list', () => {
    const existing = [stored()];
    const result = addLibraryRecord(existing, rhythmDraft(), 'r1', NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(existing).toHaveLength(1);
    expect(result.records.map((record) => record.id)).toEqual(['r1', 'h1']);
  });

  it('refuses at the per-type cap without evicting anything', () => {
    const full = Array.from({ length: MAX_RECORDS_PER_TYPE }, (_, index) =>
      stored({ id: `h${index}` }),
    );
    const result = addLibraryRecord(full, harmonyDraft(), 'overflow', NOW);
    expect(result).toEqual({ ok: false, reason: 'cap-reached' });
    // The other type is unaffected: the cap is per type.
    expect(addLibraryRecord(full, rhythmDraft(), 'r1', NOW).ok).toBe(true);
  });

  it('rejects a blank or over-long name and an unknown color token', () => {
    expect(addLibraryRecord([], harmonyDraft({ name: '   ' }), 'x', NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(
      addLibraryRecord(
        [],
        harmonyDraft({ name: 'a'.repeat(MAX_RESOURCE_NAME_LENGTH + 1) }),
        'x',
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      addLibraryRecord(
        [],
        harmonyDraft({
          category: { name: 'Idea', colorToken: 'sunset' as never },
        }),
        'x',
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects a payload that does not match the declared type', () => {
    const mismatched = harmonyDraft({ payload: rhythmDraft().payload });
    expect(addLibraryRecord([], mismatched, 'x', NOW)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('refuses an id that already exists rather than shadowing a record', () => {
    // Duplicate ids make delete and overwrite ambiguous; the codec skips them
    // on read, so writing one would silently destroy a resource.
    expect(addLibraryRecord([stored()], harmonyDraft(), 'h1', NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

describe('overwrite', () => {
  it('preserves createdAt and the id, and moves only updatedAt', () => {
    const result = overwriteLibraryRecord(
      [stored()],
      'h1',
      harmonyDraft({ name: 'Verse loop v2', bpm: 130 }),
      NOW,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.id).toBe('h1');
    expect(result.record.createdAt).toBe(CREATED);
    expect(result.record.updatedAt).toBe(NOW);
    expect(result.record.name).toBe('Verse loop v2');
    expect(result.record.bpm).toBe(130);
  });

  it('reports a missing id instead of creating a record', () => {
    const result = overwriteLibraryRecord([stored()], 'gone', harmonyDraft(), NOW);
    expect(result).toEqual({ ok: false, reason: 'missing' });
  });

  it('refuses to change the resource type of an existing record', () => {
    const result = overwriteLibraryRecord([stored()], 'h1', rhythmDraft(), NOW);
    expect(result).toEqual({ ok: false, reason: 'invalid' });
  });

  it('does not touch the other records', () => {
    const records = [stored(), stored({ id: 'h2', name: 'Other', updatedAt: CREATED + 10 })];
    const result = overwriteLibraryRecord(records, 'h1', harmonyDraft({ name: 'Edited' }), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.records.find((record) => record.id === 'h2')).toEqual(records[1]);
  });

  it('is refused when the incoming draft is invalid, leaving the record intact', () => {
    const records = [stored()];
    const result = overwriteLibraryRecord(records, 'h1', harmonyDraft({ name: '' }), NOW);
    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(records[0]?.name).toBe('Verse loop');
  });
});

describe('edit metadata', () => {
  it('changes name and category without touching payload, bpm, or createdAt', () => {
    const before = stored();
    const result = editLibraryRecordMetadata(
      [before],
      'h1',
      { name: 'Renamed', category: { name: 'Sketches', colorToken: 'fern' } },
      NOW,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.name).toBe('Renamed');
    expect(result.record.category).toEqual({ name: 'Sketches', colorToken: 'fern' });
    expect(result.record.payload).toEqual(before.payload);
    expect(result.record.bpm).toBe(before.bpm);
    expect(result.record.createdAt).toBe(CREATED);
    expect(result.record.updatedAt).toBe(NOW);
  });

  it('rejects an invalid name and leaves the record intact', () => {
    const records = [stored()];
    const result = editLibraryRecordMetadata(
      records,
      'h1',
      { name: '  ', category: { name: 'Idea', colorToken: 'sky' } },
      NOW,
    );
    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(records[0]?.name).toBe('Verse loop');
  });

  it('reports a missing id', () => {
    expect(
      editLibraryRecordMetadata(
        [stored()],
        'gone',
        { name: 'Renamed', category: { name: 'Idea', colorToken: 'sky' } },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'missing' });
  });

  it('allows a duplicate name, because identity is the id', () => {
    const records = [stored(), stored({ id: 'h2', name: 'Other' })];
    const result = editLibraryRecordMetadata(
      records,
      'h2',
      { name: 'Verse loop', category: { name: 'Idea', colorToken: 'sky' } },
      NOW,
    );
    expect(result.ok).toBe(true);
  });
});

describe('delete', () => {
  it('removes the record and returns it so the caller can clear the loaded side', () => {
    const result = deleteLibraryRecord([stored(), stored({ id: 'h2' })], 'h1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.id).toBe('h1');
    expect(result.records.map((record) => record.id)).toEqual(['h2']);
  });

  it('reports a missing id rather than silently succeeding', () => {
    expect(deleteLibraryRecord([stored()], 'gone')).toEqual({ ok: false, reason: 'missing' });
  });

  it('leaves the input list untouched', () => {
    const records = [stored()];
    deleteLibraryRecord(records, 'h1');
    expect(records).toHaveLength(1);
  });
});
