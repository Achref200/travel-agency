-- AlterTable
ALTER TABLE `PartnerBooking` ADD COLUMN `flightNumber` VARCHAR(20) NULL,
    ADD COLUMN `luggage` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `pickupTime` VARCHAR(5) NULL,
    ADD COLUMN `returnDate` DATE NULL,
    ADD COLUMN `returnTime` VARCHAR(5) NULL,
    ADD COLUMN `vehicleName` VARCHAR(191) NULL,
    MODIFY `productType` ENUM('HOTEL', 'TOUR', 'TRANSFER') NOT NULL;
