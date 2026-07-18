-- Category is authoritative through Product.categoryId. The text field remains
-- only as a compatibility projection for older clients and exports.
INSERT INTO `categories` (`slug`, `name`, `description`, `sortOrder`, `active`, `createdAt`, `updatedAt`)
SELECT 'otros', 'Otros', 'Categoría de resguardo creada durante la consolidación relacional.', 999, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
WHERE EXISTS (SELECT 1 FROM `products` WHERE `categoryId` IS NULL)
  AND NOT EXISTS (SELECT 1 FROM `categories` WHERE `slug` = 'otros');

UPDATE `products`
SET `categoryId` = (SELECT `id` FROM `categories` WHERE `slug` = 'otros' LIMIT 1)
WHERE `categoryId` IS NULL;

UPDATE `products` AS `product`
INNER JOIN `categories` AS `category` ON `category`.`id` = `product`.`categoryId`
SET `product`.`category` = `category`.`name`;

ALTER TABLE `products` DROP FOREIGN KEY `products_categoryId_fkey`;
ALTER TABLE `products` MODIFY `categoryId` INTEGER NOT NULL;
ALTER TABLE `products`
  ADD CONSTRAINT `products_categoryId_fkey`
  FOREIGN KEY (`categoryId`) REFERENCES `categories`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
