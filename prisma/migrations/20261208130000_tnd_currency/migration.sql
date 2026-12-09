-- Prices and balances move to the Tunisian dinar (TND) at a fixed 1 USD = 3.00 TND.
-- Additive and append-only: no row is deleted, no ledger entry is changed.

-- New products default to TND.
ALTER TABLE `Tour` MODIFY `currency` CHAR(3) NOT NULL DEFAULT 'TND';
ALTER TABLE `Route` MODIFY `currency` CHAR(3) NOT NULL DEFAULT 'TND';
ALTER TABLE `Hotel` MODIFY `currency` CHAR(3) NOT NULL DEFAULT 'TND';

-- Catalogue prices in USD become TND (× 3.00). EUR prices, if any, are left alone.
UPDATE `Hotel`
SET `priceSingle` = ROUND(`priceSingle` * 3, 2), `priceCouple` = ROUND(`priceCouple` * 3, 2),
    `priceTriple` = ROUND(`priceTriple` * 3, 2), `priceQuadruple` = ROUND(`priceQuadruple` * 3, 2),
    `currency` = 'TND'
WHERE `currency` = 'USD';
UPDATE `Tour` SET `price` = ROUND(`price` * 3, 2), `currency` = 'TND' WHERE `currency` = 'USD';
UPDATE `Route` SET `price` = ROUND(`price` * 3, 2), `currency` = 'TND' WHERE `currency` = 'USD';

-- Partner USD balances move to TND through the ledger: for every partner, the
-- USD money not held by a pending reservation leaves the USD wallet (WITHDRAWAL)
-- and arrives ×3 in the TND wallet (DEPOSIT). Both entries carry the same
-- reference so the pair is easy to find on the statement.
CREATE TEMPORARY TABLE `_fx` AS
SELECT p.`id` AS `partnerId`,
       COALESCE((SELECT SUM(l.`amountCents`) FROM `LedgerEntry` l WHERE l.`partnerId` = p.`id` AND l.`currency` = 'USD'), 0)
     - COALESCE((SELECT SUM(b.`quotedCents`) FROM `PartnerBooking` b WHERE b.`partnerId` = p.`id` AND b.`currency` = 'USD' AND b.`status` = 'PENDING'), 0) AS `cents`
FROM `Partner` p;
DELETE FROM `_fx` WHERE `cents` <= 0;

SET @fx_admin = (SELECT `id` FROM `User` WHERE `role` = 'ADMIN' AND `status` = 'ACTIVE' ORDER BY `createdAt` LIMIT 1);

INSERT INTO `LedgerEntry` (`id`, `partnerId`, `type`, `amountCents`, `currency`, `description`, `externalRef`, `createdById`, `createdAt`)
SELECT REPLACE(UUID(), '-', ''), `partnerId`, 'WITHDRAWAL', -`cents`, 'USD',
       'Balance converted to TND at 1 USD = 3.00 TND', 'FX-USD-TND', @fx_admin, NOW(3)
FROM `_fx`;

INSERT INTO `LedgerEntry` (`id`, `partnerId`, `type`, `amountCents`, `currency`, `description`, `externalRef`, `createdById`, `createdAt`)
SELECT REPLACE(UUID(), '-', ''), `partnerId`, 'DEPOSIT', `cents` * 3, 'TND',
       'Balance converted from USD at 1 USD = 3.00 TND', 'FX-USD-TND', @fx_admin, NOW(3)
FROM `_fx`;

DROP TEMPORARY TABLE `_fx`;
