// SPDX-License-Identifier: AGPL-3.0-only
// Tests import `library-store.web.ts` DIRECTLY. The base `library-store.ts`
// re-exports the native variant (Metro substitutes the web file only when
// bundling for web), so importing the base here would exercise nothing but the
// `unsupported` path. `vitest.config.mts` runs the `node` environment, where
// `localStorage` does not exist, so each test installs its own stub on
// `globalThis` and removes it afterwards.
import { afterEach, describe, expect, it } from 'vitest';

import { LIBRARY_STORAGE_KEY } from './library-store-types';
import { createLibraryStore as createNativeStore } from './library-store.native';
import { createLibraryStore } from './library-store.web';

import {
  LIBRARY_DOCUMENT_VERSION,
  type LibraryRecord,
} from '@/packages/music-core/src/library-record';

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
      entries: [{ rootPc: 0, quality: 'maj', duration: 1, muted: false }],
    },
    ...overrides,
  };
}

function createStubStorage(
  backing: Map<string, string>,
  overrides: Partial<Storage> = {},
): Storage {
  return {
    get length() {
      return backing.size;
    },
    clear: () => backing.clear(),
    getItem: (key: string) => backing.get(key) ?? null,
    key: (index: number) => [...backing.keys()][index] ?? null,
    removeItem: (key: string) => void backing.delete(key),
    setItem: (key: string, value: string) => void backing.set(key, value),
    ...overrides,
  };
}

function installStorage(storage: Storage): void {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage,
  });
}

/** Installs a store whose very *access* throws, as blocked origins do. */
function installThrowingAccess(): void {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError: access to storage is not allowed.');
    },
  });
}

function removeStorage(): void {
  Reflect.deleteProperty(globalThis, 'localStorage');
}

function quotaError(): Error {
  const error = new Error('The quota has been exceeded.');
  error.name = 'QuotaExceededError';
  return error;
}

/** A loaded store: reads once so writes are unblocked, as the app does at mount. */
async function loadedStore(backing: Map<string, string>, overrides: Partial<Storage> = {}) {
  installStorage(createStubStorage(backing, overrides));
  const store = createLibraryStore();
  await store.read();
  return store;
}

afterEach(() => {
  removeStorage();
});

describe('reading', () => {
  it('reads an absent document as an empty library, not a failure', async () => {
    const store = await loadedStore(new Map());
    const result = await store.read();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.records).toEqual([]);
    expect(result.value.skipped).toBe(0);
    expect(store.isReadFailed()).toBe(false);
  });

  it('round-trips written records through the stub storage', async () => {
    const backing = new Map<string, string>();
    const store = await loadedStore(backing);

    const written = await store.write([harmonyRecord()]);
    expect(written.ok).toBe(true);

    const stored = JSON.parse(backing.get(LIBRARY_STORAGE_KEY) ?? '');
    expect(stored.version).toBe(LIBRARY_DOCUMENT_VERSION);

    // A fresh store instance, as a page reload would create.
    const reloaded = createLibraryStore();
    const result = await reloaded.read();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.records).toEqual([harmonyRecord()]);
  });

  it('surfaces the count of individually skipped records', async () => {
    const backing = new Map<string, string>([
      [
        LIBRARY_STORAGE_KEY,
        JSON.stringify({ version: 1, records: [harmonyRecord(), { id: 'broken' }] }),
      ],
    ]);
    installStorage(createStubStorage(backing));

    const result = await createLibraryStore().read();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.records).toHaveLength(1);
    expect(result.value.skipped).toBe(1);
  });
});

describe('an unreadable document blocks writes instead of being overwritten', () => {
  it('blocks after unparseable JSON and leaves the stored bytes untouched', async () => {
    const backing = new Map([[LIBRARY_STORAGE_KEY, '{ not json']]);
    installStorage(createStubStorage(backing));
    const store = createLibraryStore();

    const read = await store.read();
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.reason).toBe('unreadable');
    expect(store.isReadFailed()).toBe(true);

    const write = await store.write([harmonyRecord()]);
    expect(write.ok).toBe(false);
    if (write.ok) return;
    expect(write.reason).toBe('unreadable');
    expect(backing.get(LIBRARY_STORAGE_KEY)).toBe('{ not json');
  });

  it('blocks after a document the codec rejects, such as a newer version', async () => {
    const raw = JSON.stringify({ version: LIBRARY_DOCUMENT_VERSION + 1, records: [] });
    const backing = new Map([[LIBRARY_STORAGE_KEY, raw]]);
    installStorage(createStubStorage(backing));
    const store = createLibraryStore();

    const read = await store.read();
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.reason).toBe('unreadable');
    expect(read.message).toContain('newer version');

    const write = await store.write([]);
    expect(write.ok).toBe(false);
    expect(backing.get(LIBRARY_STORAGE_KEY)).toBe(raw);
  });

  it('refuses to write before a read has succeeded', async () => {
    const backing = new Map([
      [LIBRARY_STORAGE_KEY, JSON.stringify({ version: 1, records: [harmonyRecord()] })],
    ]);
    installStorage(createStubStorage(backing));

    // No read() first — a save racing the initial load must not win.
    const write = await createLibraryStore().write([]);
    expect(write.ok).toBe(false);
    if (write.ok) return;
    expect(write.reason).toBe('unreadable');
    expect(JSON.parse(backing.get(LIBRARY_STORAGE_KEY) ?? '').records).toHaveLength(1);
  });

  it('clears the block only through reset, which empties the document', async () => {
    const backing = new Map([[LIBRARY_STORAGE_KEY, '{ not json']]);
    installStorage(createStubStorage(backing));
    const store = createLibraryStore();
    await store.read();
    expect(store.isReadFailed()).toBe(true);

    const reset = await store.reset();
    expect(reset.ok).toBe(true);
    expect(store.isReadFailed()).toBe(false);
    expect(JSON.parse(backing.get(LIBRARY_STORAGE_KEY) ?? '')).toEqual({
      version: LIBRARY_DOCUMENT_VERSION,
      records: [],
    });

    const write = await store.write([harmonyRecord()]);
    expect(write.ok).toBe(true);
  });

  it('keeps the block per store instance rather than per module', async () => {
    const backing = new Map([[LIBRARY_STORAGE_KEY, '{ not json']]);
    installStorage(createStubStorage(backing));

    const blocked = createLibraryStore();
    await blocked.read();
    expect(blocked.isReadFailed()).toBe(true);
    expect(createLibraryStore().isReadFailed()).toBe(false);
  });
});

describe('a partially unreadable document does not lose its entries silently', () => {
  /**
   * The exact shape measured in Phase 01 (`v0111-a`): six records stored, four
   * of them damaged, two survive the read. Before ADR 0037 the next successful
   * write turned that into a clean two-record document with no second word to
   * the user. That regression is what these tests hold shut.
   */
  function sixWithFourDamaged(): Map<string, string> {
    return new Map([
      [
        LIBRARY_STORAGE_KEY,
        JSON.stringify({
          version: 1,
          records: [
            harmonyRecord({ id: 'ok-1' }),
            harmonyRecord({ id: 'ok-2', name: 'Chorus lift' }),
            { id: 'damaged-1' },
            { id: 'damaged-2', type: 'harmony' },
            { id: 'damaged-3', type: 'rhythm', bpm: 'fast' },
            { nothing: 'here' },
          ],
        }),
      ],
    ]);
  }

  it('refuses the first write with a count instead of dropping four entries', async () => {
    const backing = sixWithFourDamaged();
    const before = backing.get(LIBRARY_STORAGE_KEY);
    const store = await loadedStore(backing);

    expect(store.unreadableEntryCount()).toBe(4);

    const written = await store.write([harmonyRecord({ id: 'ok-1' })]);
    expect(written.ok).toBe(false);
    if (written.ok) return;
    expect(written.reason).toBe('would-discard');
    expect(written.discarded).toBe(4);
    // Refused means refused: the six-record document is still on disk, byte for
    // byte, so cancelling costs the user nothing.
    expect(backing.get(LIBRARY_STORAGE_KEY)).toBe(before);
  });

  it('writes once the loss is acknowledged, and then there is nothing left to warn about', async () => {
    const backing = sixWithFourDamaged();
    const store = await loadedStore(backing);

    await store.write([harmonyRecord({ id: 'ok-1' })]);
    store.acknowledgeUnreadableLoss();

    const retried = await store.write([harmonyRecord({ id: 'ok-1' })]);
    expect(retried.ok).toBe(true);

    const stored = JSON.parse(backing.get(LIBRARY_STORAGE_KEY) ?? '');
    expect(stored.records).toHaveLength(1);
    expect(store.unreadableEntryCount()).toBe(0);

    // The entries are gone, so a later save is an ordinary save: the user is
    // not asked a second time about a loss that has already happened.
    const later = await store.write([harmonyRecord({ id: 'ok-1' }), harmonyRecord({ id: 'ok-2' })]);
    expect(later.ok).toBe(true);
  });

  it('refuses every write path, not only saving a new resource', async () => {
    for (const records of [[], [harmonyRecord({ id: 'ok-1' }), harmonyRecord({ id: 'ok-2' })]]) {
      const store = await loadedStore(sixWithFourDamaged());
      const written = await store.write(records);
      expect(written.ok).toBe(false);
      if (written.ok) continue;
      expect(written.reason).toBe('would-discard');
    }
  });

  it('revokes consent on a fresh read, because the document may have changed', async () => {
    const backing = sixWithFourDamaged();
    const store = await loadedStore(backing);
    store.acknowledgeUnreadableLoss();

    await store.read();

    expect(store.unreadableEntryCount()).toBe(4);
    const written = await store.write([harmonyRecord({ id: 'ok-1' })]);
    expect(written.ok).toBe(false);
    if (written.ok) return;
    expect(written.reason).toBe('would-discard');
  });

  it('asks nothing when the document decoded cleanly', async () => {
    const backing = new Map([
      [LIBRARY_STORAGE_KEY, JSON.stringify({ version: 1, records: [harmonyRecord()] })],
    ]);
    const store = await loadedStore(backing);

    expect(store.unreadableEntryCount()).toBe(0);
    expect((await store.write([harmonyRecord()])).ok).toBe(true);
  });

  it('leaves the whole-document block exactly as Phase 01 built it', async () => {
    const backing = new Map([[LIBRARY_STORAGE_KEY, '{ not json']]);
    installStorage(createStubStorage(backing));
    const store = createLibraryStore();
    await store.read();

    // Unreadable-as-a-whole is a different mechanism: it blocks with
    // `unreadable`, has no count, and no acknowledgement can unblock it.
    expect(store.isReadFailed()).toBe(true);
    expect(store.unreadableEntryCount()).toBe(0);
    store.acknowledgeUnreadableLoss();

    const written = await store.write([harmonyRecord()]);
    expect(written.ok).toBe(false);
    if (written.ok) return;
    expect(written.reason).toBe('unreadable');
    expect(backing.get(LIBRARY_STORAGE_KEY)).toBe('{ not json');
  });

  it('lets reset destroy the document without asking twice', async () => {
    const backing = sixWithFourDamaged();
    const store = await loadedStore(backing);

    // Reset already names what it destroys in its own dialog (ADR 0036 §7), so
    // a second question about the unreadable entries would be the same question.
    const result = await store.reset();
    expect(result.ok).toBe(true);
    expect(store.unreadableEntryCount()).toBe(0);
    expect(JSON.parse(backing.get(LIBRARY_STORAGE_KEY) ?? '').records).toEqual([]);
  });
});

describe('storage failures are reported, never swallowed', () => {
  it('reports a full store as quota and leaves the previous document intact', async () => {
    const backing = new Map<string, string>();
    const store = await loadedStore(backing);
    await store.write([harmonyRecord()]);
    const before = backing.get(LIBRARY_STORAGE_KEY);

    installStorage(
      createStubStorage(backing, {
        setItem: () => {
          throw quotaError();
        },
      }),
    );

    const result = await store.write([harmonyRecord({ id: 'h2', name: 'Second' })]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('quota');
    expect(backing.get(LIBRARY_STORAGE_KEY)).toBe(before);
  });

  it('reports an unexpected write failure as unknown, with its message', async () => {
    const store = await loadedStore(new Map());
    installStorage(
      createStubStorage(new Map(), {
        setItem: () => {
          throw new Error('disk on fire');
        },
      }),
    );

    const result = await store.write([]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unknown');
    expect(result.message).toContain('disk on fire');
  });

  it('reports a missing storage object as blocked without claiming corruption', async () => {
    removeStorage();
    const store = createLibraryStore();

    const read = await store.read();
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.reason).toBe('blocked');
    // Blocked is not corrupt: nothing was found damaged.
    expect(store.isReadFailed()).toBe(false);

    const write = await store.write([harmonyRecord()]);
    expect(write.ok).toBe(false);
  });

  it('reports storage whose access throws as blocked', async () => {
    installThrowingAccess();
    const result = await createLibraryStore().read();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('blocked');
  });

  it('reports storage whose getItem throws as blocked', async () => {
    installStorage(
      createStubStorage(new Map(), {
        getItem: () => {
          throw new Error('SecurityError');
        },
      }),
    );

    const result = await createLibraryStore().read();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('blocked');
  });

  it('reports a blocked reset rather than pretending the library was cleared', async () => {
    removeStorage();
    const result = await createLibraryStore().reset();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('blocked');
  });
});

describe('the native adapter never fakes a save', () => {
  it('returns unsupported from every operation', async () => {
    const store = createNativeStore();
    for (const result of [
      await store.read(),
      await store.write([harmonyRecord()]),
      await store.reset(),
    ]) {
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe('unsupported');
    }
    expect(store.isReadFailed()).toBe(false);
    // Nothing was read, so nothing can be lost. The zero is the truth here, and
    // acknowledging is a no-op rather than state this adapter starts holding.
    expect(store.unreadableEntryCount()).toBe(0);
    store.acknowledgeUnreadableLoss();
    expect(store.unreadableEntryCount()).toBe(0);
    expect((await store.write([harmonyRecord()])).ok).toBe(false);
  });

  it('holds nothing between calls, so a write is never readable back', async () => {
    const store = createNativeStore();
    await store.write([harmonyRecord()]);

    const result = await store.read();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unsupported');
  });

  it('touches no storage even when one happens to exist', async () => {
    const backing = new Map<string, string>();
    installStorage(createStubStorage(backing));

    const store = createNativeStore();
    await store.read();
    await store.write([harmonyRecord()]);
    await store.reset();

    expect(backing.size).toBe(0);
  });
});
