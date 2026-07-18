CREATE TABLE `production_stations` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `branchId` INTEGER NOT NULL,
  `code` VARCHAR(80) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `color` VARCHAR(20) NOT NULL DEFAULT '#D4A373',
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `production_stations_branchId_code_key`(`branchId`, `code`),
  INDEX `production_stations_branchId_active_sortOrder_idx`(`branchId`, `active`, `sortOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `product_station_rules` (
  `productId` INTEGER NOT NULL,
  `stationId` INTEGER NOT NULL,
  INDEX `product_station_rules_stationId_idx`(`stationId`),
  PRIMARY KEY (`productId`, `stationId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `production_orders` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `orderId` INTEGER NOT NULL,
  `status` ENUM('AWAITING', 'ACCEPTED', 'REJECTED') NOT NULL DEFAULT 'AWAITING',
  `version` INTEGER NOT NULL DEFAULT 0,
  `acceptedById` INTEGER NULL,
  `acceptedAt` DATETIME(3) NULL,
  `rejectedAt` DATETIME(3) NULL,
  `rejectionReason` VARCHAR(500) NULL,
  `promisedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `production_orders_orderId_key`(`orderId`),
  INDEX `production_orders_status_createdAt_idx`(`status`, `createdAt`),
  INDEX `production_orders_acceptedById_acceptedAt_idx`(`acceptedById`, `acceptedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `production_tasks` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `productionOrderId` INTEGER NOT NULL,
  `orderItemId` INTEGER NOT NULL,
  `stationId` INTEGER NOT NULL,
  `status` ENUM('QUEUED', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
  `version` INTEGER NOT NULL DEFAULT 0,
  `quantity` INTEGER NOT NULL,
  `assigneeId` INTEGER NULL,
  `remakeCount` INTEGER NOT NULL DEFAULT 0,
  `preparationNotes` VARCHAR(500) NULL,
  `startedAt` DATETIME(3) NULL,
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `production_tasks_productionOrderId_orderItemId_stationId_key`(`productionOrderId`, `orderItemId`, `stationId`),
  INDEX `production_tasks_stationId_status_createdAt_idx`(`stationId`, `status`, `createdAt`),
  INDEX `production_tasks_assigneeId_status_idx`(`assigneeId`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `production_issues` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `productionOrderId` INTEGER NOT NULL,
  `productionTaskId` INTEGER NULL,
  `type` ENUM('OUT_OF_STOCK', 'SUBSTITUTION', 'REMAKE', 'QUALITY') NOT NULL,
  `status` ENUM('OPEN', 'RESOLVED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
  `description` VARCHAR(500) NOT NULL,
  `substitution` VARCHAR(500) NULL,
  `priceAdjustment` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  `reportedById` INTEGER NULL,
  `resolvedById` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `resolvedAt` DATETIME(3) NULL,
  INDEX `production_issues_productionOrderId_status_createdAt_idx`(`productionOrderId`, `status`, `createdAt`),
  INDEX `production_issues_productionTaskId_status_idx`(`productionTaskId`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `production_stations` ADD CONSTRAINT `production_stations_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `product_station_rules` ADD CONSTRAINT `product_station_rules_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `product_station_rules` ADD CONSTRAINT `product_station_rules_stationId_fkey` FOREIGN KEY (`stationId`) REFERENCES `production_stations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `production_orders` ADD CONSTRAINT `production_orders_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `production_orders` ADD CONSTRAINT `production_orders_acceptedById_fkey` FOREIGN KEY (`acceptedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `production_tasks` ADD CONSTRAINT `production_tasks_productionOrderId_fkey` FOREIGN KEY (`productionOrderId`) REFERENCES `production_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `production_tasks` ADD CONSTRAINT `production_tasks_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `production_tasks` ADD CONSTRAINT `production_tasks_stationId_fkey` FOREIGN KEY (`stationId`) REFERENCES `production_stations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `production_tasks` ADD CONSTRAINT `production_tasks_assigneeId_fkey` FOREIGN KEY (`assigneeId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `production_issues` ADD CONSTRAINT `production_issues_productionOrderId_fkey` FOREIGN KEY (`productionOrderId`) REFERENCES `production_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `production_issues` ADD CONSTRAINT `production_issues_productionTaskId_fkey` FOREIGN KEY (`productionTaskId`) REFERENCES `production_tasks`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `production_issues` ADD CONSTRAINT `production_issues_reportedById_fkey` FOREIGN KEY (`reportedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `production_issues` ADD CONSTRAINT `production_issues_resolvedById_fkey` FOREIGN KEY (`resolvedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
