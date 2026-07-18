CREATE TABLE `security_rate_limits` (
  `keyHash` CHAR(64) NOT NULL,
  `scope` VARCHAR(80) NOT NULL,
  `count` INTEGER NOT NULL DEFAULT 1,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `security_rate_limits_scope_expiresAt_idx`(`scope`, `expiresAt`),
  INDEX `security_rate_limits_expiresAt_idx`(`expiresAt`),
  PRIMARY KEY (`keyHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
