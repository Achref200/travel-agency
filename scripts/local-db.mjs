/**
 * Project-local MariaDB for development:  npm run db:local
 *
 * First run creates .localdb/ (git-ignored) with:
 *  - port 3307, root password "localdev" (matches .env.example)
 *  - lower_case_table_names=2, so table names keep their case on Windows
 *    exactly like on Hostinger's Linux servers (a lower-cased migration
 *    would fail in production)
 *  - databases marwen_dev and marwen_test
 * Then it runs the server in the foreground (Ctrl+C to stop).
 *
 * Set MARIADB_HOME if MariaDB is not installed in the default location.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const HOME = process.env.MARIADB_HOME ?? "C:\\Program Files\\MariaDB 12.3";
const bin = (name) => join(HOME, "bin", process.platform === "win32" ? `${name}.exe` : name);
const DATA = resolve(".localdb", "data");
const INI = join(DATA, "my.ini");
const PORT = "3307";
const PASSWORD = "localdev";

if (!existsSync(bin("mariadbd"))) {
  console.error(`MariaDB not found in ${HOME}. Install MariaDB or set MARIADB_HOME.`);
  process.exit(1);
}

const firstRun = !existsSync(INI);
if (firstRun) {
  mkdirSync(resolve(".localdb"), { recursive: true });
  console.log("→ Initialising .localdb (first run)");
  execFileSync(bin("mariadb-install-db"), [`--datadir=${DATA}`, `--port=${PORT}`, `--password=${PASSWORD}`], { stdio: "inherit" });
  const ini = readFileSync(INI, "utf8").replace(/^port=3307\r?$/m, "port=3307\nlower_case_table_names=2");
  writeFileSync(INI, ini);
}

const server = spawn(bin("mariadbd"), [`--defaults-file=${INI}`, "--console"], { stdio: "inherit" });

if (firstRun) {
  // Wait until the server accepts connections, then create the databases.
  const client = bin("mariadb");
  const sql = "CREATE DATABASE IF NOT EXISTS marwen_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE DATABASE IF NOT EXISTS marwen_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;";
  for (let i = 0; i < 60; i++) {
    try {
      execFileSync(client, ["-uroot", `-p${PASSWORD}`, `-P${PORT}`, "-h127.0.0.1", "-e", sql], { stdio: "ignore" });
      console.log("✓ marwen_dev and marwen_test ready. Next: npx prisma migrate deploy && npm run db:seed && npm run db:import-live -- --yes");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

process.on("SIGINT", () => server.kill("SIGINT"));
server.on("exit", (code) => process.exit(code ?? 0));
