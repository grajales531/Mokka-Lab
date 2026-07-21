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
  complianceControls: await prisma.complianceControl.count(),
  foodSafetyLogs: await prisma.foodSafetyLog.count(),
  productRecalls: await prisma.productRecall.count(),
  nutritionProfiles: await prisma.productNutritionProfile.count(),
};

const products = await prisma.product.findMany({
  select: {
    id: true,
    name: true,
    category: true,
    categoryEntity: { select: { name: true } },
    stock: true,
    popularityBaseline: true,
    featuredAutomatic: true,
    featuredAutomaticCalculatedAt: true,
    allowedExtrasFrom: { select: { extraId: true } },
    _count: {
      select: {
        likes: true,
        allowedExtrasFrom: true,
        addonGroups: true,
        modifierGroups: true,
        recipeVersions: true,
      },
    },
    branchOffers: { select: { stock: true, branchId: true, channel: true, active: true } },
    addonGroups: { select: { group: { select: { active: true, items: { where: { active: true }, select: { extraProductId: true } } } } } },
  },
});

const automatedTestUserWhere = {
  OR: [
    { email: { startsWith: "smoke-" } },
    { username: { startsWith: "smoke-" } },
    { username: { startsWith: "mfa-enroll-" } },
  ],
};

const snapshot = {
  generatedAt: new Date().toISOString(),
  counts,
  dataIntegrity: {
    productsWithHistoricalPopularity: products.filter((product) => product.popularityBaseline > 0).length,
    historicalPopularitySum: products.reduce((sum, product) => sum + product.popularityBaseline, 0),
    productsWithoutCategory: products.filter((product) => !product.categoryEntity).map((product) => ({ id: product.id, name: product.name })),
    categoryProjectionDrift: products
      .filter((product) => product.categoryEntity && product.categoryEntity.name !== product.category)
      .map((product) => ({ id: product.id, text: product.category, entity: product.categoryEntity.name })),
    featuredAutomatic: products
      .filter((product) => product.featuredAutomatic)
      .map((product) => ({
        id: product.id,
        name: product.name,
        realLikes: product._count.likes,
        historicalBaseline: product.popularityBaseline,
        calculatedAt: product.featuredAutomaticCalculatedAt,
      })),
    featuredWithoutCalculationTimestamp: products.filter((product) => product.featuredAutomatic && !product.featuredAutomaticCalculatedAt).length,
    productsWithAllowedExtras: products.filter((product) => product._count.allowedExtrasFrom > 0).length,
    allowedExtraLinks: products.reduce((sum, product) => sum + product._count.allowedExtrasFrom, 0),
    productsWithAddonGroups: products.filter((product) => product._count.addonGroups > 0).length,
    addonGroupLinks: products.reduce((sum, product) => sum + product._count.addonGroups, 0),
    addonProjectionDrift: products.filter((product) => {
      const projected = [...new Set(product.addonGroups.flatMap((link) => link.group.active ? link.group.items.map((item) => item.extraProductId) : []))].sort((a, b) => a - b);
      const legacy = product.allowedExtrasFrom.map((entry) => entry.extraId).sort((a, b) => a - b);
      return projected.length !== legacy.length || projected.some((id, index) => id !== legacy[index]);
    }).length,
    productsWithModifierGroups: products.filter((product) => product._count.modifierGroups > 0).length,
    productsWithRecipes: products.filter((product) => product._count.recipeVersions > 0).length,
    stockProjectionDrift: products.filter((product) => {
      const activeStocks = product.branchOffers.filter((offer) => offer.active).map((offer) => Number(offer.stock));
      return activeStocks.length && Number(product.stock) !== Math.max(...activeStocks);
    }).length,
    contextualStockDifferences: products.filter((product) =>
      new Set(product.branchOffers.filter((offer) => offer.active).map((offer) => Number(offer.stock))).size > 1,
    ).length,
    productsWithoutActiveOffers: products.filter((product) => !product.branchOffers.some((offer) => offer.active)).length,
  },
  cardTest: {
    payments: await prisma.payment.count({ where: { method: "CARD_TEST" } }),
    paid: await prisma.payment.count({ where: { method: "CARD_TEST", status: "PAID" } }),
  },
  automatedTestResidue: {
    users: await prisma.user.count({ where: automatedTestUserWhere }),
    orders: await prisma.order.count({ where: { user: automatedTestUserWhere } }),
    products: await prisma.product.count({ where: { name: { startsWith: "smoke-" } } }),
    categories: await prisma.category.count({ where: { slug: { startsWith: "smoke-" } } }),
    modifierGroups: await prisma.modifierGroup.count({ where: { code: { startsWith: "smoke-" } } }),
    ingredients: await prisma.ingredient.count({ where: { sku: { startsWith: "smoke-" } } }),
    suppliers: await prisma.supplier.count({ where: { code: { startsWith: "smoke-" } } }),
    promotions: await prisma.promotion.count({ where: { code: { startsWith: "smoke-" } } }),
  },
  suggestionStatus: await prisma.customerSuggestion.groupBy({ by: ["status"], _count: { _all: true } }),
  supportTypes: await prisma.supportTicket.groupBy({ by: ["type"], _count: { _all: true } }),
  compliance: {
    controlsByDomainAndStatus: await prisma.complianceControl.groupBy({ by: ["domain", "status"], _count: { _all: true } }),
    recallsByStatus: await prisma.productRecall.groupBy({ by: ["status"], _count: { _all: true } }),
    allergyOrdersByStatus: await prisma.order.groupBy({ where: { dietaryDeclarationType: "ALLERGY" }, by: ["allergenHandlingStatus"], _count: { _all: true } }),
    activeProducts: await prisma.product.count({ where: { active: true } }),
    activeProductsWithVerifiedNutrition: await prisma.product.count({ where: { active: true, nutritionProfile: { isNot: null } } }),
  },
};

console.log(JSON.stringify(snapshot, null, 2));
await prisma.$disconnect();
