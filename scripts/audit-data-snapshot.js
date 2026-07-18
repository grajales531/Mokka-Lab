import { prisma } from "../db/prisma.js";

const counts = {
  users: await prisma.user.count(),
  products: await prisma.product.count(),
  branches: await prisma.branch.count(),
  orders: await prisma.order.count(),
  payments: await prisma.payment.count(),
  likes: await prisma.productLike.count(),
  favorites: await prisma.productFavorite.count(),
  reviews: await prisma.productReview.count(),
  customerSuggestions: await prisma.customerSuggestion.count(),
  supportTickets: await prisma.supportTicket.count(),
  auditEvents: await prisma.auditEvent.count(),
};

const products = await prisma.product.findMany({
  select: {
    id: true,
    name: true,
    category: true,
    categoryEntity: { select: { name: true } },
    stock: true,
    legacyLikeCount: true,
    featuredAutomatic: true,
    _count: {
      select: {
        likes: true,
        allowedExtrasFrom: true,
        modifierGroups: true,
        recipeVersions: true,
      },
    },
    branchOffers: { select: { stock: true, branchId: true } },
  },
});

const snapshot = {
  generatedAt: new Date().toISOString(),
  counts,
  legacy: {
    productsWithLegacyLikes: products.filter((product) => product.legacyLikeCount > 0).length,
    legacyLikeSum: products.reduce((sum, product) => sum + product.legacyLikeCount, 0),
    categoryMismatch: products
      .filter((product) => product.categoryEntity?.name && product.categoryEntity.name !== product.category)
      .map((product) => ({ id: product.id, text: product.category, entity: product.categoryEntity.name })),
    featuredAutomatic: products
      .filter((product) => product.featuredAutomatic)
      .map((product) => ({
        id: product.id,
        name: product.name,
        totalLikes: product.legacyLikeCount + product._count.likes,
      })),
    productsWithAllowedExtras: products.filter((product) => product._count.allowedExtrasFrom > 0).length,
    allowedExtraLinks: products.reduce((sum, product) => sum + product._count.allowedExtrasFrom, 0),
    productsWithModifierGroups: products.filter((product) => product._count.modifierGroups > 0).length,
    productsWithRecipes: products.filter((product) => product._count.recipeVersions > 0).length,
    stockDivergences: products.filter((product) =>
      product.branchOffers.some((offer) => Number(offer.stock) !== Number(product.stock)),
    ).length,
  },
  cardTest: {
    payments: await prisma.payment.count({ where: { method: "CARD_TEST" } }),
    paid: await prisma.payment.count({ where: { method: "CARD_TEST", status: "PAID" } }),
  },
  suggestionStatus: await prisma.customerSuggestion.groupBy({ by: ["status"], _count: { _all: true } }),
  supportTypes: await prisma.supportTicket.groupBy({ by: ["type"], _count: { _all: true } }),
};

console.log(JSON.stringify(snapshot, null, 2));
await prisma.$disconnect();
