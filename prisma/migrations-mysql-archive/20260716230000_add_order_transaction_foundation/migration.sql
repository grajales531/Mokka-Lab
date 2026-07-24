ALTER TABLE `orders`
  ADD COLUMN `folio` VARCHAR(40) NULL,
  ADD COLUMN `version` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `itemsSubtotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `discountTotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `taxTotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `deliveryFee` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `tipTotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'MXN',
  ADD COLUMN `promisedAt` DATETIME(3) NULL;

UPDATE `orders`
SET `folio` = CONCAT('ML-LEGACY-', LPAD(`id`, 8, '0')),
    `itemsSubtotal` = `total`
WHERE `folio` IS NULL;

ALTER TABLE `orders`
  MODIFY `folio` VARCHAR(40) NOT NULL,
  ADD UNIQUE INDEX `orders_folio_key`(`folio`);

CREATE TABLE `order_events` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `orderId` INTEGER NOT NULL,
  `type` VARCHAR(80) NOT NULL,
  `fromStatus` ENUM('PENDING','PREPARING','READY','DELIVERED','CANCELLED') NULL,
  `toStatus` ENUM('PENDING','PREPARING','READY','DELIVERED','CANCELLED') NULL,
  `actorUserId` INTEGER NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `order_events_orderId_createdAt_idx`(`orderId`, `createdAt`),
  INDEX `order_events_actorUserId_createdAt_idx`(`actorUserId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `order_events_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `order_events_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `order_events` (`orderId`, `type`, `toStatus`, `metadata`, `createdAt`)
SELECT `id`, 'LEGACY_ORDER_IMPORTED', `status`, JSON_OBJECT('source', 'migration'), `createdAt`
FROM `orders`;

CREATE TABLE `idempotency_keys` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` INTEGER NOT NULL,
  `scope` VARCHAR(50) NOT NULL,
  `key` VARCHAR(100) NOT NULL,
  `requestHash` CHAR(64) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
  `responseStatus` INTEGER NULL,
  `responseBody` JSON NULL,
  `resourceType` VARCHAR(50) NULL,
  `resourceId` VARCHAR(100) NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `idempotency_keys_userId_scope_key_key`(`userId`, `scope`, `key`),
  INDEX `idempotency_keys_expiresAt_idx`(`expiresAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `idempotency_keys_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
