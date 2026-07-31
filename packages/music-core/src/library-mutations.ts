// SPDX-License-Identifier: AGPL-3.0-only
// Pure record-list transitions behind save, save-as-new, overwrite, edit
// metadata, and delete (play-library Phase 01, inventory §7).
//
// These live here rather than inside the React hook because the rules they
// encode are the ones that quietly lose user data when they are wrong:
// preserving `createdAt` across an overwrite, refusing a save at the cap
// instead of evicting, and never letting a metadata edit touch the payload.
// Ids and timestamps are parameters, as in library-record.ts, so every path is
// deterministic and testable without a DOM.
import {
  canAddRecordOfType,
  sortLibraryRecords,
  validateLibraryRecord,
  type LibraryCategorySnapshot,
  type LibraryRecord,
  type LibraryResourceType,
  type HarmonyPayloadV1,
  type RhythmPayloadV1,
} from './library-record';

export interface LibraryRecordDraft {
  type: LibraryResourceType;
  name: string;
  category: LibraryCategorySnapshot;
  bpm: number;
  payload: HarmonyPayloadV1 | RhythmPayloadV1;
}

export interface LibraryMetadataDraft {
  name: string;
  category: LibraryCategorySnapshot;
}

/**
 * `invalid` means the draft's own fields failed validation — a blank or
 * over-long name, an unknown color token, a payload that does not match the
 * declared type. `missing` means the target id is no longer in the list.
 */
export type LibraryMutationFailure = 'cap-reached' | 'invalid' | 'missing';

export type LibraryMutationResult =
  | { ok: true; records: readonly LibraryRecord[]; record: LibraryRecord }
  | { ok: false; reason: LibraryMutationFailure };

export type LibraryDeleteMutationResult =
  | { ok: true; records: readonly LibraryRecord[]; record: LibraryRecord }
  | { ok: false; reason: 'missing' };

function buildRecord(
  draft: LibraryRecordDraft,
  id: string,
  createdAt: number,
  updatedAt: number,
): LibraryRecord | null {
  return validateLibraryRecord({
    id,
    type: draft.type,
    name: draft.name,
    category: draft.category,
    createdAt,
    updatedAt,
    bpm: draft.bpm,
    payload: draft.payload,
  });
}

function find(
  records: readonly LibraryRecord[],
  id: string,
): { record: LibraryRecord; index: number } | null {
  const index = records.findIndex((record) => record.id === id);
  const record = records[index];
  if (index < 0 || record === undefined) return null;
  return { record, index };
}

/**
 * Adds a new resource. Refuses at the per-type cap instead of evicting: the
 * user chooses what to delete, the library never chooses for them (§4.4).
 */
export function addLibraryRecord(
  records: readonly LibraryRecord[],
  draft: LibraryRecordDraft,
  id: string,
  now: number,
): LibraryMutationResult {
  if (!canAddRecordOfType(records, draft.type)) return { ok: false, reason: 'cap-reached' };
  if (records.some((record) => record.id === id)) return { ok: false, reason: 'invalid' };
  const record = buildRecord(draft, id, now, now);
  if (record === null) return { ok: false, reason: 'invalid' };
  return { ok: true, records: sortLibraryRecords([...records, record]), record };
}

/**
 * Replaces payload and metadata on an existing id. `createdAt` is the
 * resource's history and survives; only `updatedAt` moves. The cap is not
 * consulted — an overwrite does not add a resource.
 */
export function overwriteLibraryRecord(
  records: readonly LibraryRecord[],
  id: string,
  draft: LibraryRecordDraft,
  now: number,
): LibraryMutationResult {
  const found = find(records, id);
  if (found === null) return { ok: false, reason: 'missing' };
  // Changing a saved harmony into a rhythm would silently break the side that
  // has it loaded; overwriting is for content, not for identity.
  if (found.record.type !== draft.type) return { ok: false, reason: 'invalid' };
  const record = buildRecord(draft, found.record.id, found.record.createdAt, now);
  if (record === null) return { ok: false, reason: 'invalid' };
  return {
    ok: true,
    records: sortLibraryRecords(records.map((item) => (item.id === id ? record : item))),
    record,
  };
}

/**
 * Edits name, category name, and category color only. The payload, the BPM,
 * and `createdAt` are carried over untouched, so renaming a resource can never
 * change what it sounds like (§7).
 */
export function editLibraryRecordMetadata(
  records: readonly LibraryRecord[],
  id: string,
  metadata: LibraryMetadataDraft,
  now: number,
): LibraryMutationResult {
  const found = find(records, id);
  if (found === null) return { ok: false, reason: 'missing' };
  const record = validateLibraryRecord({
    ...found.record,
    name: metadata.name,
    category: metadata.category,
    updatedAt: now,
  });
  if (record === null) return { ok: false, reason: 'invalid' };
  return {
    ok: true,
    records: sortLibraryRecords(records.map((item) => (item.id === id ? record : item))),
    record,
  };
}

/** Returns the removed record so the caller can tell which side lost its id. */
export function deleteLibraryRecord(
  records: readonly LibraryRecord[],
  id: string,
): LibraryDeleteMutationResult {
  const found = find(records, id);
  if (found === null) return { ok: false, reason: 'missing' };
  return {
    ok: true,
    records: records.filter((record) => record.id !== id),
    record: found.record,
  };
}
