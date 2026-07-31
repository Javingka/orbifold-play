// SPDX-License-Identifier: AGPL-3.0-only
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Mirrors the `@/*` -> `./*` path in tsconfig.json, which Metro already
    // honors at runtime. Without it, a test cannot import a module that crosses
    // packages the way the app does (packages/storage -> packages/music-core).
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, ''),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts'],
  },
});
