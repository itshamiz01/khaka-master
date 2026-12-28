import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Item 30. Tests run against the pure parts of the app — validators, formatters,
 * pagination, the logger's redaction, and the retry policy — because those are
 * the places where a wrong answer is silent and expensive. Anything that needs a
 * database is covered by `scripts/validate-schema.py` (schema) and
 * `scripts/smoke.mjs` (a running deployment), not pretended at here.
 */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    reporters: "default",
  },
});
