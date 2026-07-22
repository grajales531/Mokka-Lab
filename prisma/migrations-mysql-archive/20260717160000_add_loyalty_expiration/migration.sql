ALTER TABLE `commerce_settings`
  ADD COLUMN `pointsExpirationDays` INTEGER NOT NULL DEFAULT 365;

ALTER TABLE `loyalty_transactions`
  ADD COLUMN `expiresAt` DATETIME(3) NULL;

UPDATE `loyalty_transactions`
SET `expiresAt` = DATE_ADD(`createdAt`, INTERVAL 365 DAY)
WHERE `type` = 'EARN' AND `expiresAt` IS NULL;

CREATE UNIQUE INDEX `loyalty_transactions_referenceTransactionId_type_key`
  ON `loyalty_transactions`(`referenceTransactionId`, `type`);

CREATE INDEX `loyalty_transactions_type_expiresAt_idx`
  ON `loyalty_transactions`(`type`, `expiresAt`);
