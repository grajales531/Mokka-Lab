ALTER TABLE `products`
  ADD COLUMN `popularityBaseline` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `featuredAutomaticCalculatedAt` DATETIME(3) NULL;

UPDATE `products`
SET `popularityBaseline` = GREATEST(0, `legacyLikeCount`);

ALTER TABLE `products` DROP COLUMN `legacyLikeCount`;
