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
  | 'unknown';

export type LibraryStoreResult<T> =
  { ok: true; value: T } | { ok: false; reason: LibraryStoreFailure; message: string };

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
}

export const LIBRARY_STORAGE_KEY = 'orbifold-play:library:v1';
