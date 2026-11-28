/**
 * Report (and with --apply, remove) top-level message namespaces that no
 * source file reads through useTranslations / getTranslations.
 *
 *   node scripts/i18n/prune-unused-namespaces.mjs [--apply]
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LOCALES = ["en", "fr", "tr", "ar"];

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.(tsx?|mjs)$/.test(e.name) ? [join(dir, e.name)] : [],
  );

const code = walk("src").map((f) => readFileSync(f, "utf8")).join("\n");
const en = JSON.parse(readFileSync("messages/en.json", "utf8"));

const isUsed = (ns) => {
  const escaped = ns.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const call = new RegExp(`(useTranslations|getTranslations)\\(\\s*"${escaped}[".]`);
  const option = new RegExp(`namespace:\\s*"${escaped}[".]`);
  return call.test(code) || option.test(code);
};

const unused = Object.keys(en).filter((ns) => !isUsed(ns));
console.log(`unused namespaces: ${unused.join(", ") || "none"}`);

if (process.argv.includes("--apply") && unused.length) {
  for (const locale of LOCALES) {
    const file = `messages/${locale}.json`;
    const messages = JSON.parse(readFileSync(file, "utf8"));
    for (const ns of unused) delete messages[ns];
    writeFileSync(file, JSON.stringify(messages, null, 2) + "\n");
  }
  console.log(`removed from ${LOCALES.join(", ")}`);
}
