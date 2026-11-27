/**
 * Create an admin, or reset an existing admin's password:
 *
 *   npm run db:admin -- <email> <password> ["Full Name"]
 *
 * Credentials are CLI arguments so nothing secret is committed. Every open
 * session of that admin is revoked when the password changes.
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword, passwordProblem } from "../src/server/auth/password";

const prisma = new PrismaClient();

async function main() {
  const [, , emailArg, password, ...nameParts] = process.argv;
  if (!emailArg || !password) {
    console.error('Usage: npm run db:admin -- <email> <password> ["Full Name"]');
    process.exit(1);
  }
  const email = emailArg.trim().toLowerCase();
  const problem = passwordProblem(password, email);
  if (problem) {
    console.error(`Weak password: ${problem}`);
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role !== "ADMIN") {
    console.error(`${email} is a ${existing.role} account, not an admin.`);
    process.exit(1);
  }
  const name = nameParts.join(" ").trim() || existing?.name || "Administrator";
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash: hashPassword(password), passwordChangedAt: new Date(), status: "ACTIVE" },
    create: { email, name, role: "ADMIN", passwordHash: hashPassword(password), passwordChangedAt: new Date() },
  });
  const { count } = await prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  console.log(`✓ admin ready: ${user.email}${count ? ` (${count} old session(s) revoked)` : ""}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
