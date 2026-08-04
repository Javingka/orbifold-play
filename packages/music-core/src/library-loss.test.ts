// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';

import {
  acknowledgeUnreadableEntries,
  describeUnreadableLoss,
  forgetUnreadableEntries,
  NO_UNREADABLE_ENTRIES,
  observeDecodedDocument,
  unreadableEntriesBlockWrite,
} from './library-loss';

describe('observeDecodedDocument', () => {
  it('reports nothing to lose when the document decoded cleanly', () => {
    expect(observeDecodedDocument(0)).toEqual(NO_UNREADABLE_ENTRIES);
  });

  it('carries the count when entries were skipped', () => {
    expect(observeDecodedDocument(4)).toEqual({ count: 4, acknowledged: false });
  });

  it('treats a negative or fractional count as nothing, rather than trusting it', () => {
    expect(observeDecodedDocument(-1)).toEqual(NO_UNREADABLE_ENTRIES);
    expect(observeDecodedDocument(1.5)).toEqual(NO_UNREADABLE_ENTRIES);
    expect(observeDecodedDocument(Number.NaN)).toEqual(NO_UNREADABLE_ENTRIES);
  });
});

describe('unreadableEntriesBlockWrite', () => {
  it('blocks a write while unacknowledged entries are at stake', () => {
    expect(unreadableEntriesBlockWrite(observeDecodedDocument(4))).toBe(true);
  });

  it('allows the write once the loss has been acknowledged', () => {
    const state = acknowledgeUnreadableEntries(observeDecodedDocument(4));
    expect(state).toEqual({ count: 4, acknowledged: true });
    expect(unreadableEntriesBlockWrite(state)).toBe(false);
  });

  it('never blocks when there is nothing unreadable', () => {
    expect(unreadableEntriesBlockWrite(NO_UNREADABLE_ENTRIES)).toBe(false);
    expect(unreadableEntriesBlockWrite(acknowledgeUnreadableEntries(NO_UNREADABLE_ENTRIES))).toBe(
      false,
    );
  });
});

describe('consent is scoped to one document', () => {
  it('is revoked by a fresh read, because the document may have changed', () => {
    const acknowledged = acknowledgeUnreadableEntries(observeDecodedDocument(4));
    const reread = observeDecodedDocument(4);
    expect(acknowledged.acknowledged).toBe(true);
    expect(reread.acknowledged).toBe(false);
    expect(unreadableEntriesBlockWrite(reread)).toBe(true);
  });

  it('cannot be granted for a document with nothing to lose', () => {
    expect(acknowledgeUnreadableEntries(NO_UNREADABLE_ENTRIES)).toEqual(NO_UNREADABLE_ENTRIES);
  });

  it('is spent by the write: after it lands there is nothing left to warn about', () => {
    expect(forgetUnreadableEntries()).toEqual(NO_UNREADABLE_ENTRIES);
    expect(unreadableEntriesBlockWrite(forgetUnreadableEntries())).toBe(false);
  });
});

describe('describeUnreadableLoss', () => {
  it('says what is lost and what survives, in the plural', () => {
    expect(describeUnreadableLoss(4)).toBe(
      '4 saved items in your library could not be read, and saving now removes them from this device for good. Everything you can see stays.',
    );
  });

  it('agrees with itself in the singular', () => {
    expect(describeUnreadableLoss(1)).toBe(
      '1 saved item in your library could not be read, and saving now removes it from this device for good. Everything you can see stays.',
    );
  });

  it('says nothing when there is nothing to say', () => {
    expect(describeUnreadableLoss(0)).toBe('');
  });
});
