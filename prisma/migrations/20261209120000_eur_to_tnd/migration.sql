-- EUR prices and balances move to TND at a fixed 1 EUR = 3.40 TND.
-- Same rules as 20261208130000_tnd_currency: nothing is deleted, no ledger entry is changed.

-- Catalogue prices in EUR become TND (× 3.40).
UPDATE `Hotel`
SET `priceSingle` = ROUND(`priceSingle` * 3.4, 2), `priceCouple` = ROUND(`priceCouple` * 3.4, 2),
    `priceTriple` = ROUND(`priceTriple` * 3.4, 2), `priceQuadruple` = ROUND(`priceQuadruple` * 3.4, 2),
    `currency` = 'TND'
WHERE `currency` = 'EUR';
UPDATE `Tour` SET `price` = ROUND(`price` * 3.4, 2), `currency` = 'TND' WHERE `currency` = 'EUR';
UPDATE `Route` SET `price` = ROUND(`price` * 3.4, 2), `currency` = 'TND' WHERE `currency` = 'EUR';

-- Partner EUR balances move to TND through the ledger: the EUR money not held
-- by a pending reservation leaves the EUR wallet (WITHDRAWAL) and arrives × 3.40
-- in the TND wallet (DEPOSIT), both with reference FX-EUR-TND.
CREATE TEMPORARY TABLE `_fx` AS
SELECT p.`id` AS `partnerId`,
       COALESCE((SELECT SUM(l.`amountCents`) FROM `LedgerEntry` l WHERE l.`partnerId` = p.`id` AND l.`currency` = 'EUR'), 0)
     - COALESCE((SELECT SUM(b.`quotedCents`) FROM `PartnerBooking` b WHERE b.`partnerId` = p.`id` AND b.`currency` = 'EUR' AND b.`status` = 'PENDING'), 0) AS `cents`
FROM `Partner` p;
DELETE FROM `_fx` WHERE `cents` <= 0;

SET @fx_admin = (SELECT `id` FROM `User` WHERE `role` = 'ADMIN' AND `status` = 'ACTIVE' ORDER BY `createdAt` LIMIT 1);

INSERT INTO `LedgerEntry` (`id`, `partnerId`, `type`, `amountCents`, `currency`, `description`, `externalRef`, `createdById`, `createdAt`)
SELECT REPLACE(UUID(), '-', ''), `partnerId`, 'WITHDRAWAL', -`cents`, 'EUR',
       'Balance converted to TND at 1 EUR = 3.40 TND', 'FX-EUR-TND', @fx_admin, NOW(3)
FROM `_fx`;

INSERT INTO `LedgerEntry` (`id`, `partnerId`, `type`, `amountCents`, `currency`, `description`, `externalRef`, `createdById`, `createdAt`)
SELECT REPLACE(UUID(), '-', ''), `partnerId`, 'DEPOSIT', ROUND(`cents` * 3.4), 'TND',
       'Balance converted from EUR at 1 EUR = 3.40 TND', 'FX-EUR-TND', @fx_admin, NOW(3)
FROM `_fx`;

DROP TEMPORARY TABLE `_fx`;
