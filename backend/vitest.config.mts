import { defineConfig } from "vitest/config";
import { config } from "dotenv";

// Tests use their own database (.env.test locally, env vars in CI).
config({ path: ".env.test", quiet: true });

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    setupFiles: ["test/setup.ts"],
    // All files share one database, so run them one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
