ALTER TABLE `purchase_orders`
  MODIFY `status` ENUM('DRAFT', 'APPROVED', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN `approvedById` INTEGER NULL,
  ADD COLUMN `approvedAt` DATETIME(3) NULL,
  ADD COLUMN `sentAt` DATETIME(3) NULL;

ALTER TABLE `purchase_receipts`
  ADD COLUMN `supplierDocumentRef` VARCHAR(100) NULL,
  ADD COLUMN `documentUrl` VARCHAR(500) NULL;

CREATE TABLE `inventory_transfers` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `folio` VARCHAR(50) NOT NULL,
  `sourceBranchId` INTEGER NOT NULL,
  `destinationBranchId` INTEGER NOT NULL,
  `status` ENUM('IN_TRANSIT', 'RECEIVED', 'CANCELLED') NOT NULL DEFAULT 'IN_TRANSIT',
  `dispatchKey` VARCHAR(120) NOT NULL,
  `receiptKey` VARCHAR(120) NULL,
  `reason` VARCHAR(500) NOT NULL,
  `notes` VARCHAR(500) NULL,
  `createdById` INTEGER NOT NULL,
  `receivedById` INTEGER NULL,
  `dispatchedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `receivedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `inventory_transfers_folio_key`(`folio`),
  UNIQUE INDEX `inventory_transfers_dispatchKey_key`(`dispatchKey`),
  UNIQUE INDEX `inventory_transfers_receiptKey_key`(`receiptKey`),
  INDEX `inventory_transfers_sourceBranchId_status_dispatchedAt_idx`(`sourceBranchId`, `status`, `dispatchedAt`),
  INDEX `inventory_transfers_destinationBranchId_status_dispatchedAt_idx`(`destinationBranchId`, `status`, `dispatchedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `inventory_transfer_lines` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `inventoryTransferId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `sourceLotId` INTEGER NOT NULL,
  `quantity` DECIMAL(16,4) NOT NULL,
  `unitCost` DECIMAL(12,4) NOT NULL,
  `destinationLotCode` VARCHAR(100) NOT NULL,
  `expiresAt` DATETIME(3) NULL,
  UNIQUE INDEX `inventory_transfer_lines_inventoryTransferId_sourceLotId_key`(`inventoryTransferId`, `sourceLotId`),
  INDEX `inventory_transfer_lines_ingredientId_idx`(`ingredientId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_approvedById_fkey` FOREIGN KEY (`approvedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `inventory_transfers` ADD CONSTRAINT `inventory_transfers_sourceBranchId_fkey` FOREIGN KEY (`sourceBranchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_transfers` ADD CONSTRAINT `inventory_transfers_destinationBranchId_fkey` FOREIGN KEY (`destinationBranchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_transfers` ADD CONSTRAINT `inventory_transfers_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_transfers` ADD CONSTRAINT `inventory_transfers_receivedById_fkey` FOREIGN KEY (`receivedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `inventory_transfer_lines` ADD CONSTRAINT `inventory_transfer_lines_inventoryTransferId_fkey` FOREIGN KEY (`inventoryTransferId`) REFERENCES `inventory_transfers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `inventory_transfer_lines` ADD CONSTRAINT `inventory_transfer_lines_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_transfer_lines` ADD CONSTRAINT `inventory_transfer_lines_sourceLotId_fkey` FOREIGN KEY (`sourceLotId`) REFERENCES `inventory_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
