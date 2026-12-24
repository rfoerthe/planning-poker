import { defineConfig } from 'vitest/config';

/**
 * Tests that need the Firestore emulator. Kept apart from the unit tests, which
 * mock Firestore and run without Java. Start them with `pnpm test:rules`.
 */
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.{ts,mjs}'],
    environment: 'node',
    globals: true,
    // The files share one emulator.
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      VITE_FB_API_KEY: 'demo',
      VITE_FB_AUTH_DOMAIN: 'demo',
      VITE_FB_PROJECT_ID: 'demo-planning-poker',
      VITE_FB_APP_ID: 'demo',
    },
  },
});
