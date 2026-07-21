CREATE TABLE `addon_groups` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(80) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `description` VARCHAR(500) NULL,
  `minSelections` INTEGER NOT NULL DEFAULT 0,
  `maxSelections` INTEGER NOT NULL DEFAULT 1,
  `required` BOOLEAN NOT NULL DEFAULT false,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  UNIQUE INDEX `addon_groups_code_key`(`code`),
  INDEX `addon_groups_active_sortOrder_idx`(`active`, `sortOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `addon_group_items` (
  `groupId` INTEGER NOT NULL,
  `extraProductId` INTEGER NOT NULL,
  `priceOverride` DECIMAL(10,2) NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  INDEX `addon_group_items_extraProductId_active_idx`(`extraProductId`, `active`),
  PRIMARY KEY (`groupId`, `extraProductId`),
  CONSTRAINT `addon_group_items_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `addon_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `addon_group_items_extraProductId_fkey` FOREIGN KEY (`extraProductId`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `product_addon_groups` (
  `productId` INTEGER NOT NULL,
  `groupId` INTEGER NOT NULL,
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  INDEX `product_addon_groups_groupId_idx`(`groupId`),
  PRIMARY KEY (`productId`, `groupId`),
  CONSTRAINT `product_addon_groups_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `product_addon_groups_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `addon_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `addon_groups` (`code`, `name`, `description`, `minSelections`, `maxSelections`, `required`, `active`, `sortOrder`)
SELECT CONCAT('product-addons-', `product`.`id`),
       LEFT(CONCAT('Extras para ', `product`.`name`), 100),
       'Grupo migrado desde la lista histórica de extras permitidos.',
       0,
       COUNT(`legacy`.`extraId`),
       false,
       true,
       0
FROM `product_allowed_extras` AS `legacy`
INNER JOIN `products` AS `product` ON `product`.`id` = `legacy`.`productId`
GROUP BY `product`.`id`, `product`.`name`;

INSERT INTO `product_addon_groups` (`productId`, `groupId`, `sortOrder`)
SELECT `product`.`id`, `group`.`id`, 0
FROM `products` AS `product`
INNER JOIN `addon_groups` AS `group` ON `group`.`code` = CONCAT('product-addons-', `product`.`id`);

INSERT INTO `addon_group_items` (`groupId`, `extraProductId`, `priceOverride`, `active`, `sortOrder`)
SELECT `group`.`id`, `legacy`.`extraId`, NULL, true,
       ROW_NUMBER() OVER (PARTITION BY `legacy`.`productId` ORDER BY `legacy`.`extraId`) - 1
FROM `product_allowed_extras` AS `legacy`
INNER JOIN `addon_groups` AS `group` ON `group`.`code` = CONCAT('product-addons-', `legacy`.`productId`);
