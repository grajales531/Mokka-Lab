export function registerEngagementRoutes(app, dependencies) {
  const {
    asyncRoute,
    db,
    getCatalog,
    parseId,
    productDto,
    productInclude,
    recordAudit,
    refreshAutomaticFeatured,
    requireRegisteredUser,
    requireReviewsModerate,
    requireUser,
    reviewDto,
    suggestionDto,
  } = dependencies;

  app.post("/api/productos/:id/like", requireRegisteredUser, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const product = await db.product.findFirst({ where: { id: productId, active: true } });
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    const key = { productId_userId: { productId, userId: req.session.userId } };
    const existing = await db.productLike.findUnique({ where: key });
    if (existing) await db.productLike.delete({ where: key });
    else await db.productLike.create({ data: { productId, userId: req.session.userId } });
    await refreshAutomaticFeatured();
    const count = await db.productLike.count({ where: { productId } });
    return res.json({ success: true, liked: !existing, likes: count });
  }));

  app.post("/api/productos/:id/favorito", requireUser, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const key = { productId_userId: { productId, userId: req.session.userId } };
    const existing = await db.productFavorite.findUnique({ where: key });
    if (existing) await db.productFavorite.delete({ where: key });
    else await db.productFavorite.create({ data: { productId, userId: req.session.userId } });
    return res.json({ success: true, favorite: !existing });
  }));

  app.post("/api/productos/:id/resenas", requireRegisteredUser, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const rating = Number.parseInt(req.body.estrellas || req.body.calificacion, 10);
    const comment = String(req.body.comentario || "").trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "La calificación debe estar entre 1 y 5." });
    if (comment.length < 3 || comment.length > 1000) return res.status(400).json({ error: "La reseña debe tener entre 3 y 1000 caracteres." });
    const [product, user, deliveredOrder] = await Promise.all([
      db.product.findFirst({ where: { id: productId, active: true } }),
      db.user.findUnique({ where: { id: req.session.userId } }),
      db.order.findFirst({ where: { userId: req.session.userId, status: "DELIVERED", items: { some: { productId } } }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    ]);
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    if (!deliveredOrder) return res.status(409).json({ error: "Puedes reseñar este producto después de recibir un pedido que lo incluya." });
    await db.productReview.upsert({
      where: { userId_productId: { userId: user.id, productId } },
      update: { orderId: deliveredOrder.id, displayName: user.name, photo: user.photo || null, rating, comment, verifiedPurchase: true, status: "PUBLISHED", moderationReason: null, moderatedById: null, moderatedAt: null },
      create: { productId, userId: user.id, orderId: deliveredOrder.id, displayName: user.name, photo: user.photo || null, rating, comment, verifiedPurchase: true },
    });
    const updated = await db.product.findUnique({ where: { id: productId }, include: productInclude(req.session.userId) });
    return res.json(productDto(updated));
  }));

  app.get("/api/admin/productos/:id/resenas", requireReviewsModerate, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    if (!await db.product.findUnique({ where: { id: productId } })) return res.status(404).json({ error: "Producto no encontrado." });
    const reviews = await db.productReview.findMany({ where: { productId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return res.json(reviews.map(reviewDto));
  }));

  app.put("/api/admin/productos/:productId/resenas/:reviewId/moderar", requireReviewsModerate, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.productId);
    const reviewId = parseId(req.params.reviewId);
    const status = String(req.body.estado || "").toUpperCase();
    const reason = String(req.body.motivo || "").trim();
    if (!new Set(["PUBLISHED", "HIDDEN"]).has(status)) return res.status(400).json({ error: "Estado de moderación no válido." });
    if (status === "HIDDEN" && reason.length < 5) return res.status(400).json({ error: "Indica un motivo de al menos 5 caracteres para ocultar la reseña." });
    const review = await db.productReview.findFirst({ where: { id: reviewId, productId } });
    if (!review) return res.status(404).json({ error: "Reseña no encontrada." });
    await db.$transaction(async (tx) => {
      await tx.productReview.update({ where: { id: reviewId }, data: { status, moderationReason: status === "HIDDEN" ? reason : null, moderatedById: req.session.userId, moderatedAt: new Date() } });
      await recordAudit(tx, req, { action: status === "HIDDEN" ? "PRODUCT_REVIEW_HIDDEN" : "PRODUCT_REVIEW_RESTORED", entityType: "ProductReview", entityId: reviewId, metadata: { productId, reason: status === "HIDDEN" ? reason : null } });
    });
    const reviews = await db.productReview.findMany({ where: { productId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return res.json(reviews.map(reviewDto));
  }));

  app.delete("/api/admin/productos/:id/resenas", requireReviewsModerate, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    if (!req.body.fecha) return res.status(400).json({ error: "Falta la fecha de la reseña." });
    await db.$transaction(async (tx) => {
      const deleted = await tx.productReview.updateMany({ where: { productId, createdAt: new Date(req.body.fecha) }, data: { status: "HIDDEN", moderationReason: "Ocultada desde endpoint de moderación legado", moderatedById: req.session.userId, moderatedAt: new Date() } });
      await recordAudit(tx, req, { action: "PRODUCT_REVIEW_HIDDEN_LEGACY", entityType: "ProductReview", entityId: `${productId}:${req.body.fecha}`, metadata: { productId, deletedCount: deleted.count } });
    });
    return res.json(await getCatalog(req.session.userId));
  }));

  app.post("/api/sugerencias", requireUser, asyncRoute(async (req, res) => {
    const comment = String(req.body.comentario || "").trim();
    if (!comment) return res.status(400).json({ error: "El comentario no puede estar vacío." });
    const suggestion = await db.customerSuggestion.create({ data: { userId: req.session.userId, comment } });
    return res.json({ success: true, sugerencia: suggestionDto(suggestion) });
  }));
}
