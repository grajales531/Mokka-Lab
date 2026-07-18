ALTER TABLE `production_stations` ADD COLUMN `capacity` INTEGER NOT NULL DEFAULT 10;

CREATE TABLE `operational_pauses` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `branchId` INTEGER NOT NULL,
  `scope` ENUM('BRANCH', 'FULFILLMENT', 'STATION') NOT NULL,
  `fulfillmentMode` ENUM('PICKUP', 'DINE_IN', 'DELIVERY') NULL,
  `stationId` INTEGER NULL,
  `reason` VARCHAR(500) NOT NULL,
  `startsAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `endsAt` DATETIME(3) NULL,
  `endedAt` DATETIME(3) NULL,
  `createdById` INTEGER NOT NULL,
  `endedById` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `operational_pauses_branchId_scope_startsAt_endsAt_endedAt_idx`(`branchId`, `scope`, `startsAt`, `endsAt`, `endedAt`),
  INDEX `operational_pauses_stationId_startsAt_endsAt_endedAt_idx`(`stationId`, `startsAt`, `endsAt`, `endedAt`),
  INDEX `operational_pauses_fulfillmentMode_startsAt_endsAt_endedAt_idx`(`fulfillmentMode`, `startsAt`, `endsAt`, `endedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `operational_pauses` ADD CONSTRAINT `operational_pauses_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `operational_pauses` ADD CONSTRAINT `operational_pauses_stationId_fkey` FOREIGN KEY (`stationId`) REFERENCES `production_stations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `operational_pauses` ADD CONSTRAINT `operational_pauses_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `operational_pauses` ADD CONSTRAINT `operational_pauses_endedById_fkey` FOREIGN KEY (`endedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
