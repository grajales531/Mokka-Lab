ALTER TABLE `payments`
  MODIFY `method` ENUM('CASH', 'CARD', 'CARD_TEST') NOT NULL,
  ADD COLUMN `checkoutReference` VARCHAR(191) NULL AFTER `refundedAmount`;

CREATE INDEX `payments_provider_checkoutReference_idx`
  ON `payments`(`provider`, `checkoutReference`);
