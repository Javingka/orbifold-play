// SPDX-License-Identifier: AGPL-3.0-only
// Native library store: there is no persistence on this platform, and none is
// faked (ADR 0036 §5).
//
// This adapter holds NO state. An in-memory map would report success, list the
// records back within the session, and lose everything on relaunch with no
// warning — the single worst outcome for a feature whose entire promise is
// "your work is still here". Every call returns `unsupported` so the UI can
// present the library as unavailable instead of lying about a save.
import {
  type LibraryReadValue,
  type LibraryStore,
  type LibraryStoreResult,
} from './library-store-types';

export * from './library-store-types';

const UNSUPPORTED_MESSAGE =
  'Saving is not available in this build. The library is web-only for now.';

function unsupported<T>(): LibraryStoreResult<T> {
  return { ok: false, reason: 'unsupported', message: UNSUPPORTED_MESSAGE };
}

export function createLibraryStore(): LibraryStore {
  return {
    async read(): Promise<LibraryStoreResult<LibraryReadValue>> {
      return unsupported();
    },
    async write(): Promise<LibraryStoreResult<void>> {
      return unsupported();
    },
    async reset(): Promise<LibraryStoreResult<void>> {
      return unsupported();
    },
    isReadFailed(): boolean {
      // Nothing was ever read, so nothing is blocking a write that cannot
      // happen anyway. The `unsupported` result is the whole story here.
      return false;
    },
    unreadableEntryCount(): number {
      // No document was read, so there are no unreadable entries to lose. The
      // zero is the truth here, not a placeholder.
      return 0;
    },
    acknowledgeUnreadableLoss(): void {
      // Nothing to acknowledge, and nothing to remember: this adapter holds no
      // state, deliberately.
    },
  };
}

export const libraryStore: LibraryStore = createLibraryStore();
