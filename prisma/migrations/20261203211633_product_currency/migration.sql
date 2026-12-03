-- AlterTable
ALTER TABLE `Hotel` ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'USD';

-- AlterTable
ALTER TABLE `Route` ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'USD';

-- AlterTable
ALTER TABLE `Tour` ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'USD';
