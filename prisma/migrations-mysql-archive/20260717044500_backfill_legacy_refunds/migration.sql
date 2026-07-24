INSERT INTO `refunds` (`paymentId`,`requestedByUserId`,`idempotencyKey`,`providerReference`,`status`,`amount`,`currency`,`reason`,`completedAt`,`createdAt`,`updatedAt`)
SELECT `id`, NULL, CONCAT('legacy-refund-',`id`), `externalReference`, 'SUCCEEDED', `amount`, 'MXN', 'Reembolso migrado desde el estado histórico', COALESCE(`updatedAt`,`paidAt`,`createdAt`), `createdAt`, `updatedAt`
FROM `payments`
WHERE `status`='REFUNDED' AND `refundedAmount`=0;

INSERT INTO `refund_items` (`refundId`,`orderItemId`,`description`,`quantity`,`amount`)
SELECT `refunds`.`id`, NULL, 'Reembolso histórico consolidado', 1, `refunds`.`amount`
FROM `refunds`
WHERE `refunds`.`idempotencyKey` LIKE 'legacy-refund-%';

INSERT INTO `payment_events` (`paymentId`,`type`,`payload`,`createdAt`)
SELECT `paymentId`, 'PAYMENT_REFUNDED', JSON_OBJECT('source','legacy-refund-backfill','refundId',`id`,`amount`,`amount`), `createdAt`
FROM `refunds`
WHERE `idempotencyKey` LIKE 'legacy-refund-%';

UPDATE `payments` SET `refundedAmount`=`amount`, `version`=`version`+1 WHERE `status`='REFUNDED' AND `refundedAmount`=0;
