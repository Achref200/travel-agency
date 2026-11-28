// Deep-merge the B2B copy into messages/<locale>.json (existing keys are overwritten, others kept).
import { readFileSync, writeFileSync } from "node:fs";
import { B2B } from "./b2b-messages.mjs";

const merge = (target, source) => {
  for (const [k, v] of Object.entries(source)) {
    target[k] = v && typeof v === "object" && !Array.isArray(v) ? merge(target[k] && typeof target[k] === "object" ? target[k] : {}, v) : v;
  }
  return target;
};
for (const [locale, copy] of Object.entries(B2B)) {
  const file = `messages/${locale}.json`;
  const json = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify(merge(json, copy), null, 2) + "\n");
  console.log(`merged ${file}`);
}
