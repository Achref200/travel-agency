-- AlterTable
ALTER TABLE `User` ADD COLUMN `emailNotifications` BOOLEAN NOT NULL DEFAULT true,
    MODIFY `theme` ENUM('LIGHT', 'DARK', 'SYSTEM') NOT NULL DEFAULT 'LIGHT';

-- Light is the default appearance. Accounts still on the previous default
-- (SYSTEM, never chosen explicitly before this release) move to LIGHT.
UPDATE `User` SET `theme` = 'LIGHT' WHERE `theme` = 'SYSTEM';
