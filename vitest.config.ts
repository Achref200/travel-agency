import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${src}/` },
      // `server-only` throws outside the react-server condition. Tests run
      // server modules directly in Node, so swap it for an empty module.
      {
        find: /^server-only$/,
        replacement: fileURLToPath(new URL("./tests/stubs/empty.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tests must never reach a real database or third-party API.
    env: { DATABASE_URL: "", RESEND_API_KEY: "", WHATSAPP_ACCESS_TOKEN: "" },
    restoreMocks: true,
  },
});
