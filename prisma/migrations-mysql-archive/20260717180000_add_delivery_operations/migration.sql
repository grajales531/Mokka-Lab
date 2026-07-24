CREATE TABLE `courier_profiles` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` INTEGER NOT NULL,
  `branchId` INTEGER NOT NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `availability` ENUM('AVAILABLE','OFFLINE','ON_DELIVERY') NOT NULL DEFAULT 'AVAILABLE',
  `vehicleType` VARCHAR(80) NULL,
  `vehiclePlate` VARCHAR(30) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `courier_profiles_userId_key`(`userId`),
  INDEX `courier_profiles_branchId_active_availability_idx`(`branchId`, `active`, `availability`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `delivery_assignments` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `orderId` INTEGER NOT NULL,
  `branchId` INTEGER NOT NULL,
  `courierProfileId` INTEGER NULL,
  `status` ENUM('PENDING_ASSIGNMENT','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING_ASSIGNMENT',
  `version` INTEGER NOT NULL DEFAULT 0,
  `assignedById` INTEGER NULL,
  `assignedAt` DATETIME(3) NULL,
  `pickedUpAt` DATETIME(3) NULL,
  `inTransitAt` DATETIME(3) NULL,
  `deliveredAt` DATETIME(3) NULL,
  `failedAt` DATETIME(3) NULL,
  `accessExpiresAt` DATETIME(3) NULL,
  `deliveryNotes` VARCHAR(500) NULL,
  `failureReason` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `delivery_assignments_orderId_key`(`orderId`),
  INDEX `delivery_assignments_branchId_status_createdAt_idx`(`branchId`, `status`, `createdAt`),
  INDEX `delivery_assignments_courierProfileId_status_idx`(`courierProfileId`, `status`),
  INDEX `delivery_assignments_accessExpiresAt_idx`(`accessExpiresAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `delivery_events` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `deliveryAssignmentId` INTEGER NOT NULL,
  `status` ENUM('PENDING_ASSIGNMENT','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED','FAILED','CANCELLED') NOT NULL,
  `actorUserId` INTEGER NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `delivery_events_deliveryAssignmentId_createdAt_idx`(`deliveryAssignmentId`, `createdAt`),
  INDEX `delivery_events_actorUserId_createdAt_idx`(`actorUserId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `courier_profiles`
  ADD CONSTRAINT `courier_profiles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `courier_profiles_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `delivery_assignments`
  ADD CONSTRAINT `delivery_assignments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `delivery_assignments_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `delivery_assignments_courierProfileId_fkey` FOREIGN KEY (`courierProfileId`) REFERENCES `courier_profiles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `delivery_assignments_assignedById_fkey` FOREIGN KEY (`assignedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `delivery_events`
  ADD CONSTRAINT `delivery_events_deliveryAssignmentId_fkey` FOREIGN KEY (`deliveryAssignmentId`) REFERENCES `delivery_assignments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `delivery_events_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
