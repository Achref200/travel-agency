import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));
const stub = fileURLToPath(new URL("./tests/stubs/empty.ts", import.meta.url));

const resolve = {
  alias: [
    { find: /^@\//, replacement: `${src}/` },
    // `server-only` throws outside the react-server condition. Tests run
    // server modules directly in Node, so swap it for an empty module.
    { find: /^server-only$/, replacement: stub },
  ],
};

/** Never let a test reach a real mail or WhatsApp API. */
const offline = { RESEND_API_KEY: "", WHATSAPP_ACCESS_TOKEN: "", NODE_ENV: "test" as const };

export default defineConfig({
  test: {
    restoreMocks: true,
    projects: [
      {
        resolve,
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
          env: { ...offline, DATABASE_URL: "" },
        },
      },
      {
        resolve,
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/integration/global-setup.ts"],
          // One database, so files run one after another in a single worker.
          fileParallelism: false,
          pool: "forks",
          poolOptions: { forks: { singleFork: true } },
          testTimeout: 30_000,
          hookTimeout: 60_000,
          env: {
            ...offline,
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? "mysql://root:localdev@127.0.0.1:3307/marwen_test",
            VOUCHER_SECRET: "test-voucher-secret-0123456789abcdef",
            NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
          },
        },
      },
    ],
  },
});
