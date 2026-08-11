// SPDX-License-Identifier: AGPL-3.0-only
// Metro substitutes `library-store.web.ts` on web; this base re-export is what
// native resolves to. Matches the `sensitivity-store.ts` convention.
export * from './library-store.native';
