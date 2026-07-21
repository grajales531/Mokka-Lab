-- BranchProductOffer is the authoritative sellable stock for a branch/channel.
-- Product.stock remains a compatibility projection for legacy readers while
-- the remaining administration screens migrate to contextual stock.
UPDATE `products` AS `product`
INNER JOIN (
    SELECT `productId`, MAX(`stock`) AS `projectedStock`
    FROM `branch_product_offers`
    WHERE `active` = true
    GROUP BY `productId`
) AS `offer_stock` ON `offer_stock`.`productId` = `product`.`id`
SET `product`.`stock` = `offer_stock`.`projectedStock`;
