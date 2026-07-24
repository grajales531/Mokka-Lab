CREATE TABLE `notification_preferences` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `userId` INTEGER NOT NULL,
  `inAppEnabled` BOOLEAN NOT NULL DEFAULT true, `emailEnabled` BOOLEAN NOT NULL DEFAULT true,
  `orderUpdates` BOOLEAN NOT NULL DEFAULT true, `deliveryUpdates` BOOLEAN NOT NULL DEFAULT true,
  `supportUpdates` BOOLEAN NOT NULL DEFAULT true, `marketing` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `notification_preferences_userId_key`(`userId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `notification_templates` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `code` VARCHAR(100) NOT NULL, `eventType` VARCHAR(100) NOT NULL,
  `channel` ENUM('IN_APP','EMAIL') NOT NULL, `subjectTemplate` VARCHAR(255) NULL, `bodyTemplate` TEXT NOT NULL,
  `active` BOOLEAN NOT NULL DEFAULT true, `version` INTEGER NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `notification_templates_code_channel_key`(`code`,`channel`),
  INDEX `notification_templates_eventType_channel_active_idx`(`eventType`,`channel`,`active`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `notification_deliveries` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `userId` INTEGER NOT NULL, `templateId` INTEGER NULL,
  `channel` ENUM('IN_APP','EMAIL') NOT NULL, `eventType` VARCHAR(100) NOT NULL,
  `status` ENUM('PENDING','PROCESSING','SENT','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `destination` VARCHAR(255) NULL, `subject` VARCHAR(255) NULL, `body` TEXT NOT NULL, `payload` JSON NULL,
  `idempotencyKey` VARCHAR(191) NOT NULL, `attempts` INTEGER NOT NULL DEFAULT 0, `maxAttempts` INTEGER NOT NULL DEFAULT 5,
  `nextAttemptAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `lastAttemptAt` DATETIME(3) NULL,
  `sentAt` DATETIME(3) NULL, `readAt` DATETIME(3) NULL, `lastError` VARCHAR(1000) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `notification_deliveries_idempotencyKey_key`(`idempotencyKey`),
  INDEX `notification_deliveries_status_nextAttemptAt_createdAt_idx`(`status`,`nextAttemptAt`,`createdAt`),
  INDEX `notification_deliveries_userId_channel_sentAt_readAt_idx`(`userId`,`channel`,`sentAt`,`readAt`),
  INDEX `notification_deliveries_eventType_createdAt_idx`(`eventType`,`createdAt`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `notification_preferences` ADD CONSTRAINT `notification_preferences_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `notification_deliveries` ADD CONSTRAINT `notification_deliveries_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `notification_deliveries_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `notification_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `notification_templates` (`code`,`eventType`,`channel`,`subjectTemplate`,`bodyTemplate`) VALUES
('ORDER_CREATED','ORDER_CREATED','IN_APP','Pedido {{folio}} recibido','Recibimos tu pedido {{folio}} por ${{total}}.'),
('ORDER_STATUS','ORDER_STATUS','IN_APP','Actualización de {{folio}}','Tu pedido {{folio}} cambió a {{estado}}.'),
('DELIVERY_STATUS','DELIVERY_STATUS','IN_APP','Entrega de {{folio}}','La entrega de {{folio}} cambió a {{estado}}.'),
('SUPPORT_REPLY','SUPPORT_REPLY','IN_APP','Respuesta en {{ticket}}','Tienes una nueva respuesta en el ticket {{ticket}}.'),
('ORDER_CREATED','ORDER_CREATED','EMAIL','Pedido {{folio}} recibido','Recibimos tu pedido {{folio}} por ${{total}}.'),
('ORDER_STATUS','ORDER_STATUS','EMAIL','Actualización de {{folio}}','Tu pedido {{folio}} cambió a {{estado}}.'),
('DELIVERY_STATUS','DELIVERY_STATUS','EMAIL','Entrega de {{folio}}','La entrega de {{folio}} cambió a {{estado}}.'),
('SUPPORT_REPLY','SUPPORT_REPLY','EMAIL','Respuesta en {{ticket}}','Tienes una nueva respuesta en el ticket {{ticket}}.');
