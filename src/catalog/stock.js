import { projectedProductStock } from "./context.js";

export async function syncLegacyProductStockProjection(database, productIds) {
  const ids = [...new Set(productIds.filter((id) => Number.isInteger(Number(id))).map(Number))];
  if (!ids.length) return;
  const offers = await database.branchProductOffer.findMany({
    where: { productId: { in: ids }, active: true },
    select: { productId: true, stock: true, active: true },
  });
  const byProduct = new Map(ids.map((id) => [id, []]));
  for (const offer of offers) byProduct.get(offer.productId)?.push(offer);
  for (const productId of ids) {
    await database.product.updateMany({
      where: { id: productId },
      data: { stock: projectedProductStock(byProduct.get(productId)) },
    });
  }
}
