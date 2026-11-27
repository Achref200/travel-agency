import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { CREATE_TABLES_SQL } from "@/lib/db/bootstrap-sql";

/**
 * `/api/seed` creates tables from hand-maintained SQL because Hostinger gives
 * no CLI access to the production database. That SQL once drifted (Hotel was
 * missing `images` and `address`), so it is compared here against the DDL
 * Prisma itself generates from the current schema.
 */

const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

function schemaSql(): string {
  return execFileSync(
    process.execPath,
    [prismaCli, "migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"],
    { encoding: "utf8", env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: "1" } },
  );
}

/** Collapse whitespace and comments so only meaningful SQL is compared. */
function normalize(sql: string): string {
  return sql
    .replace(/--.*$/gm, "")
    .replace(/IF NOT EXISTS /g, "")
    .replace(/\s+/g, " ")
    .replace(/ ?([(),;]) ?/g, "$1")
    .replace(/;$/, "")
    .trim();
}

function byTable(statements: string[]): Map<string, string> {
  const tables = new Map<string, string>();
  for (const sql of statements.map(normalize).filter((s) => s.startsWith("CREATE TABLE"))) {
    const name = /^CREATE TABLE `(\w+)`/.exec(sql)?.[1];
    if (!name) throw new Error(`Unparseable statement: ${sql.slice(0, 60)}`);
    tables.set(name, sql);
  }
  return tables;
}

describe("bootstrap SQL mirrors prisma/schema.prisma", () => {
  const generated = schemaSql();
  const expected = byTable(generated.split(";"));
  const actual = byTable([...CREATE_TABLES_SQL]);

  it("only creates tables (foreign keys need migrations, not this bootstrap)", () => {
    expect(generated).not.toMatch(/ALTER TABLE|FOREIGN KEY|CREATE (UNIQUE )?INDEX/);
  });

  it("creates exactly the tables in the schema", () => {
    expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort());
  });

  it.each([...expected.keys()])("%s matches the schema DDL", (table) => {
    expect(actual.get(table)).toBe(expected.get(table));
  });
});
