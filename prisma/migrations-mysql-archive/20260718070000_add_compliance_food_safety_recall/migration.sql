CREATE TABLE `compliance_controls` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(80) NOT NULL,
    `domain` ENUM('FOOD_SAFETY', 'ACCESSIBILITY', 'CYBERSECURITY', 'REGULATORY', 'CONTINUITY') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    `status` ENUM('OPEN', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `ownerUserId` INTEGER NULL,
    `dueAt` DATETIME(3) NULL,
    `frequencyDays` INTEGER NULL,
    `evidenceUrl` VARCHAR(500) NULL,
    `notes` TEXT NULL,
    `lastReviewedAt` DATETIME(3) NULL,
    `nextReviewAt` DATETIME(3) NULL,
    `createdById` INTEGER NOT NULL,
    `completedById` INTEGER NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `compliance_controls_code_key`(`code`),
    INDEX `compliance_controls_domain_status_dueAt_idx`(`domain`, `status`, `dueAt`),
    INDEX `compliance_controls_ownerUserId_status_idx`(`ownerUserId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `food_safety_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` ENUM('RECEIVING_TEMPERATURE', 'STORAGE_TEMPERATURE', 'CLEANING_SANITIZATION', 'PEST_CONTROL', 'STAFF_ILLNESS', 'HEALTH_INSPECTION', 'ALLERGEN_PREPARATION') NOT NULL,
    `branchId` INTEGER NOT NULL,
    `lotId` INTEGER NULL,
    `value` DECIMAL(10, 3) NULL,
    `unit` VARCHAR(20) NULL,
    `minimumAllowed` DECIMAL(10, 3) NULL,
    `maximumAllowed` DECIMAL(10, 3) NULL,
    `passed` BOOLEAN NOT NULL,
    `details` TEXT NOT NULL,
    `correctiveAction` TEXT NULL,
    `evidenceUrl` VARCHAR(500) NULL,
    `recordedById` INTEGER NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `food_safety_logs_branchId_type_occurredAt_idx`(`branchId`, `type`, `occurredAt`),
    INDEX `food_safety_logs_lotId_occurredAt_idx`(`lotId`, `occurredAt`),
    INDEX `food_safety_logs_passed_occurredAt_idx`(`passed`, `occurredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `product_recalls` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `folio` VARCHAR(80) NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'CLOSED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `verifiedInstructions` TEXT NULL,
    `authorityReference` VARCHAR(191) NULL,
    `rootCause` TEXT NULL,
    `correctiveAction` TEXT NULL,
    `createdById` INTEGER NOT NULL,
    `closedById` INTEGER NULL,
    `activatedAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `product_recalls_folio_key`(`folio`),
    INDEX `product_recalls_status_severity_createdAt_idx`(`status`, `severity`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `product_recall_lots` (
    `recallId` INTEGER NOT NULL,
    `lotId` INTEGER NOT NULL,
    `previousLotStatus` ENUM('ACTIVE', 'DEPLETED', 'EXPIRED', 'QUARANTINED') NOT NULL,
    `quantityAtStart` DECIMAL(16, 4) NOT NULL,
    `quantityRecovered` DECIMAL(16, 4) NOT NULL DEFAULT 0,
    `disposition` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    INDEX `product_recall_lots_lotId_idx`(`lotId`),
    PRIMARY KEY (`recallId`, `lotId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `compliance_controls` ADD CONSTRAINT `compliance_controls_ownerUserId_fkey` FOREIGN KEY (`ownerUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `compliance_controls` ADD CONSTRAINT `compliance_controls_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `compliance_controls` ADD CONSTRAINT `compliance_controls_completedById_fkey` FOREIGN KEY (`completedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `food_safety_logs` ADD CONSTRAINT `food_safety_logs_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `food_safety_logs` ADD CONSTRAINT `food_safety_logs_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `inventory_lots`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `food_safety_logs` ADD CONSTRAINT `food_safety_logs_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `product_recalls` ADD CONSTRAINT `product_recalls_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `product_recalls` ADD CONSTRAINT `product_recalls_closedById_fkey` FOREIGN KEY (`closedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `product_recall_lots` ADD CONSTRAINT `product_recall_lots_recallId_fkey` FOREIGN KEY (`recallId`) REFERENCES `product_recalls`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `product_recall_lots` ADD CONSTRAINT `product_recall_lots_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `inventory_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
