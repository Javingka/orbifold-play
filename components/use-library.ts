// SPDX-License-Identifier: AGPL-3.0-only
// Library state for saved harmony and rhythm resources (play-library Phase 01
// step 01.5, ADR 0036). Owns the record list, load status, per-side loaded
// identity and baselines, and every write path.
//
// It deliberately knows nothing about the editor: callers hand it an already
// normalized snapshot and receive a typed result. That keeps the musical state
// in `Page()` and the persisted state here from having to agree on a shared
// mutable object, and it is what lets save/load flows (steps 01.8 and 01.9)
// decide what to do with a failure instead of discovering it too late.
//
// Every operation reports what happened. Nothing here reports success it did
// not achieve: state changes only after the store confirms the write, so a
// quota or blocked failure leaves the in-memory list exactly as it was on disk.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  addLibraryRecord,
  deleteLibraryRecord,
  editLibraryRecordMetadata,
  overwriteLibraryRecord,
  type LibraryMutationFailure,
  type LibraryRecordDraft,
} from '@/packages/music-core/src/library-mutations';
import {
  sortLibraryRecords,
  type LibraryCategorySnapshot,
  type LibraryRecord,
  type LibraryResourceType,
} from '@/packages/music-core/src/library-record';
import {
  isLibrarySideDirty,
  type HarmonySnapshot,
  type LibrarySnapshot,
  type RhythmSnapshot,
} from '@/packages/music-core/src/library-snapshot';
import {
  libraryStore,
  type LibraryStore,
  type LibraryStoreFailure,
} from '@/packages/storage/src/library-store';

/**
 * `unsupported` is its own status rather than an empty list: an empty list
 * claims "you have nothing saved", which on native would be false.
 */
export type LibraryStatus = 'loading' | 'ready' | 'unsupported' | 'failed';

export interface LibraryFailure {
  reason: LibraryStoreFailure;
  message: string;
}

/** Store failures and pure-transition refusals, kept distinguishable. */
export type LibraryWriteFailure = LibraryStoreFailure | LibraryMutationFailure;

export type LibraryWriteResult =
  | { ok: true; record: LibraryRecord }
  | { ok: false; reason: LibraryWriteFailure; message: string; discarded?: number };

export type LibraryDeleteResult =
  | { ok: true }
  | { ok: false; reason: LibraryWriteFailure; message: string; discarded?: number };

export type LibraryResetResult =
  { ok: true } | { ok: false; reason: LibraryStoreFailure; message: string };

export interface LibrarySaveMetadata {
  name: string;
  category: LibraryCategorySnapshot;
}

/**
 * Type and snapshot travel together so a rhythm snapshot can never be stored
 * under a harmony record, which validation would only catch after the fact.
 */
export type LibrarySaveInput = LibrarySaveMetadata &
  ({ type: 'harmony'; snapshot: HarmonySnapshot } | { type: 'rhythm'; snapshot: RhythmSnapshot });

export interface LibrarySideState {
  /** The record this side was loaded from, or null for unsaved content. */
  loadedId: string | null;
  /** The state at load/save time; dirty is computed against it, never flagged. */
  baseline: LibrarySnapshot | null;
}

export interface LibraryController {
  status: LibraryStatus;
  failure: LibraryFailure | null;
  records: readonly LibraryRecord[];
  /** Records the codec had to drop on read, aggregated for one notice. */
  skipped: number;
  harmony: LibrarySideState;
  rhythm: LibrarySideState;
  isDirty(type: LibraryResourceType, current: LibrarySnapshot): boolean;
  saveNew(input: LibrarySaveInput): Promise<LibraryWriteResult>;
  overwrite(id: string, input: LibrarySaveInput): Promise<LibraryWriteResult>;
  updateMetadata(id: string, metadata: LibrarySaveMetadata): Promise<LibraryWriteResult>;
  remove(id: string): Promise<LibraryDeleteResult>;
  markLoaded(record: LibraryRecord): void;
  clearLoaded(type: LibraryResourceType): void;
  resetStore(): Promise<LibraryResetResult>;
  /**
   * Call only after the user has answered a question naming what a save
   * destroys. It unblocks the write that was refused with `would-discard`; the
   * caller is expected to retry that same write immediately (ADR 0037).
   */
  acknowledgeUnreadableLoss(): void;
}

const EMPTY_SIDE: LibrarySideState = { loadedId: null, baseline: null };

/**
 * `crypto.randomUUID` is secure-context only and the dev build is served over
 * plain http on a LAN address, where it is undefined; `getRandomValues` is not
 * so restricted. The final fallback is weak but never reached in a browser, and
 * the timestamp prefix keeps ids ordered and distinct even then.
 */
function randomToken(): string {
  const source = globalThis.crypto;
  if (source !== undefined && typeof source.getRandomValues === 'function') {
    const bytes = source.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(16).slice(2, 18).padEnd(16, '0');
}

function createRecordId(now: number): string {
  return `${now.toString(36)}-${randomToken()}`;
}

/** A record's own musical content is exactly the baseline for its side. */
function baselineOf(record: LibraryRecord): LibrarySnapshot {
  const payload = record.payload;
  // Narrowed on the payload shape rather than asserted: the two snapshot kinds
  // are distinguished by their payload, and a cast here would happily build a
  // harmony snapshot around rhythm layers.
  return 'entries' in payload ? { bpm: record.bpm, payload } : { bpm: record.bpm, payload };
}

/** The transitions report a reason; the wording the user sees belongs here. */
function messageFor(reason: LibraryMutationFailure): string {
  if (reason === 'cap-reached') {
    return 'The library is full. Delete a resource before saving another.';
  }
  if (reason === 'missing') return 'That resource no longer exists.';
  return 'The name or category is not valid.';
}

function draftOf(input: LibrarySaveInput): LibraryRecordDraft {
  return {
    type: input.type,
    name: input.name,
    category: input.category,
    bpm: input.snapshot.bpm,
    payload: input.snapshot.payload,
  };
}

export function useLibrary(store: LibraryStore = libraryStore): LibraryController {
  const [status, setStatus] = useState<LibraryStatus>('loading');
  const [failure, setFailure] = useState<LibraryFailure | null>(null);
  const [records, setRecords] = useState<readonly LibraryRecord[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [harmony, setHarmony] = useState<LibrarySideState>(EMPTY_SIDE);
  const [rhythm, setRhythm] = useState<LibrarySideState>(EMPTY_SIDE);

  // Writes read the current list to build the next one; a ref keeps that from
  // capturing a stale array in callbacks the UI holds across renders.
  const recordsRef = useRef<readonly LibraryRecord[]>(records);
  recordsRef.current = records;

  useEffect(() => {
    let active = true;
    void store.read().then((result) => {
      if (!active) return;
      if (result.ok) {
        setRecords(sortLibraryRecords(result.value.records));
        setSkipped(result.value.skipped);
        setStatus('ready');
        setFailure(null);
        return;
      }
      setStatus(result.reason === 'unsupported' ? 'unsupported' : 'failed');
      setFailure({ reason: result.reason, message: result.message });
    });
    return () => {
      active = false;
    };
  }, [store]);

  const setSide = useCallback((type: LibraryResourceType, next: LibrarySideState): void => {
    if (type === 'harmony') setHarmony(next);
    else setRhythm(next);
  }, []);

  /** Persists first; in-memory state follows only a confirmed write. */
  const commit = useCallback(
    async (next: readonly LibraryRecord[]): Promise<LibraryDeleteResult> => {
      const sorted = sortLibraryRecords(next);
      const result = await store.write(sorted);
      if (!result.ok) {
        // Spread rather than assigned: under `exactOptionalPropertyTypes` an
        // explicit `undefined` is not the same as an absent property.
        return {
          ok: false,
          reason: result.reason,
          message: result.message,
          ...(result.discarded === undefined ? {} : { discarded: result.discarded }),
        };
      }
      setRecords(sorted);
      // The entries the codec could not read are gone from the document now, so
      // the load-time notice would be describing a library that no longer
      // exists. Nothing is claimed to have been recovered — they were lost, and
      // the user was asked first.
      if (store.unreadableEntryCount() === 0) setSkipped(0);
      return { ok: true };
    },
    [store],
  );

  const saveNew = useCallback(
    async (input: LibrarySaveInput): Promise<LibraryWriteResult> => {
      const now = Date.now();
      const next = addLibraryRecord(recordsRef.current, draftOf(input), createRecordId(now), now);
      if (!next.ok) return { ok: false, reason: next.reason, message: messageFor(next.reason) };
      const written = await commit(next.records);
      if (!written.ok) return written;
      setSide(input.type, { loadedId: next.record.id, baseline: baselineOf(next.record) });
      return { ok: true, record: next.record };
    },
    [commit, setSide],
  );

  const overwrite = useCallback(
    async (id: string, input: LibrarySaveInput): Promise<LibraryWriteResult> => {
      const next = overwriteLibraryRecord(recordsRef.current, id, draftOf(input), Date.now());
      if (!next.ok) return { ok: false, reason: next.reason, message: messageFor(next.reason) };
      const written = await commit(next.records);
      if (!written.ok) return written;
      setSide(next.record.type, {
        loadedId: next.record.id,
        baseline: baselineOf(next.record),
      });
      return { ok: true, record: next.record };
    },
    [commit, setSide],
  );

  const updateMetadata = useCallback(
    async (id: string, metadata: LibrarySaveMetadata): Promise<LibraryWriteResult> => {
      const next = editLibraryRecordMetadata(recordsRef.current, id, metadata, Date.now());
      if (!next.ok) return { ok: false, reason: next.reason, message: messageFor(next.reason) };
      const written = await commit(next.records);
      if (!written.ok) return written;
      // Baselines are musical content, which a metadata edit does not touch, so
      // a loaded side keeps both its id and its dirty state across a rename.
      return { ok: true, record: next.record };
    },
    [commit],
  );

  const remove = useCallback(
    async (id: string): Promise<LibraryDeleteResult> => {
      const next = deleteLibraryRecord(recordsRef.current, id);
      if (!next.ok) return { ok: false, reason: next.reason, message: messageFor(next.reason) };
      const written = await commit(next.records);
      if (!written.ok) return written;
      // Deleting the loaded resource removes it from the library only: the
      // content stays in the editor and the side becomes unsaved (§7, V-07).
      setHarmony((side) => (side.loadedId === id ? EMPTY_SIDE : side));
      setRhythm((side) => (side.loadedId === id ? EMPTY_SIDE : side));
      return { ok: true };
    },
    [commit],
  );

  const markLoaded = useCallback(
    (record: LibraryRecord): void => {
      setSide(record.type, { loadedId: record.id, baseline: baselineOf(record) });
    },
    [setSide],
  );

  const clearLoaded = useCallback(
    (type: LibraryResourceType): void => {
      setSide(type, EMPTY_SIDE);
    },
    [setSide],
  );

  const resetStore = useCallback(async (): Promise<LibraryResetResult> => {
    const result = await store.reset();
    if (!result.ok) {
      return { ok: false, reason: result.reason, message: result.message };
    }
    setRecords([]);
    setSkipped(0);
    setStatus('ready');
    setFailure(null);
    setHarmony(EMPTY_SIDE);
    setRhythm(EMPTY_SIDE);
    return { ok: true };
  }, [store]);

  const acknowledgeUnreadableLoss = useCallback((): void => {
    store.acknowledgeUnreadableLoss();
  }, [store]);

  const isDirty = useCallback(
    (type: LibraryResourceType, current: LibrarySnapshot): boolean =>
      isLibrarySideDirty(current, type === 'harmony' ? harmony.baseline : rhythm.baseline),
    [harmony.baseline, rhythm.baseline],
  );

  return useMemo(
    () => ({
      status,
      failure,
      records,
      skipped,
      harmony,
      rhythm,
      isDirty,
      saveNew,
      overwrite,
      updateMetadata,
      remove,
      markLoaded,
      clearLoaded,
      resetStore,
      acknowledgeUnreadableLoss,
    }),
    [
      status,
      failure,
      records,
      skipped,
      harmony,
      rhythm,
      isDirty,
      saveNew,
      overwrite,
      updateMetadata,
      remove,
      markLoaded,
      clearLoaded,
      resetStore,
      acknowledgeUnreadableLoss,
    ],
  );
}
