CREATE TABLE `promotions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` VARCHAR(500) NULL,
  `type` ENUM('PERCENTAGE','FIXED_AMOUNT','FREE_DELIVERY') NOT NULL,
  `value` DECIMAL(12,4) NOT NULL,
  `minimumSubtotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `maximumDiscount` DECIMAL(10,2) NULL,
  `startsAt` DATETIME(3) NOT NULL,
  `endsAt` DATETIME(3) NULL,
  `status` ENUM('DRAFT','ACTIVE','PAUSED','ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  `stackPolicy` ENUM('EXCLUSIVE','STACKABLE') NOT NULL DEFAULT 'EXCLUSIVE',
  `priority` INTEGER NOT NULL DEFAULT 100,
  `couponRequired` BOOLEAN NOT NULL DEFAULT false,
  `usageLimit` INTEGER NULL,
  `perUserLimit` INTEGER NULL,
  `channels` JSON NULL,
  `fulfillmentModes` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `promotions_code_key`(`code`),
  INDEX `promotions_status_startsAt_endsAt_idx`(`status`, `startsAt`, `endsAt`),
  INDEX `promotions_priority_idx`(`priority`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `promotion_products` (
  `promotionId` INTEGER NOT NULL,
  `productId` INTEGER NOT NULL,
  INDEX `promotion_products_productId_idx`(`productId`),
  PRIMARY KEY (`promotionId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `promotion_categories` (
  `promotionId` INTEGER NOT NULL,
  `categoryId` INTEGER NOT NULL,
  INDEX `promotion_categories_categoryId_idx`(`categoryId`),
  PRIMARY KEY (`promotionId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `promotion_redemptions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `promotionId` INTEGER NOT NULL,
  `orderId` INTEGER NOT NULL,
  `userId` INTEGER NULL,
  `status` ENUM('APPLIED','REVERSED') NOT NULL DEFAULT 'APPLIED',
  `discountAmount` DECIMAL(10,2) NOT NULL,
  `couponCode` VARCHAR(50) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reversedAt` DATETIME(3) NULL,
  UNIQUE INDEX `promotion_redemptions_promotionId_orderId_key`(`promotionId`, `orderId`),
  INDEX `promotion_redemptions_promotionId_status_createdAt_idx`(`promotionId`, `status`, `createdAt`),
  INDEX `promotion_redemptions_userId_promotionId_status_idx`(`userId`, `promotionId`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `loyalty_accounts` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` INTEGER NOT NULL,
  `availablePoints` INTEGER NOT NULL DEFAULT 0,
  `reservedPoints` INTEGER NOT NULL DEFAULT 0,
  `lifetimePoints` INTEGER NOT NULL DEFAULT 0,
  `version` INTEGER NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `loyalty_accounts_userId_key`(`userId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `loyalty_transactions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `loyaltyAccountId` INTEGER NOT NULL,
  `type` ENUM('EARN','RESERVE','RELEASE','REDEEM','EXPIRE','ADJUST','REVERSE') NOT NULL,
  `pointsDelta` INTEGER NOT NULL,
  `reservedDelta` INTEGER NOT NULL DEFAULT 0,
  `orderId` INTEGER NULL,
  `referenceTransactionId` INTEGER NULL,
  `idempotencyKey` VARCHAR(120) NOT NULL,
  `reason` VARCHAR(500) NOT NULL,
  `actorUserId` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `loyalty_transactions_loyaltyAccountId_idempotencyKey_key`(`loyaltyAccountId`, `idempotencyKey`),
  INDEX `loyalty_transactions_orderId_createdAt_idx`(`orderId`, `createdAt`),
  INDEX `loyalty_transactions_referenceTransactionId_idx`(`referenceTransactionId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `promotion_products` ADD CONSTRAINT `promotion_products_promotionId_fkey` FOREIGN KEY (`promotionId`) REFERENCES `promotions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `promotion_products` ADD CONSTRAINT `promotion_products_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `promotion_categories` ADD CONSTRAINT `promotion_categories_promotionId_fkey` FOREIGN KEY (`promotionId`) REFERENCES `promotions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `promotion_categories` ADD CONSTRAINT `promotion_categories_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `promotion_redemptions` ADD CONSTRAINT `promotion_redemptions_promotionId_fkey` FOREIGN KEY (`promotionId`) REFERENCES `promotions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `promotion_redemptions` ADD CONSTRAINT `promotion_redemptions_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `promotion_redemptions` ADD CONSTRAINT `promotion_redemptions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `loyalty_accounts` ADD CONSTRAINT `loyalty_accounts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `loyalty_transactions` ADD CONSTRAINT `loyalty_transactions_loyaltyAccountId_fkey` FOREIGN KEY (`loyaltyAccountId`) REFERENCES `loyalty_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `loyalty_transactions` ADD CONSTRAINT `loyalty_transactions_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `loyalty_transactions` ADD CONSTRAINT `loyalty_transactions_referenceTransactionId_fkey` FOREIGN KEY (`referenceTransactionId`) REFERENCES `loyalty_transactions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `loyalty_transactions` ADD CONSTRAINT `loyalty_transactions_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
