-- Partner sign-ins need Marwen's approval (see src/server/auth/login-approval.ts).
-- AlterTable
ALTER TABLE `Session` ADD COLUMN `approvedAt` DATETIME(3) NULL,
    ADD COLUMN `approvedById` VARCHAR(191) NULL,
    ADD COLUMN `deniedAt` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `Session_approvedAt_deniedAt_expiresAt_idx` ON `Session`(`approvedAt`, `deniedAt`, `expiresAt`);

-- Every partner signs in again under the new rule: end open partner sessions.
UPDATE `Session` s JOIN `User` u ON u.`id` = s.`userId`
SET s.`revokedAt` = NOW(3)
WHERE u.`role` = 'PARTNER' AND s.`revokedAt` IS NULL;
