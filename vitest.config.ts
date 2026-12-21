import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The export check and the generated-code tests read the compiled node modules.
    globalSetup: './test/support/build-nodes.ts',
  },
});
