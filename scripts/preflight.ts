/**
 * Check an environment before (or after) deploying to it.
 *
 *   npm run preflight                              # uses .env
 *   DATABASE_URL=… SMTP_…=… npm run preflight      # point at pre-prod / production
 *   npm run preflight -- --send-test you@agency.com
 *
 * Every check talks to the real service (database, mailbox, Cloudinary), the
 * same checks as Admin → System check. Exit code 1 when anything must be fixed.
 */
import { prisma } from "@/lib/prisma";
import { closeTransport } from "@/server/email/transport";
import { sendEmail } from "@/server/email/send";
import { systemTestEmail } from "@/server/email/templates";
import { runSystemChecks } from "@/server/system-check";

const MARK = { ok: "✓", warn: "!", fail: "✗" } as const;

async function main() {
  const checks = await runSystemChecks();
  let area = "";
  for (const c of checks) {
    if (c.area !== area) console.log(`\n${(area = c.area)}`);
    console.log(`  ${MARK[c.status]} ${c.title} — ${c.detail}`);
  }

  const to = process.argv[process.argv.indexOf("--send-test") + 1];
  if (process.argv.includes("--send-test") && to) {
    const result = await sendEmail(systemTestEmail(to));
    console.log(`\nTest email to ${to}: ${result.status}${result.error ? ` (${result.error})` : ""}`);
    if (result.status === "FAILED") process.exitCode = 1;
  }

  const failing = checks.filter((c) => c.status === "fail").length;
  console.log(failing ? `\n${failing} to fix.` : "\nReady.");
  if (failing) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    closeTransport();
    await prisma.$disconnect();
  });
