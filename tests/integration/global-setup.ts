import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

/**
 * Bring the test database up to date by running the real migration files
 * (`migrate deploy`, which never drops anything). The tests therefore also
 * prove the migrations produce the schema the code expects. Each test file
 * clears its own rows; the name guard keeps this away from any real database.
 */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "mysql://root:localdev@127.0.0.1:3307/marwen_test";
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith("_test")) {
    throw new Error(`Refusing to use "${dbName}" for tests: the database name must end in _test.`);
  }
  const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
  execFileSync(process.execPath, [prisma, "migrate", "deploy"], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
}
