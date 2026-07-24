ALTER TABLE `notification_deliveries`
  ADD COLUMN `providerReference` VARCHAR(191) NULL,
  ADD INDEX `notification_deliveries_providerReference_idx`(`providerReference`);
