CREATE TABLE `suppliers` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `taxId` VARCHAR(30) NULL,
  `email` VARCHAR(191) NULL,
  `phone` VARCHAR(30) NULL,
  `leadTimeDays` INTEGER NOT NULL DEFAULT 1,
  `notes` VARCHAR(500) NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `suppliers_code_key`(`code`),
  INDEX `suppliers_active_name_idx`(`active`, `name`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `supplier_ingredients` (
  `supplierId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `supplierSku` VARCHAR(100) NULL,
  `unitCost` DECIMAL(12,4) NOT NULL DEFAULT 0,
  `minimumOrder` DECIMAL(16,4) NOT NULL DEFAULT 0,
  `preferred` BOOLEAN NOT NULL DEFAULT false,
  INDEX `supplier_ingredients_ingredientId_preferred_idx`(`ingredientId`, `preferred`),
  PRIMARY KEY (`supplierId`, `ingredientId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `purchase_orders` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `folio` VARCHAR(50) NOT NULL,
  `branchId` INTEGER NOT NULL,
  `supplierId` INTEGER NOT NULL,
  `status` ENUM('DRAFT','SENT','PARTIALLY_RECEIVED','RECEIVED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  `expectedAt` DATETIME(3) NULL,
  `notes` VARCHAR(500) NULL,
  `createdById` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `purchase_orders_folio_key`(`folio`),
  INDEX `purchase_orders_branchId_status_expectedAt_idx`(`branchId`, `status`, `expectedAt`),
  INDEX `purchase_orders_supplierId_createdAt_idx`(`supplierId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `purchase_order_lines` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `purchaseOrderId` INTEGER NOT NULL,
  `ingredientId` INTEGER NOT NULL,
  `orderedQuantity` DECIMAL(16,4) NOT NULL,
  `receivedQuantity` DECIMAL(16,4) NOT NULL DEFAULT 0,
  `unitCost` DECIMAL(12,4) NOT NULL DEFAULT 0,
  UNIQUE INDEX `purchase_order_lines_purchaseOrderId_ingredientId_key`(`purchaseOrderId`, `ingredientId`),
  INDEX `purchase_order_lines_ingredientId_idx`(`ingredientId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `purchase_receipts` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `purchaseOrderId` INTEGER NOT NULL,
  `idempotencyKey` VARCHAR(120) NOT NULL,
  `receivedById` INTEGER NOT NULL,
  `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `notes` VARCHAR(500) NULL,
  UNIQUE INDEX `purchase_receipts_purchaseOrderId_idempotencyKey_key`(`purchaseOrderId`, `idempotencyKey`),
  INDEX `purchase_receipts_receivedAt_idx`(`receivedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `purchase_receipt_lines` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `purchaseReceiptId` INTEGER NOT NULL,
  `purchaseOrderLineId` INTEGER NOT NULL,
  `lotId` INTEGER NOT NULL,
  `quantity` DECIMAL(16,4) NOT NULL,
  `unitCost` DECIMAL(12,4) NOT NULL,
  UNIQUE INDEX `purchase_receipt_lines_purchaseReceiptId_purchaseOrderLineId_key`(`purchaseReceiptId`, `purchaseOrderLineId`),
  INDEX `purchase_receipt_lines_lotId_idx`(`lotId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `supplier_ingredients` ADD CONSTRAINT `supplier_ingredients_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `supplier_ingredients` ADD CONSTRAINT `supplier_ingredients_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_order_lines` ADD CONSTRAINT `purchase_order_lines_purchaseOrderId_fkey` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `purchase_order_lines` ADD CONSTRAINT `purchase_order_lines_ingredientId_fkey` FOREIGN KEY (`ingredientId`) REFERENCES `ingredients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_receipts` ADD CONSTRAINT `purchase_receipts_purchaseOrderId_fkey` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_receipts` ADD CONSTRAINT `purchase_receipts_receivedById_fkey` FOREIGN KEY (`receivedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_purchaseReceiptId_fkey` FOREIGN KEY (`purchaseReceiptId`) REFERENCES `purchase_receipts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_purchaseOrderLineId_fkey` FOREIGN KEY (`purchaseOrderLineId`) REFERENCES `purchase_order_lines`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `inventory_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
