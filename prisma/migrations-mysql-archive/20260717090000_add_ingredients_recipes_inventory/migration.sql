CREATE TABLE `measurement_units` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(30) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `symbol` VARCHAR(20) NOT NULL,
  `dimension` ENUM('MASS', 'VOLUME', 'COUNT') NOT NULL,
  `baseFactor` DECIMAL(18, 6) NOT NULL DEFAULT 1,
  `active` BOOLEAN NOT NULL DEFAULT true,
  UNIQUE INDEX `measurement_units_code_key`(`code`),
  INDEX `measurement_units_dimension_active_idx`(`dimension`, `active`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ingredients` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `sku` VARCHAR(80) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `stockUnitId` INTEGER NOT NULL,
  `baseCost` DECIMAL(12, 4) NOT NULL DEFAULT 0,
  `minimumStock` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `reorderPoint` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `shelfLifeDays` INTEGER NULL,
  `allergenNotes` VARCHAR(500) NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `ingredients_sku_key`(`sku`),
  INDEX `ingredients_active_name_idx`(`active`, `name`),
  INDEX `ingredients_stockUnitId_idx`(`stockUnitId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `recipe_versions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `productId` INTEGER NOT NULL,
  `version` INTEGER NOT NULL,
  `status` ENUM('DRAFT', 'ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  `yieldQuantity` DECIMAL(12, 4) NOT NULL DEFAULT 1,
  `effectiveFrom` DATETIME(3) NULL,
  `effectiveTo` DATETIME(3) NULL,
  `notes` VARCHAR(500) NULL,
  `createdById` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `recipe_versions_productId_version_key`(`productId`, `version`),
  INDEX `recipe_versions_productId_status_effectiveFrom_idx`(`productId`, `status`, `effectiveFrom`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `recipe_components` (
  `recipeVersionId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `quantity` DECIMAL(16, 4) NOT NULL,
  `wastePercent` DECIMAL(6, 3) NOT NULL DEFAULT 0,
  INDEX `recipe_components_ingredientId_idx`(`ingredientId`),
  PRIMARY KEY (`recipeVersionId`, `ingredientId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `inventory_lots` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `branchId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `lotCode` VARCHAR(100) NOT NULL,
  `status` ENUM('ACTIVE', 'DEPLETED', 'EXPIRED', 'QUARANTINED') NOT NULL DEFAULT 'ACTIVE',
  `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expiresAt` DATETIME(3) NULL,
  `quantityOnHand` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `reservedQuantity` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `unitCost` DECIMAL(12, 4) NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `inventory_lots_branchId_ingredientId_lotCode_key`(`branchId`, `ingredientId`, `lotCode`),
  INDEX `inventory_lots_branchId_ingredientId_status_expiresAt_idx`(`branchId`, `ingredientId`, `status`, `expiresAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `inventory_movements` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `branchId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `lotId` INTEGER NULL,
  `type` ENUM('OPENING', 'PURCHASE_RECEIPT', 'RESERVATION', 'RELEASE', 'CONSUMPTION', 'WASTE', 'ADJUSTMENT', 'COUNT', 'TRANSFER_IN', 'TRANSFER_OUT') NOT NULL,
  `quantityDelta` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `reservedDelta` DECIMAL(16, 4) NOT NULL DEFAULT 0,
  `unitCost` DECIMAL(12, 4) NULL,
  `referenceType` VARCHAR(80) NULL,
  `referenceId` VARCHAR(100) NULL,
  `idempotencyKey` VARCHAR(120) NOT NULL,
  `actorUserId` INTEGER NOT NULL,
  `reason` VARCHAR(500) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `inventory_movements_branchId_idempotencyKey_key`(`branchId`, `idempotencyKey`),
  INDEX `inventory_movements_branchId_ingredientId_createdAt_idx`(`branchId`, `ingredientId`, `createdAt`),
  INDEX `inventory_movements_lotId_createdAt_idx`(`lotId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ingredients` ADD CONSTRAINT `ingredients_stockUnitId_fkey` FOREIGN KEY (`stockUnitId`) REFERENCES `measurement_units`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `recipe_versions` ADD CONSTRAINT `recipe_versions_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `recipe_versions` ADD CONSTRAINT `recipe_versions_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `recipe_components` ADD CONSTRAINT `recipe_components_recipeVersionId_fkey` FOREIGN KEY (`recipeVersionId`) REFERENCES `recipe_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `recipe_components` ADD CONSTRAINT `recipe_components_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_lots` ADD CONSTRAINT `inventory_lots_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_lots` ADD CONSTRAINT `inventory_lots_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `inventory_lots`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
