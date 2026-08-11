// SPDX-License-Identifier: AGPL-3.0-only
// Web/PWA library store, backed by `localStorage` with zero new dependencies
// (ADR 0036 §4).
//
// Unlike `sensitivity-store.web.ts`, this store is NOT best-effort. A dropped
// scalar preference costs the user a slider nudge; a dropped resource costs
// them work they believed was saved. Every failure is therefore returned as a
// typed result for the UI to surface (ADR 0036 §7), never swallowed.
import {
  acknowledgeUnreadableEntries,
  describeUnreadableLoss,
  forgetUnreadableEntries,
  NO_UNREADABLE_ENTRIES,
  observeDecodedDocument,
  unreadableEntriesBlockWrite,
  type UnreadableEntryState,
} from '@/packages/music-core/src/library-loss';
import {
  decodeLibraryDocument,
  encodeLibraryDocument,
  type LibraryRecord,
} from '@/packages/music-core/src/library-record';

import {
  LIBRARY_STORAGE_KEY,
  type LibraryReadValue,
  type LibraryStore,
  type LibraryStoreResult,
} from './library-store-types';

export * from './library-store-types';

/**
 * Resolving per call, not once at module load: `localStorage` access itself can
 * throw (blocked origins, some private modes), and availability can differ
 * between the first render and a later user action.
 */
function resolveStorage(): Storage | null {
  try {
    const candidate = (globalThis as { localStorage?: Storage }).localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}

const BLOCKED_MESSAGE =
  'Browser storage is unavailable, so the library cannot be read or saved. Private browsing or blocked site data is the usual cause.';

function isQuotaError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    // Safari reports code 22, Firefox 1014, both with their own names.
    return (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22 ||
      error.code === 1014
    );
  }
  if (error instanceof Error) {
    return /quota|exceeded/i.test(`${error.name} ${error.message}`);
  }
  return false;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createLibraryStore(): LibraryStore {
  /**
   * Set when a document is present but unparseable. While true, writes are
   * refused so a corrupt library is never silently replaced by whatever the
   * session happens to hold. Only `reset()` clears it, and only after the user
   * confirms (ADR 0036 §7).
   */
  let readFailed = false;
  /**
   * Refusing to write before a successful read closes the other overwrite path:
   * a save issued before load completes would otherwise persist an empty or
   * partial library over real stored data.
   */
  let readSucceeded = false;
  /**
   * Entries the last read could not decode, and whether the user has agreed to
   * lose them. `write()` re-encodes only the records the app holds, so the
   * first write after a partial read is what destroys them (ADR 0037).
   */
  let unreadable: UnreadableEntryState = NO_UNREADABLE_ENTRIES;

  function persist(storage: Storage, records: readonly LibraryRecord[]): LibraryStoreResult<void> {
    let serialized: string;
    try {
      serialized = JSON.stringify(encodeLibraryDocument(records));
    } catch (error) {
      return { ok: false, reason: 'unknown', message: describeError(error) };
    }

    try {
      storage.setItem(LIBRARY_STORAGE_KEY, serialized);
    } catch (error) {
      if (isQuotaError(error)) {
        return {
          ok: false,
          reason: 'quota',
          message: 'Browser storage is full, so this resource was not saved.',
        };
      }
      return { ok: false, reason: 'unknown', message: describeError(error) };
    }

    // The document on disk is now exactly what was just encoded, so whatever it
    // used to hold and this build could not read is gone. Both callers agree on
    // that: a write the user consented to, and a reset that destroys everything.
    unreadable = forgetUnreadableEntries();
    return { ok: true, value: undefined };
  }

  return {
    async read(): Promise<LibraryStoreResult<LibraryReadValue>> {
      const storage = resolveStorage();
      if (storage === null) {
        // Blocked is not corrupt: nothing was found to be damaged, so the
        // read-failed write block stays off.
        return { ok: false, reason: 'blocked', message: BLOCKED_MESSAGE };
      }

      let raw: string | null;
      try {
        raw = storage.getItem(LIBRARY_STORAGE_KEY);
      } catch (error) {
        return { ok: false, reason: 'blocked', message: describeError(error) };
      }

      if (raw === null) {
        // No document yet is an empty library, not a failure.
        readFailed = false;
        readSucceeded = true;
        unreadable = NO_UNREADABLE_ENTRIES;
        return { ok: true, value: { records: [], skipped: 0 } };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        readFailed = true;
        return {
          ok: false,
          reason: 'unreadable',
          message:
            'The stored library could not be read. Saving is paused to avoid overwriting it.',
        };
      }

      const decoded = decodeLibraryDocument(parsed);
      if (!decoded.ok) {
        readFailed = true;
        return { ok: false, reason: 'unreadable', message: decoded.message };
      }

      readFailed = false;
      readSucceeded = true;
      // A fresh read revokes any earlier consent: it was given for a loss the
      // user was actually shown, and this may be a different document.
      unreadable = observeDecodedDocument(decoded.skipped);
      return { ok: true, value: { records: decoded.records, skipped: decoded.skipped } };
    },

    async write(records: readonly LibraryRecord[]): Promise<LibraryStoreResult<void>> {
      if (readFailed) {
        return {
          ok: false,
          reason: 'unreadable',
          message:
            'The stored library could not be read, so saving is paused. Reset the library to start over.',
        };
      }
      if (!readSucceeded) {
        return {
          ok: false,
          reason: 'unreadable',
          message: 'The library has not finished loading, so saving is not available yet.',
        };
      }

      // Checked before touching storage: the answer does not depend on whether
      // this particular write would have succeeded, and asking the user to
      // confirm a loss only to then fail on quota would be the wrong order.
      if (unreadableEntriesBlockWrite(unreadable)) {
        return {
          ok: false,
          reason: 'would-discard',
          message: describeUnreadableLoss(unreadable.count),
          discarded: unreadable.count,
        };
      }

      const storage = resolveStorage();
      if (storage === null) {
        return { ok: false, reason: 'blocked', message: BLOCKED_MESSAGE };
      }

      return persist(storage, records);
    },

    async reset(): Promise<LibraryStoreResult<void>> {
      const storage = resolveStorage();
      if (storage === null) {
        return { ok: false, reason: 'blocked', message: BLOCKED_MESSAGE };
      }

      // The one path allowed to overwrite an unreadable document, because the
      // user has been told in so many words what it destroys.
      const result = persist(storage, []);
      if (result.ok) {
        readFailed = false;
        readSucceeded = true;
      }
      return result;
    },

    isReadFailed(): boolean {
      return readFailed;
    },

    unreadableEntryCount(): number {
      return unreadable.count;
    },

    acknowledgeUnreadableLoss(): void {
      unreadable = acknowledgeUnreadableEntries(unreadable);
    },
  };
}

export const libraryStore: LibraryStore = createLibraryStore();
