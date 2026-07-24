CREATE TABLE `support_tickets` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `folio` VARCHAR(40) NOT NULL,
  `userId` INTEGER NOT NULL,
  `orderId` INTEGER NULL,
  `branchId` INTEGER NULL,
  `assignedToId` INTEGER NULL,
  `type` ENUM('GENERAL','ORDER_ISSUE','PAYMENT','DELIVERY','PRODUCT_QUALITY','ACCOUNT') NOT NULL,
  `priority` ENUM('LOW','NORMAL','HIGH','URGENT') NOT NULL DEFAULT 'NORMAL',
  `status` ENUM('OPEN','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED') NOT NULL DEFAULT 'OPEN',
  `subject` VARCHAR(180) NOT NULL,
  `description` TEXT NOT NULL,
  `slaDueAt` DATETIME(3) NOT NULL,
  `resolvedAt` DATETIME(3) NULL,
  `closedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `support_tickets_folio_key`(`folio`),
  INDEX `support_tickets_userId_createdAt_idx`(`userId`,`createdAt`),
  INDEX `support_tickets_branchId_status_priority_slaDueAt_idx`(`branchId`,`status`,`priority`,`slaDueAt`),
  INDEX `support_tickets_assignedToId_status_idx`(`assignedToId`,`status`),
  INDEX `support_tickets_orderId_idx`(`orderId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `support_messages` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `ticketId` INTEGER NOT NULL,
  `authorId` INTEGER NULL,
  `visibility` ENUM('PUBLIC','INTERNAL') NOT NULL DEFAULT 'PUBLIC',
  `body` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `support_messages_ticketId_visibility_createdAt_idx`(`ticketId`,`visibility`,`createdAt`),
  INDEX `support_messages_authorId_createdAt_idx`(`authorId`,`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `support_tickets`
  ADD CONSTRAINT `support_tickets_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `support_tickets_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `support_tickets_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `support_tickets_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `support_messages`
  ADD CONSTRAINT `support_messages_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `support_tickets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `support_messages_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
