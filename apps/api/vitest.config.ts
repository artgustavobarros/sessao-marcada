import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const rootDir = process.cwd();
const srcDir = resolve(rootDir, "src");

export default defineConfig({
  resolve: {
    alias: {
      "@": srcDir,
    },
  },
  test: {
    globals: true,
    environment: "node",
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      include: ["src/**/*.ts"],
      exclude: ["src/main.ts"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          root: rootDir,
          include: ["tests/unit/**/*.spec.ts"],
          exclude: ["dist/**", "api/**", "node_modules/**"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          root: rootDir,
          include: ["tests/integration/**/*.integration.spec.ts"],
          exclude: ["dist/**", "api/**", "node_modules/**"],
          globalSetup: ["./tests/global-setup.ts"],
          setupFiles: ["./vitest.setup-env.ts"],
          testTimeout: 30_000,
          maxWorkers: 1,
        },
      },
      {
        extends: true,
        test: {
          name: "e2e",
          root: rootDir,
          include: ["tests/e2e/**/*.e2e.spec.ts"],
          exclude: ["dist/**", "api/**", "node_modules/**"],
          globalSetup: ["./tests/global-setup.ts"],
          setupFiles: ["./vitest.setup-env.ts"],
          testTimeout: 30_000,
          maxWorkers: 1,
        },
      },
    ],
  },
});
