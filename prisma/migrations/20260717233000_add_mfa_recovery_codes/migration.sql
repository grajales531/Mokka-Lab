ALTER TABLE `users`
  ADD COLUMN `mfaRecoveryCodeHashes` JSON NULL AFTER `mfaSecretCipher`;
