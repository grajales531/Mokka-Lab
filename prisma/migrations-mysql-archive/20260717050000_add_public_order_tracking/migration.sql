ALTER TABLE `orders`
  ADD COLUMN `trackingTokenHash` CHAR(64) NULL,
  ADD COLUMN `trackingTokenExpiresAt` DATETIME(3) NULL;

CREATE UNIQUE INDEX `orders_trackingTokenHash_key` ON `orders`(`trackingTokenHash`);
CREATE INDEX `orders_trackingTokenExpiresAt_idx` ON `orders`(`trackingTokenExpiresAt`);
