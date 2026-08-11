// SPDX-License-Identifier: AGPL-3.0-only
// Shared contract for the library store's platform adapters (ADR 0036 §6).
// Imported by both the web and native variants, so neither depends on the
// other and the base re-export stays a one-liner.
import type { LibraryRecord } from '@/packages/music-core/src/library-record';

export type LibraryStoreFailure =
  /** Native build — no persistence exists here, and none is faked. */
  | 'unsupported'
  /** localStorage unavailable: private mode, disabled storage, blocked origin. */
  | 'blocked'
  /** Write rejected for space. */
  | 'quota'
  /** A document is present but not parseable; writes are blocked until reset. */
  | 'unreadable'
  /**
   * The document holds entries this build cannot read, and this write would
   * drop them. Refused once, with a count, so the loss is announced at the
   * moment it happens rather than discovered later (ADR 0037).
   */
  | 'would-discard'
  | 'unknown';

export type LibraryStoreResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      reason: LibraryStoreFailure;
      message: string;
      /**
       * Set only on `would-discard`: how many unreadable entries are at stake,
       * so the caller can word its own question instead of parsing `message`.
       */
      discarded?: number;
    };

export interface LibraryReadValue {
  records: readonly LibraryRecord[];
  /** Individually invalid records that were skipped, for the aggregate notice. */
  skipped: number;
}

export interface LibraryStore {
  read(): Promise<LibraryStoreResult<LibraryReadValue>>;
  write(records: readonly LibraryRecord[]): Promise<LibraryStoreResult<void>>;
  /**
   * Destroys an unreadable document and clears the write block. The ONLY path
   * that overwrites an unreadable document, and callable solely after the user
   * confirms a dialog naming what it destroys (ADR 0036 §7).
   */
  reset(): Promise<LibraryStoreResult<void>>;
  /** True while a parse failure is blocking writes. */
  isReadFailed(): boolean;
  /**
   * Unreadable entries the stored document still holds and the next write would
   * drop. Zero once they have been written away, or when there were none.
   */
  unreadableEntryCount(): number;
  /**
   * Records that the user has been told what the next write costs. Callable
   * only after they have seen the count and chosen to continue; it unblocks
   * exactly one document's worth of loss, and a fresh read revokes it.
   */
  acknowledgeUnreadableLoss(): void;
}

export const LIBRARY_STORAGE_KEY = 'orbifold-play:library:v1';
