export function rankAutomaticallyFeatured(products, limit = 5) {
  return products
    .map((product) => ({
      id: product.id,
      realLikes: Number(product._count?.likes || 0),
      historicalBaseline: Math.max(0, Number(product.popularityBaseline || 0)),
    }))
    .map((product) => ({ ...product, score: product.realLikes + product.historicalBaseline }))
    .filter((product) => product.score > 0)
    .sort((a, b) => b.score - a.score || b.realLikes - a.realLikes || a.id - b.id)
    .slice(0, Math.max(0, limit));
}
