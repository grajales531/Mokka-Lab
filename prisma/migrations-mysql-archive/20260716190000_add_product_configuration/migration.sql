-- AlterTable
ALTER TABLE `branch_channels` ADD COLUMN `deliveryFee` DECIMAL(10, 2) NULL,
    ADD COLUMN `deliveryRadiusKm` DECIMAL(6, 2) NULL,
    ADD COLUMN `freeDeliveryFrom` DECIMAL(10, 2) NULL;

-- AlterTable
ALTER TABLE `cart_items` ADD COLUMN `specialInstructions` VARCHAR(500) NULL,
    ADD COLUMN `variantId` INTEGER NULL;

-- AlterTable
ALTER TABLE `modifier_groups` ADD COLUMN `code` VARCHAR(80) NOT NULL;

-- AlterTable
ALTER TABLE `modifier_options` ADD COLUMN `isDefault` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `order_items` ADD COLUMN `specialInstructions` VARCHAR(500) NULL,
    ADD COLUMN `variantName` VARCHAR(100) NULL,
    ADD COLUMN `variantPriceDelta` DECIMAL(10, 2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `allergens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `allergens_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_allergens` (
    `productId` INTEGER NOT NULL,
    `allergenId` INTEGER NOT NULL,
    `mayContain` BOOLEAN NOT NULL DEFAULT false,

    INDEX `product_allergens_allergenId_idx`(`allergenId`),
    PRIMARY KEY (`productId`, `allergenId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dietary_tags` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `dietary_tags_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_dietary_tags` (
    `productId` INTEGER NOT NULL,
    `tagId` INTEGER NOT NULL,

    INDEX `product_dietary_tags_tagId_idx`(`tagId`),
    PRIMARY KEY (`productId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `commerce_settings` (
    `id` INTEGER NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'MXN',
    `pricesIncludeTax` BOOLEAN NOT NULL DEFAULT true,
    `taxRate` DECIMAL(5, 2) NOT NULL DEFAULT 16,
    `tipPercentages` JSON NOT NULL,
    `allowGuestCheckout` BOOLEAN NOT NULL DEFAULT true,
    `allowScheduledOrders` BOOLEAN NOT NULL DEFAULT true,
    `maxScheduledDays` INTEGER NOT NULL DEFAULT 7,
    `orderIntervalMinutes` INTEGER NOT NULL DEFAULT 15,
    `cancellationWindowMin` INTEGER NOT NULL DEFAULT 5,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cart_item_modifiers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `itemId` VARCHAR(30) NOT NULL,
    `optionId` INTEGER NOT NULL,
    `priceDelta` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `quantity` INTEGER NOT NULL DEFAULT 1,

    INDEX `cart_item_modifiers_optionId_idx`(`optionId`),
    UNIQUE INDEX `cart_item_modifiers_itemId_optionId_key`(`itemId`, `optionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_item_modifiers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderItemId` INTEGER NOT NULL,
    `groupName` VARCHAR(100) NOT NULL,
    `optionName` VARCHAR(100) NOT NULL,
    `priceDelta` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `quantity` INTEGER NOT NULL DEFAULT 1,

    INDEX `order_item_modifiers_orderItemId_idx`(`orderItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `cart_items_variantId_idx` ON `cart_items`(`variantId`);

-- CreateIndex
CREATE UNIQUE INDEX `modifier_groups_code_key` ON `modifier_groups`(`code`);

-- CreateIndex
CREATE UNIQUE INDEX `modifier_options_groupId_name_key` ON `modifier_options`(`groupId`, `name`);

-- CreateIndex
CREATE UNIQUE INDEX `product_variants_productId_name_key` ON `product_variants`(`productId`, `name`);

-- AddForeignKey
ALTER TABLE `product_allergens` ADD CONSTRAINT `product_allergens_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_allergens` ADD CONSTRAINT `product_allergens_allergenId_fkey` FOREIGN KEY (`allergenId`) REFERENCES `allergens`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_dietary_tags` ADD CONSTRAINT `product_dietary_tags_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_dietary_tags` ADD CONSTRAINT `product_dietary_tags_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `dietary_tags`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cart_item_modifiers` ADD CONSTRAINT `cart_item_modifiers_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `cart_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cart_item_modifiers` ADD CONSTRAINT `cart_item_modifiers_optionId_fkey` FOREIGN KEY (`optionId`) REFERENCES `modifier_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_item_modifiers` ADD CONSTRAINT `order_item_modifiers_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
