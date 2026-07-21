ALTER TABLE `orders`
  ADD COLUMN `scheduledFor` DATETIME(3) NULL,
  ADD COLUMN `fulfillmentDetails` JSON NULL,
  ADD COLUMN `customerNotes` VARCHAR(500) NULL;

CREATE INDEX `orders_branchId_scheduledFor_idx` ON `orders`(`branchId`, `scheduledFor`);
