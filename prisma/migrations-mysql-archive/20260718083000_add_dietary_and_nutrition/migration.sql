-- La declaración del cliente queda separada de las instrucciones generales para
-- que producción no confunda una alergia con una preferencia de preparación.
ALTER TABLE `orders`
  ADD COLUMN `dietaryDeclarationType` ENUM('NONE', 'ALLERGY', 'INTOLERANCE', 'PREFERENCE') NOT NULL DEFAULT 'NONE',
  ADD COLUMN `dietaryDetails` VARCHAR(500) NULL,
  ADD COLUMN `crossContactAcknowledged` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `allergenHandlingStatus` ENUM('NOT_REQUIRED', 'DECLARED', 'ACCEPTED', 'PREPARED', 'SEALED', 'INCIDENT') NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN `allergenHandlingAt` DATETIME(3) NULL,
  ADD COLUMN `nutritionSnapshot` JSON NULL;

ALTER TABLE `product_variants`
  ADD COLUMN `nutritionDelta` JSON NULL;

ALTER TABLE `modifier_options`
  ADD COLUMN `nutritionDelta` JSON NULL;

CREATE TABLE `product_nutrition_profiles` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `productId` INTEGER NOT NULL,
  `servingDescription` VARCHAR(120) NOT NULL,
  `servingQuantity` DECIMAL(10, 3) NOT NULL,
  `servingUnit` VARCHAR(20) NOT NULL,
  `caloriesKcal` DECIMAL(10, 2) NULL,
  `proteinG` DECIMAL(10, 3) NULL,
  `carbohydratesG` DECIMAL(10, 3) NULL,
  `sugarsG` DECIMAL(10, 3) NULL,
  `fatG` DECIMAL(10, 3) NULL,
  `saturatedFatG` DECIMAL(10, 3) NULL,
  `fiberG` DECIMAL(10, 3) NULL,
  `sodiumMg` DECIMAL(12, 3) NULL,
  `caffeineMg` DECIMAL(12, 3) NULL,
  `sourceUrl` TEXT NOT NULL,
  `methodology` VARCHAR(500) NULL,
  `countryCode` CHAR(2) NOT NULL DEFAULT 'MX',
  `verifiedAt` DATETIME(3) NOT NULL,
  `verifiedById` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `product_nutrition_profiles_productId_key`(`productId`),
  INDEX `product_nutrition_profiles_verifiedAt_idx`(`verifiedAt`),
  INDEX `product_nutrition_profiles_verifiedById_idx`(`verifiedById`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `product_nutrition_profiles`
  ADD CONSTRAINT `product_nutrition_profiles_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `product_nutrition_profiles_verifiedById_fkey`
    FOREIGN KEY (`verifiedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
