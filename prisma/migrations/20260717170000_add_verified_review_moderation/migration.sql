DELETE older_review
FROM `product_reviews` AS older_review
INNER JOIN `product_reviews` AS newer_review
  ON older_review.`userId` = newer_review.`userId`
  AND older_review.`productId` = newer_review.`productId`
  AND older_review.`id` < newer_review.`id`
WHERE older_review.`userId` IS NOT NULL;

ALTER TABLE `product_reviews`
  ADD COLUMN `orderId` INTEGER NULL,
  ADD COLUMN `verifiedPurchase` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `status` ENUM('PUBLISHED','HIDDEN') NOT NULL DEFAULT 'PUBLISHED',
  ADD COLUMN `moderationReason` VARCHAR(500) NULL,
  ADD COLUMN `moderatedById` INTEGER NULL,
  ADD COLUMN `moderatedAt` DATETIME(3) NULL,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

CREATE UNIQUE INDEX `product_reviews_userId_productId_key`
  ON `product_reviews`(`userId`, `productId`);
CREATE INDEX `product_reviews_status_createdAt_idx`
  ON `product_reviews`(`status`, `createdAt`);
CREATE INDEX `product_reviews_orderId_idx`
  ON `product_reviews`(`orderId`);
CREATE INDEX `product_reviews_moderatedById_idx`
  ON `product_reviews`(`moderatedById`);

ALTER TABLE `product_reviews`
  ADD CONSTRAINT `product_reviews_orderId_fkey`
    FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `product_reviews_moderatedById_fkey`
    FOREIGN KEY (`moderatedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
