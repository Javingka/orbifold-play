// SPDX-License-Identifier: AGPL-3.0-only
// Pure codec, validation, and migration for saved library resources
// (play-library Phase 01, ADR 0036).
//
// Deliberately free of platform concerns: no storage, no Date.now(), no id
// generation. Timestamps and ids are parameters so every path is deterministic
// and unit-testable. packages/storage owns persistence; this module owns shape.
import { HARMONY_DURATION_STEPS, type HarmonyDuration } from './harmony-duration';
import type { TonnetzQuality } from './finite-tonnetz';
import { RHYTHM_SOUND_OPTIONS, type RhythmOrbitRole, type RhythmSoundId } from './rhythm-sounds';
import { SCALE_INTERVALS, type ScaleMode } from './scales';

export type LibraryResourceType = 'harmony' | 'rhythm';

// `graphite` replaces the originally proposed `orchid` after verification V-A
// (docs/play-library/handoffs/phase-01-verifications.md): the violet-to-pink
// arc already holds accent, iris, orchid and dominant, and the two reserved
// tonal colors there cannot move, so no saturated hue separated them well
// enough. Leaving the color wheel was the only real fix.
export const LIBRARY_CATEGORY_COLORS = [
  'ember',
  'lime',
  'fern',
  'sky',
  'iris',
  'graphite',
] as const;

export type LibraryCategoryColor = (typeof LIBRARY_CATEGORY_COLORS)[number];

export interface LibraryCategorySnapshot {
  name: string;
  colorToken: LibraryCategoryColor;
}

export interface HarmonyPayloadV1 {
  version: 1;
  /** Scale identity, not a SCALE_OPTIONS carousel id (ADR 0036 §2). */
  rootPc: number;
  mode: ScaleMode;
  entries: readonly {
    rootPc: number;
    quality: TonnetzQuality;
    duration: HarmonyDuration;
    muted: boolean;
  }[];
}

export interface RhythmPayloadV1 {
  version: 1;
  layers: readonly {
    role: RhythmOrbitRole;
    steps: readonly (0 | 1)[];
    soundId: RhythmSoundId;
  }[];
}

export interface LibraryRecord {
  id: string;
  type: LibraryResourceType;
  name: string;
  category: LibraryCategorySnapshot;
  createdAt: number;
  updatedAt: number;
  bpm: number;
  payload: HarmonyPayloadV1 | RhythmPayloadV1;
}

export interface LibraryDocumentV1 {
  version: 1;
  records: readonly LibraryRecord[];
}

export const LIBRARY_DOCUMENT_VERSION = 1;

/** Per resource type, not per document (inventory §4.4). */
export const MAX_RECORDS_PER_TYPE = 200;
export const MAX_RESOURCE_NAME_LENGTH = 80;
export const MAX_CATEGORY_NAME_LENGTH = 30;

/** Matches the widest range the capture dialogs allow (40..280). */
export const MIN_LIBRARY_BPM = 40;
export const MAX_LIBRARY_BPM = 280;

/** The UI uses 8..16 steps today; this is a sanity bound, not a UI limit. */
export const MAX_RHYTHM_STEPS = 64;

const RHYTHM_ROLES: readonly RhythmOrbitRole[] = ['pulse', 'click', 'air'];
const TONNETZ_QUALITIES: readonly TonnetzQuality[] = ['maj', 'min'];

export type LibraryDecodeResult =
  | { ok: true; records: readonly LibraryRecord[]; skipped: number }
  | { ok: false; reason: 'unreadable'; message: string };

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isPositiveTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isPitchClass(value: unknown): boolean {
  return isFiniteInteger(value) && value >= 0 && value <= 11;
}

function isScaleMode(value: unknown): value is ScaleMode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SCALE_INTERVALS, value);
}

function isRhythmSoundId(value: unknown): value is RhythmSoundId {
  return typeof value === 'string' && RHYTHM_SOUND_OPTIONS.some((option) => option.id === value);
}

function isHarmonyDurationValue(value: unknown): value is HarmonyDuration {
  return typeof value === 'number' && HARMONY_DURATION_STEPS.some((step) => step === value);
}

function isCategoryColor(value: unknown): value is LibraryCategoryColor {
  return typeof value === 'string' && LIBRARY_CATEGORY_COLORS.some((token) => token === value);
}

/**
 * Trimmed, non-empty, within `max`. Returns null when invalid so callers can
 * distinguish "absent" from "present but unusable".
 */
export function normalizeName(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) return null;
  return trimmed;
}

export function isSupportedBpm(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MIN_LIBRARY_BPM &&
    value <= MAX_LIBRARY_BPM
  );
}

function validateCategory(value: unknown): LibraryCategorySnapshot | null {
  if (!isRecordObject(value)) return null;
  const name = normalizeName(value.name, MAX_CATEGORY_NAME_LENGTH);
  if (name === null) return null;
  if (!isCategoryColor(value.colorToken)) return null;
  return { name, colorToken: value.colorToken };
}

function validateHarmonyPayload(value: Record<string, unknown>): HarmonyPayloadV1 | null {
  if (value.version !== 1) return null;
  if (!isPitchClass(value.rootPc)) return null;
  if (!isScaleMode(value.mode)) return null;
  if (!Array.isArray(value.entries)) return null;

  const entries: HarmonyPayloadV1['entries'][number][] = [];
  for (const raw of value.entries) {
    if (!isRecordObject(raw)) return null;
    if (!isPitchClass(raw.rootPc)) return null;
    if (typeof raw.quality !== 'string') return null;
    const quality = TONNETZ_QUALITIES.find((candidate) => candidate === raw.quality);
    if (quality === undefined) return null;
    if (!isHarmonyDurationValue(raw.duration)) return null;
    if (typeof raw.muted !== 'boolean') return null;
    entries.push({
      rootPc: raw.rootPc as number,
      quality,
      duration: raw.duration,
      muted: raw.muted,
    });
  }

  return { version: 1, rootPc: value.rootPc as number, mode: value.mode, entries };
}

function validateRhythmPayload(value: Record<string, unknown>): RhythmPayloadV1 | null {
  if (value.version !== 1) return null;
  if (!Array.isArray(value.layers) || value.layers.length === 0) return null;

  const layers: RhythmPayloadV1['layers'][number][] = [];
  for (const raw of value.layers) {
    if (!isRecordObject(raw)) return null;
    if (typeof raw.role !== 'string') return null;
    const role = RHYTHM_ROLES.find((candidate) => candidate === raw.role);
    if (role === undefined) return null;
    if (!isRhythmSoundId(raw.soundId)) return null;
    if (!Array.isArray(raw.steps)) return null;
    if (raw.steps.length === 0 || raw.steps.length > MAX_RHYTHM_STEPS) return null;
    const steps: (0 | 1)[] = [];
    for (const step of raw.steps) {
      if (step !== 0 && step !== 1) return null;
      steps.push(step);
    }
    layers.push({ role, steps, soundId: raw.soundId });
  }

  // One layer per role; duplicates would silently shadow each other on load.
  const roles = new Set(layers.map((layer) => layer.role));
  if (roles.size !== layers.length) return null;

  return { version: 1, layers };
}

/** Validates one record. Returns null when the record must be skipped. */
export function validateLibraryRecord(value: unknown): LibraryRecord | null {
  if (!isRecordObject(value)) return null;

  if (typeof value.id !== 'string' || value.id.trim().length === 0) return null;
  if (value.type !== 'harmony' && value.type !== 'rhythm') return null;

  const name = normalizeName(value.name, MAX_RESOURCE_NAME_LENGTH);
  if (name === null) return null;

  const category = validateCategory(value.category);
  if (category === null) return null;

  if (!isPositiveTimestamp(value.createdAt)) return null;
  if (!isPositiveTimestamp(value.updatedAt)) return null;
  if (!isSupportedBpm(value.bpm)) return null;
  if (!isRecordObject(value.payload)) return null;

  const payload =
    value.type === 'harmony'
      ? validateHarmonyPayload(value.payload)
      : validateRhythmPayload(value.payload);
  if (payload === null) return null;

  return {
    id: value.id,
    type: value.type,
    name,
    category,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    bpm: value.bpm,
    payload,
  };
}

/** Most recently modified first; ties break on id for a stable order. */
export function sortLibraryRecords(records: readonly LibraryRecord[]): readonly LibraryRecord[] {
  return [...records].sort((left, right) => {
    if (right.updatedAt !== left.updatedAt) return right.updatedAt - left.updatedAt;
    return left.id.localeCompare(right.id);
  });
}

export function countRecordsOfType(
  records: readonly LibraryRecord[],
  type: LibraryResourceType,
): number {
  return records.filter((record) => record.type === type).length;
}

/**
 * Write-time capacity guard. The cap is deliberately NOT enforced on read:
 * dropping records while loading would be exactly the silent data loss the
 * design forbids (inventory §4.4 — "no silent eviction"). Over-cap documents
 * load in full and simply refuse further saves of that type.
 */
export function canAddRecordOfType(
  records: readonly LibraryRecord[],
  type: LibraryResourceType,
): boolean {
  return countRecordsOfType(records, type) < MAX_RECORDS_PER_TYPE;
}

export function encodeLibraryDocument(records: readonly LibraryRecord[]): LibraryDocumentV1 {
  return { version: LIBRARY_DOCUMENT_VERSION, records: sortLibraryRecords(records) };
}

/**
 * Migration chain. v1 is current, so the only path is identity; the shape
 * exists so a future v2 upgrades a stored v1 document instead of discarding it.
 * A *newer*-than-current version is deliberately not migrated downward — see
 * decodeLibraryDocument.
 */
function migrateToCurrent(version: number, raw: Record<string, unknown>): unknown[] | null {
  if (version === 1) return Array.isArray(raw.records) ? raw.records : null;
  return null;
}

/**
 * Decodes a parsed document.
 *
 * Two failure modes, deliberately different (inventory §5.2):
 *   - individually invalid records are skipped and counted, survivors load;
 *   - a wholly unreadable document fails, so the store can block writes rather
 *     than overwrite it as if it were empty.
 *
 * A version newer than this build's is treated as unreadable on purpose: an
 * older build must never clobber a newer build's library.
 */
export function decodeLibraryDocument(raw: unknown): LibraryDecodeResult {
  if (!isRecordObject(raw)) {
    return { ok: false, reason: 'unreadable', message: 'Library document is not an object.' };
  }
  if (!isFiniteInteger(raw.version) || raw.version < 1) {
    return { ok: false, reason: 'unreadable', message: 'Library document has no usable version.' };
  }
  if (raw.version > LIBRARY_DOCUMENT_VERSION) {
    return {
      ok: false,
      reason: 'unreadable',
      message: `Library was saved by a newer version (v${raw.version}).`,
    };
  }

  const rawRecords = migrateToCurrent(raw.version, raw);
  if (rawRecords === null) {
    return {
      ok: false,
      reason: 'unreadable',
      message: 'Library records are missing or malformed.',
    };
  }

  const records: LibraryRecord[] = [];
  let skipped = 0;
  const seenIds = new Set<string>();
  for (const candidate of rawRecords) {
    const record = validateLibraryRecord(candidate);
    // Duplicate ids would make delete/overwrite ambiguous; keep the first.
    if (record === null || seenIds.has(record.id)) {
      skipped += 1;
      continue;
    }
    seenIds.add(record.id);
    records.push(record);
  }

  return { ok: true, records: sortLibraryRecords(records), skipped };
}

export function createEmptyLibraryDocument(): LibraryDocumentV1 {
  return { version: LIBRARY_DOCUMENT_VERSION, records: [] };
}
