CREATE TABLE `cash_shifts` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `branchId` INTEGER NOT NULL,
  `registerCode` VARCHAR(50) NOT NULL,
  `openKey` VARCHAR(120) NULL,
  `status` ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  `version` INTEGER NOT NULL DEFAULT 0,
  `openingFloat` DECIMAL(10, 2) NOT NULL,
  `countedCash` DECIMAL(10, 2) NULL,
  `difference` DECIMAL(10, 2) NULL,
  `openingNotes` VARCHAR(500) NULL,
  `closingNotes` VARCHAR(500) NULL,
  `openedById` INTEGER NOT NULL,
  `closedById` INTEGER NULL,
  `openedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `closedAt` DATETIME(3) NULL,
  UNIQUE INDEX `cash_shifts_openKey_key`(`openKey`),
  INDEX `cash_shifts_branchId_registerCode_status_openedAt_idx`(`branchId`, `registerCode`, `status`, `openedAt`),
  INDEX `cash_shifts_openedById_openedAt_idx`(`openedById`, `openedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `cash_movements` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `cashShiftId` INTEGER NOT NULL,
  `type` ENUM('OPENING_FLOAT', 'CASH_SALE', 'CASH_REFUND', 'CASH_IN', 'CASH_OUT', 'ADJUSTMENT') NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `orderId` INTEGER NULL,
  `paymentId` INTEGER NULL,
  `actorUserId` INTEGER NOT NULL,
  `idempotencyKey` VARCHAR(100) NOT NULL,
  `reason` VARCHAR(500) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `cash_movements_cashShiftId_idempotencyKey_key`(`cashShiftId`, `idempotencyKey`),
  INDEX `cash_movements_cashShiftId_createdAt_idx`(`cashShiftId`, `createdAt`),
  INDEX `cash_movements_orderId_idx`(`orderId`),
  INDEX `cash_movements_paymentId_idx`(`paymentId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `cash_shifts` ADD CONSTRAINT `cash_shifts_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `cash_shifts` ADD CONSTRAINT `cash_shifts_openedById_fkey` FOREIGN KEY (`openedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `cash_shifts` ADD CONSTRAINT `cash_shifts_closedById_fkey` FOREIGN KEY (`closedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cash_movements` ADD CONSTRAINT `cash_movements_cashShiftId_fkey` FOREIGN KEY (`cashShiftId`) REFERENCES `cash_shifts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `cash_movements` ADD CONSTRAINT `cash_movements_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cash_movements` ADD CONSTRAINT `cash_movements_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cash_movements` ADD CONSTRAINT `cash_movements_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
