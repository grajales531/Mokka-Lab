ALTER TABLE `payments`
  ADD COLUMN `provider` VARCHAR(50) NOT NULL DEFAULT 'INTERNAL',
  ADD COLUMN `version` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `refundedAmount` DECIMAL(10,2) NOT NULL DEFAULT 0;

ALTER TABLE `payments`
  MODIFY COLUMN `status` ENUM('PENDING','PAID','PARTIALLY_REFUNDED','REFUNDED','FAILED','CANCELLED') NOT NULL;

CREATE TABLE `payment_attempts` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `paymentId` INTEGER NOT NULL,
  `idempotencyKey` VARCHAR(100) NOT NULL,
  `provider` VARCHAR(50) NOT NULL,
  `providerReference` VARCHAR(191) NULL,
  `status` ENUM('CREATED','PROCESSING','SUCCEEDED','FAILED','CANCELLED') NOT NULL DEFAULT 'CREATED',
  `amount` DECIMAL(10,2) NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'MXN',
  `failureCode` VARCHAR(80) NULL,
  `failureMessage` VARCHAR(500) NULL,
  `metadata` JSON NULL,
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `payment_attempts_paymentId_idempotencyKey_key`(`paymentId`, `idempotencyKey`),
  INDEX `payment_attempts_provider_providerReference_idx`(`provider`, `providerReference`),
  INDEX `payment_attempts_status_createdAt_idx`(`status`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `payment_events` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `paymentId` INTEGER NOT NULL,
  `attemptId` INTEGER NULL,
  `type` VARCHAR(80) NOT NULL,
  `providerEventId` VARCHAR(191) NULL,
  `payload` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `payment_events_providerEventId_key`(`providerEventId`),
  INDEX `payment_events_paymentId_createdAt_idx`(`paymentId`, `createdAt`),
  INDEX `payment_events_attemptId_idx`(`attemptId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `refunds` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `paymentId` INTEGER NOT NULL,
  `requestedByUserId` INTEGER NULL,
  `idempotencyKey` VARCHAR(100) NOT NULL,
  `providerReference` VARCHAR(191) NULL,
  `status` ENUM('PENDING','SUCCEEDED','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `amount` DECIMAL(10,2) NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'MXN',
  `reason` VARCHAR(500) NOT NULL,
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `refunds_paymentId_idempotencyKey_key`(`paymentId`, `idempotencyKey`),
  INDEX `refunds_status_createdAt_idx`(`status`, `createdAt`),
  INDEX `refunds_requestedByUserId_createdAt_idx`(`requestedByUserId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `refund_items` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `refundId` INTEGER NOT NULL,
  `orderItemId` INTEGER NULL,
  `description` VARCHAR(255) NOT NULL,
  `quantity` INTEGER NOT NULL DEFAULT 1,
  `amount` DECIMAL(10,2) NOT NULL,
  INDEX `refund_items_refundId_idx`(`refundId`),
  INDEX `refund_items_orderItemId_idx`(`orderItemId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `payment_attempts` (`paymentId`,`idempotencyKey`,`provider`,`providerReference`,`status`,`amount`,`currency`,`completedAt`,`createdAt`,`updatedAt`)
SELECT `id`, CONCAT('legacy-', `id`), IF(`method`='CARD_TEST','CARD_TEST','INTERNAL_CASH'), `externalReference`,
  IF(`status`='PAID','SUCCEEDED',IF(`status`='FAILED','FAILED',IF(`status`='CANCELLED','CANCELLED','CREATED'))),
  `amount`, 'MXN', IF(`status`='PAID',COALESCE(`paidAt`,`updatedAt`),NULL), `createdAt`, `updatedAt`
FROM `payments`;

INSERT INTO `payment_events` (`paymentId`,`type`,`payload`,`createdAt`)
SELECT `id`, IF(`status`='PAID','PAYMENT_CAPTURED','PAYMENT_IMPORTED'), JSON_OBJECT('source','legacy-payment-backfill','status',`status`), `createdAt`
FROM `payments`;

UPDATE `payments` SET `provider` = IF(`method`='CARD_TEST','CARD_TEST','INTERNAL_CASH');

ALTER TABLE `payment_attempts` ADD CONSTRAINT `payment_attempts_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payment_events` ADD CONSTRAINT `payment_events_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payment_events` ADD CONSTRAINT `payment_events_attemptId_fkey` FOREIGN KEY (`attemptId`) REFERENCES `payment_attempts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_requestedByUserId_fkey` FOREIGN KEY (`requestedByUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `refund_items` ADD CONSTRAINT `refund_items_refundId_fkey` FOREIGN KEY (`refundId`) REFERENCES `refunds`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `refund_items` ADD CONSTRAINT `refund_items_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
