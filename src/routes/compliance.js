import { randomUUID } from "node:crypto";
import { normalizeNutritionValues, nutritionProfileDto } from "../catalog/nutrition.js";

const DOMAINS = new Set(["FOOD_SAFETY", "ACCESSIBILITY", "CYBERSECURITY", "REGULATORY", "CONTINUITY"]);
const SEVERITIES = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
const CONTROL_STATUSES = new Set(["OPEN", "IN_PROGRESS", "BLOCKED", "COMPLETED", "CANCELLED"]);
const LOG_TYPES = new Set(["RECEIVING_TEMPERATURE", "STORAGE_TEMPERATURE", "CLEANING_SANITIZATION", "PEST_CONTROL", "STAFF_ILLNESS", "HEALTH_INSPECTION", "ALLERGEN_PREPARATION"]);
const DISPOSITIONS = new Set(["RELEASED", "RETURNED", "DESTROYED"]);
const ALLERGEN_STATUSES = new Set(["DECLARED", "ACCEPTED", "PREPARED", "SEALED", "INCIDENT"]);
const ALLERGEN_TRANSITIONS = Object.freeze({
  DECLARED: new Set(["ACCEPTED", "INCIDENT"]),
  ACCEPTED: new Set(["PREPARED", "INCIDENT"]),
  PREPARED: new Set(["SEALED", "INCIDENT"]),
  SEALED: new Set(["INCIDENT"]),
  INCIDENT: new Set([]),
});

function optionalHttps(value, field) {
  const normalized = String(value || "").trim();
  if (!normalized) return null;
  if (normalized.length > 500) throw Object.assign(new Error(`${field} no puede exceder 500 caracteres.`), { status: 400 });
  try { if (new URL(normalized).protocol !== "https:") throw new Error(); }
  catch { throw Object.assign(new Error(`${field} debe ser una URL HTTPS válida.`), { status: 400 }); }
  return normalized;
}

function complianceControlDto(control) {
  return {
    id: control.id,
    codigo: control.code,
    dominio: control.domain,
    titulo: control.title,
    descripcion: control.description,
    severidad: control.severity,
    estado: control.status,
    responsable: control.owner ? { id: control.owner.id, nombre: control.owner.name } : null,
    venceEn: control.dueAt?.toISOString() || null,
    frecuenciaDias: control.frequencyDays,
    evidenciaUrl: control.evidenceUrl,
    notas: control.notes,
    ultimaRevision: control.lastReviewedAt?.toISOString() || null,
    siguienteRevision: control.nextReviewAt?.toISOString() || null,
    completadoEn: control.completedAt?.toISOString() || null,
    actualizadoEn: control.updatedAt.toISOString(),
  };
}

function foodSafetyLogDto(entry) {
  return {
    id: entry.id,
    tipo: entry.type,
    sucursal: { id: entry.branch.id, nombre: entry.branch.name },
    lote: entry.lot ? { id: entry.lot.id, codigo: entry.lot.lotCode, ingrediente: entry.lot.ingredient.name } : null,
    valor: entry.value === null ? null : Number(entry.value),
    unidad: entry.unit,
    minimo: entry.minimumAllowed === null ? null : Number(entry.minimumAllowed),
    maximo: entry.maximumAllowed === null ? null : Number(entry.maximumAllowed),
    aprobado: entry.passed,
    detalle: entry.details,
    accionCorrectiva: entry.correctiveAction,
    evidenciaUrl: entry.evidenceUrl,
    registradoPor: entry.recordedBy.name,
    ocurridoEn: entry.occurredAt.toISOString(),
  };
}

function recallDto(recall) {
  return {
    id: recall.id,
    folio: recall.folio,
    estado: recall.status,
    severidad: recall.severity,
    titulo: recall.title,
    motivo: recall.reason,
    instruccionesVerificadas: recall.verifiedInstructions,
    referenciaAutoridad: recall.authorityReference,
    causaRaiz: recall.rootCause,
    accionCorrectiva: recall.correctiveAction,
    activadoEn: recall.activatedAt?.toISOString() || null,
    cerradoEn: recall.closedAt?.toISOString() || null,
    lotes: recall.lots.map((link) => ({
      id: link.lot.id,
      codigo: link.lot.lotCode,
      ingrediente: link.lot.ingredient.name,
      sucursal: link.lot.branch.name,
      estado: link.lot.status,
      cantidadInicial: Number(link.quantityAtStart),
      cantidadActual: Number(link.lot.quantityOnHand),
      cantidadRecuperada: Number(link.quantityRecovered),
      disposicion: link.disposition,
      notas: link.notes,
    })),
  };
}

const controlInclude = { owner: { select: { id: true, name: true } } };
const safetyInclude = { branch: { select: { id: true, name: true } }, lot: { include: { ingredient: { select: { name: true } } } }, recordedBy: { select: { name: true } } };
const recallInclude = { lots: { include: { lot: { include: { ingredient: { select: { name: true } }, branch: { select: { name: true } } } } } } };

export function registerComplianceRoutes(app, { asyncRoute, db, parseId, recordAudit, requireComplianceExecute, requireComplianceManage }) {
  app.get("/api/admin/cumplimiento", requireComplianceExecute, asyncRoute(async (_req, res) => {
    const [controls, logs, recalls, branches, lots, staff, allergyOrders, products] = await Promise.all([
      db.complianceControl.findMany({ include: controlInclude, orderBy: [{ status: "asc" }, { dueAt: "asc" }, { severity: "desc" }] }),
      db.foodSafetyLog.findMany({ include: safetyInclude, orderBy: { occurredAt: "desc" }, take: 100 }),
      db.productRecall.findMany({ include: recallInclude, orderBy: { createdAt: "desc" }, take: 50 }),
      db.branch.findMany({ where: { active: true }, select: { id: true, name: true } }),
      db.inventoryLot.findMany({ where: { quantityOnHand: { gt: 0 } }, include: { ingredient: { select: { name: true } }, branch: { select: { name: true } } }, orderBy: { receivedAt: "desc" }, take: 500 }),
      db.user.findMany({ where: { active: true, role: { not: "CUSTOMER" } }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
      db.order.findMany({
        where: { dietaryDeclarationType: "ALLERGY", allergenHandlingStatus: { in: ["DECLARED", "ACCEPTED", "PREPARED", "INCIDENT"] }, status: { not: "CANCELLED" } },
        include: { branch: { select: { id: true, name: true } }, items: { select: { name: true, quantity: true } } },
        orderBy: { createdAt: "asc" },
        take: 100,
      }),
      db.product.findMany({ where: { active: true }, select: { id: true, name: true, nutritionProfile: true }, orderBy: { name: "asc" } }),
    ]);
    res.json({
      controles: controls.map(complianceControlDto),
      bitacora: logs.map(foodSafetyLogDto),
      retiros: recalls.map(recallDto),
      sucursales: branches,
      lotes: lots.map((lot) => ({ id: lot.id, codigo: lot.lotCode, ingrediente: lot.ingredient.name, sucursal: lot.branch.name, estado: lot.status, cantidad: Number(lot.quantityOnHand) })),
      personal: staff.map((user) => ({ id: user.id, nombre: user.name, rol: user.role })),
      pedidosAlergia: allergyOrders.map((order) => ({
        id: order.id,
        folio: order.folio,
        sucursal: order.branch ? { id: order.branch.id, nombre: order.branch.name } : null,
        detalle: order.dietaryDetails,
        estado: order.allergenHandlingStatus,
        productos: order.items.map((item) => `${item.quantity}× ${item.name}`),
        creadoEn: order.createdAt.toISOString(),
      })),
      nutricion: {
        totalProductos: products.length,
        perfilesVerificados: products.filter((product) => product.nutritionProfile).length,
        productos: products.map((product) => ({ id: product.id, nombre: product.name, perfil: nutritionProfileDto(product.nutritionProfile) })),
      },
    });
  }));

  app.post("/api/admin/cumplimiento/controles", requireComplianceManage, asyncRoute(async (req, res) => {
    const code = String(req.body.codigo || "").trim().toUpperCase();
    const domain = String(req.body.dominio || "").toUpperCase();
    const severity = String(req.body.severidad || "MEDIUM").toUpperCase();
    const title = String(req.body.titulo || "").trim();
    const description = String(req.body.descripcion || "").trim();
    const frequencyDays = req.body.frecuenciaDias ? Number(req.body.frecuenciaDias) : null;
    const dueAt = req.body.venceEn ? new Date(req.body.venceEn) : null;
    const ownerUserId = req.body.responsableId ? parseId(req.body.responsableId) : null;
    if (!/^[A-Z0-9][A-Z0-9._-]{2,79}$/.test(code) || !DOMAINS.has(domain) || !SEVERITIES.has(severity) || title.length < 3 || title.length > 191 || description.length < 5 || description.length > 10_000) return res.status(400).json({ error: "Los datos del control no son válidos." });
    if (frequencyDays !== null && (!Number.isInteger(frequencyDays) || frequencyDays < 1 || frequencyDays > 3650)) return res.status(400).json({ error: "La frecuencia no es válida." });
    if (dueAt && Number.isNaN(dueAt.getTime())) return res.status(400).json({ error: "La fecha de vencimiento no es válida." });
    if (ownerUserId) {
      const owner = await db.user.findFirst({ where: { id: ownerUserId, active: true, role: { not: "CUSTOMER" } }, select: { id: true } });
      if (!owner) return res.status(400).json({ error: "El responsable debe ser personal activo." });
    }
    const control = await db.$transaction(async (tx) => {
      const created = await tx.complianceControl.create({ data: { code, domain, severity, title, description, frequencyDays, dueAt, ownerUserId, createdById: req.session.userId } });
      await recordAudit(tx, req, { action: "COMPLIANCE_CONTROL_CREATED", entityType: "ComplianceControl", entityId: created.id, metadata: { code, domain, severity } });
      return created;
    });
    res.status(201).json(complianceControlDto(await db.complianceControl.findUnique({ where: { id: control.id }, include: controlInclude })));
  }));

  app.put("/api/admin/cumplimiento/controles/:id", requireComplianceExecute, asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const status = String(req.body.estado || "").toUpperCase();
    if (!CONTROL_STATUSES.has(status)) return res.status(400).json({ error: "Estado de control no válido." });
    const evidenceUrl = optionalHttps(req.body.evidenciaUrl, "La evidencia");
    const notes = String(req.body.notas || "").trim().slice(0, 10000) || null;
    if (status === "COMPLETED" && !evidenceUrl && (!notes || notes.length < 5)) return res.status(400).json({ error: "Completar un control exige evidencia HTTPS o notas verificables." });
    const now = new Date();
    const current = await db.complianceControl.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: "Control no encontrado." });
    const nextReviewAt = status === "COMPLETED" && current.frequencyDays ? new Date(now.getTime() + current.frequencyDays * 86_400_000) : null;
    await db.$transaction(async (tx) => {
      await tx.complianceControl.update({ where: { id }, data: { status, evidenceUrl, notes, lastReviewedAt: now, nextReviewAt, completedAt: status === "COMPLETED" ? now : null, completedById: status === "COMPLETED" ? req.session.userId : null } });
      await recordAudit(tx, req, { action: "COMPLIANCE_CONTROL_UPDATED", entityType: "ComplianceControl", entityId: id, metadata: { status, hasEvidence: Boolean(evidenceUrl), nextReviewAt } });
    });
    res.json(complianceControlDto(await db.complianceControl.findUnique({ where: { id }, include: controlInclude })));
  }));

  app.post("/api/admin/inocuidad/bitacora", requireComplianceExecute, asyncRoute(async (req, res) => {
    const type = String(req.body.tipo || "").toUpperCase();
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    const lotId = req.body.loteId ? parseId(req.body.loteId, "loteId") : null;
    const details = String(req.body.detalle || "").trim();
    const correctiveAction = String(req.body.accionCorrectiva || "").trim() || null;
    const occurredAt = req.body.ocurridoEn ? new Date(req.body.ocurridoEn) : new Date();
    const value = req.body.valor === "" || req.body.valor === undefined ? null : Number(req.body.valor);
    const minimumAllowed = req.body.minimo === "" || req.body.minimo === undefined ? null : Number(req.body.minimo);
    const maximumAllowed = req.body.maximo === "" || req.body.maximo === undefined ? null : Number(req.body.maximo);
    if (!LOG_TYPES.has(type) || details.length < 5 || details.length > 10_000 || (correctiveAction && correctiveAction.length > 10_000) || Number.isNaN(occurredAt.getTime())) return res.status(400).json({ error: "La bitácora de inocuidad no es válida." });
    if ([value, minimumAllowed, maximumAllowed].some((number) => number !== null && !Number.isFinite(number))) return res.status(400).json({ error: "Los límites de medición no son válidos." });
    const measured = value !== null;
    const passed = measured
      ? (minimumAllowed === null || value >= minimumAllowed) && (maximumAllowed === null || value <= maximumAllowed)
      : req.body.aprobado === true || String(req.body.aprobado).toLowerCase() === "true";
    if (!passed && (!correctiveAction || correctiveAction.length < 5)) return res.status(400).json({ error: "Un control fallido exige una acción correctiva." });
    const evidenceUrl = optionalHttps(req.body.evidenciaUrl, "La evidencia");
    const [branch, lot] = await Promise.all([
      db.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true } }),
      lotId ? db.inventoryLot.findUnique({ where: { id: lotId }, select: { branchId: true } }) : null,
    ]);
    if (!branch) return res.status(404).json({ error: "Sucursal activa no encontrada." });
    if (lotId && (!lot || lot.branchId !== branchId)) return res.status(400).json({ error: "El lote no pertenece a la sucursal indicada." });
    const created = await db.$transaction(async (tx) => {
      const entry = await tx.foodSafetyLog.create({ data: { type, branchId, lotId, value, unit: String(req.body.unidad || "").trim().slice(0, 20) || null, minimumAllowed, maximumAllowed, passed, details, correctiveAction, evidenceUrl, occurredAt, recordedById: req.session.userId } });
      if (!passed) await tx.complianceControl.create({ data: { code: `FS-INC-${entry.id}`, domain: "FOOD_SAFETY", title: `Corregir control de inocuidad #${entry.id}`, description: `${details}\nAcción inicial: ${correctiveAction}`, severity: "HIGH", status: "OPEN", createdById: req.session.userId, ownerUserId: req.session.userId } });
      await recordAudit(tx, req, { action: "FOOD_SAFETY_LOGGED", entityType: "FoodSafetyLog", entityId: entry.id, metadata: { type, branchId, lotId, passed } });
      return entry;
    });
    res.status(201).json(foodSafetyLogDto(await db.foodSafetyLog.findUnique({ where: { id: created.id }, include: safetyInclude })));
  }));

  app.put("/api/admin/cumplimiento/nutricion/productos/:id", requireComplianceManage, asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const servingDescription = String(req.body.descripcionPorcion || "").trim();
    const servingQuantity = Number(req.body.cantidadPorcion);
    const servingUnit = String(req.body.unidadPorcion || "").trim();
    const sourceUrl = optionalHttps(req.body.fuenteUrl, "La fuente nutricional");
    const methodology = String(req.body.metodologia || "").trim().slice(0, 500) || null;
    const countryCode = String(req.body.pais || "MX").trim().toUpperCase();
    const verifiedAt = req.body.verificadoEn ? new Date(req.body.verificadoEn) : new Date();
    const nutrients = normalizeNutritionValues(req.body.nutrientes || req.body);
    if (servingDescription.length < 3 || servingDescription.length > 120 || !Number.isFinite(servingQuantity) || servingQuantity <= 0 || servingQuantity > 100_000 || !/^[\p{L}\p{N}%/ ._-]{1,20}$/u.test(servingUnit) || !sourceUrl || !/^[A-Z]{2}$/.test(countryCode) || Number.isNaN(verifiedAt.getTime()) || verifiedAt.getTime() > Date.now() + 300_000) {
      return res.status(400).json({ error: "La porción, fuente o verificación nutricional no es válida." });
    }
    const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true } });
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    const profile = await db.$transaction(async (tx) => {
      const saved = await tx.productNutritionProfile.upsert({
        where: { productId },
        update: { servingDescription, servingQuantity, servingUnit, ...nutrients, sourceUrl, methodology, countryCode, verifiedAt, verifiedById: req.session.userId },
        create: { productId, servingDescription, servingQuantity, servingUnit, ...nutrients, sourceUrl, methodology, countryCode, verifiedAt, verifiedById: req.session.userId },
      });
      await recordAudit(tx, req, { action: "PRODUCT_NUTRITION_VERIFIED", entityType: "Product", entityId: productId, metadata: { sourceOrigin: new URL(sourceUrl).origin, verifiedAt: verifiedAt.toISOString(), countryCode } });
      return saved;
    });
    res.json({ producto: { id: product.id, nombre: product.name }, perfil: nutritionProfileDto(profile) });
  }));

  app.put("/api/admin/inocuidad/pedidos/:id/alergenos", requireComplianceExecute, asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const status = String(req.body.estado || "").trim().toUpperCase();
    const notes = String(req.body.notas || "").trim().slice(0, 500);
    const correctiveAction = String(req.body.accionCorrectiva || "").trim().slice(0, 500);
    const evidenceUrl = optionalHttps(req.body.evidenciaUrl, "La evidencia");
    if (!ALLERGEN_STATUSES.has(status) || status === "DECLARED") return res.status(400).json({ error: "El estado de manejo de alérgenos no es válido." });
    if (!evidenceUrl && notes.length < 5) return res.status(400).json({ error: "Registra evidencia HTTPS o notas verificables para avanzar." });
    if (status === "INCIDENT" && correctiveAction.length < 5) return res.status(400).json({ error: "Un incidente exige una acción correctiva." });
    const updated = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM orders WHERE "id" = ${id} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id } });
      if (!order || order.dietaryDeclarationType !== "ALLERGY") throw Object.assign(new Error("Pedido con alergia no encontrado."), { status: 404 });
      if (!ALLERGEN_TRANSITIONS[order.allergenHandlingStatus]?.has(status)) throw Object.assign(new Error(`No se puede pasar de ${order.allergenHandlingStatus} a ${status}.`), { status: 409 });
      const changed = await tx.order.update({ where: { id }, data: { allergenHandlingStatus: status, allergenHandlingAt: new Date() } });
      await tx.orderEvent.create({ data: { orderId: id, type: status === "INCIDENT" ? "ALLERGEN_INCIDENT" : "ALLERGEN_HANDLING_UPDATED", actorUserId: req.session.userId, metadata: { from: order.allergenHandlingStatus, to: status, notes, evidenceUrl, correctiveAction: status === "INCIDENT" ? correctiveAction : null } } });
      if (status === "INCIDENT") {
        if (order.branchId) await tx.foodSafetyLog.create({ data: { type: "ALLERGEN_PREPARATION", branchId: order.branchId, passed: false, details: `Incidente en pedido ${order.folio}: ${notes}`, correctiveAction, evidenceUrl, recordedById: req.session.userId } });
        await tx.complianceControl.create({ data: { code: `ALG-INC-${id}`, domain: "FOOD_SAFETY", title: `Investigar incidente de alérgenos ${order.folio}`, description: `${notes}\nAcción inicial: ${correctiveAction}`, severity: "CRITICAL", status: "OPEN", createdById: req.session.userId, ownerUserId: req.session.userId } });
      }
      await recordAudit(tx, req, { action: status === "INCIDENT" ? "ALLERGEN_INCIDENT_RECORDED" : "ALLERGEN_HANDLING_UPDATED", entityType: "Order", entityId: id, metadata: { from: order.allergenHandlingStatus, to: status, hasEvidence: Boolean(evidenceUrl) } });
      return changed;
    });
    res.json({ id: updated.id, folio: updated.folio, estado: updated.allergenHandlingStatus, actualizadoEn: updated.allergenHandlingAt.toISOString() });
  }));

  app.post("/api/admin/inocuidad/retiros", requireComplianceManage, asyncRoute(async (req, res) => {
    const severity = String(req.body.severidad || "HIGH").toUpperCase();
    const title = String(req.body.titulo || "").trim();
    const reason = String(req.body.motivo || "").trim();
    const lotIds = [...new Set((Array.isArray(req.body.lotesIds) ? req.body.lotesIds : []).map((value) => parseId(value)))];
    const verifiedInstructions = String(req.body.instruccionesVerificadas || "").trim();
    const authorityReference = String(req.body.referenciaAutoridad || "").trim();
    if (!SEVERITIES.has(severity) || title.length < 3 || title.length > 191 || reason.length < 5 || reason.length > 10_000 || verifiedInstructions.length > 10_000 || authorityReference.length > 191 || !lotIds.length || lotIds.length > 500) return res.status(400).json({ error: "El retiro y sus lotes no son válidos." });
    const lots = await db.inventoryLot.findMany({ where: { id: { in: lotIds } } });
    if (lots.length !== lotIds.length) return res.status(400).json({ error: "Uno o más lotes no existen." });
    const folio = `RET-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const recall = await db.$transaction(async (tx) => {
      const created = await tx.productRecall.create({ data: { folio, severity, title, reason, verifiedInstructions: verifiedInstructions || null, authorityReference: authorityReference || null, createdById: req.session.userId, lots: { create: lots.map((lot) => ({ lotId: lot.id, previousLotStatus: lot.status, quantityAtStart: lot.quantityOnHand })) } } });
      await recordAudit(tx, req, { action: "PRODUCT_RECALL_CREATED", entityType: "ProductRecall", entityId: created.id, metadata: { folio, severity, lotIds } });
      return created;
    });
    res.status(201).json(recallDto(await db.productRecall.findUnique({ where: { id: recall.id }, include: recallInclude })));
  }));

  app.post("/api/admin/inocuidad/retiros/:id/activar", requireComplianceManage, asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM product_recalls WHERE "id" = ${id} FOR UPDATE`;
      const recall = await tx.productRecall.findUnique({ where: { id }, include: { lots: true } });
      if (!recall) throw Object.assign(new Error("Retiro no encontrado."), { status: 404 });
      if (recall.status !== "DRAFT") throw Object.assign(new Error("Sólo un retiro en borrador puede activarse."), { status: 409 });
      if (!recall.verifiedInstructions || recall.verifiedInstructions.length < 5) throw Object.assign(new Error("Activa el retiro sólo después de registrar instrucciones verificadas."), { status: 409 });
      for (const link of recall.lots) await tx.$queryRaw`SELECT "id" FROM inventory_lots WHERE "id" = ${link.lotId} FOR UPDATE`;
      await tx.inventoryLot.updateMany({ where: { id: { in: recall.lots.map((link) => link.lotId) } }, data: { status: "QUARANTINED" } });
      await tx.productRecall.update({ where: { id }, data: { status: "ACTIVE", activatedAt: new Date() } });
      await recordAudit(tx, req, { action: "PRODUCT_RECALL_ACTIVATED", entityType: "ProductRecall", entityId: id, metadata: { lotIds: recall.lots.map((link) => link.lotId) } });
    });
    res.json(recallDto(await db.productRecall.findUnique({ where: { id }, include: recallInclude })));
  }));

  app.put("/api/admin/inocuidad/retiros/:recallId/lotes/:lotId", requireComplianceManage, asyncRoute(async (req, res) => {
    const recallId = parseId(req.params.recallId);
    const lotId = parseId(req.params.lotId);
    const quantityRecovered = Number(req.body.cantidadRecuperada || 0);
    const disposition = String(req.body.disposicion || "").toUpperCase();
    const link = await db.productRecallLot.findUnique({ where: { recallId_lotId: { recallId, lotId } }, include: { recall: true } });
    if (!link) return res.status(404).json({ error: "Lote del retiro no encontrado." });
    if (link.recall.status !== "ACTIVE") return res.status(409).json({ error: "Sólo un retiro activo puede conciliar lotes." });
    if (!Number.isFinite(quantityRecovered) || quantityRecovered < 0 || quantityRecovered > Number(link.quantityAtStart) || !DISPOSITIONS.has(disposition)) return res.status(400).json({ error: "La recuperación o disposición no es válida." });
    await db.$transaction(async (tx) => {
      const notes = String(req.body.notas || "").trim();
      if (notes.length > 10_000) throw Object.assign(new Error("Las notas no pueden exceder 10,000 caracteres."), { status: 400 });
      await tx.productRecallLot.update({ where: { recallId_lotId: { recallId, lotId } }, data: { quantityRecovered, disposition, notes: notes || null } });
      await recordAudit(tx, req, { action: "PRODUCT_RECALL_LOT_RECONCILED", entityType: "ProductRecall", entityId: recallId, metadata: { lotId, quantityRecovered, disposition } });
    });
    res.json(recallDto(await db.productRecall.findUnique({ where: { id: recallId }, include: recallInclude })));
  }));

  app.post("/api/admin/inocuidad/retiros/:id/cerrar", requireComplianceManage, asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const rootCause = String(req.body.causaRaiz || "").trim();
    const correctiveAction = String(req.body.accionCorrectiva || "").trim();
    if (rootCause.length < 5 || rootCause.length > 10_000 || correctiveAction.length < 5 || correctiveAction.length > 10_000) return res.status(400).json({ error: "El cierre exige causa raíz y acción correctiva válidas." });
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM product_recalls WHERE "id" = ${id} FOR UPDATE`;
      const recall = await tx.productRecall.findUnique({ where: { id }, include: { lots: { include: { lot: true } } } });
      if (!recall) throw Object.assign(new Error("Retiro no encontrado."), { status: 404 });
      if (recall.status !== "ACTIVE" || recall.lots.some((link) => !DISPOSITIONS.has(link.disposition))) throw Object.assign(new Error("Concilia la disposición de todos los lotes antes de cerrar."), { status: 409 });
      for (const link of recall.lots) {
        await tx.$queryRaw`SELECT "id" FROM inventory_lots WHERE "id" = ${link.lotId} FOR UPDATE`;
        if (link.disposition === "RELEASED") await tx.inventoryLot.update({ where: { id: link.lotId }, data: { status: link.previousLotStatus } });
        else {
          if (Number(link.lot.reservedQuantity) > 0) throw Object.assign(new Error(`El lote ${link.lot.lotCode} conserva reservas activas.`), { status: 409 });
          const quantity = Number(link.lot.quantityOnHand);
          if (quantity > 0) await tx.inventoryMovement.create({ data: { branchId: link.lot.branchId, ingredientId: link.lot.ingredientId, lotId: link.lotId, type: "WASTE", quantityDelta: -quantity, unitCost: link.lot.unitCost, referenceType: "PRODUCT_RECALL", referenceId: String(id), idempotencyKey: `RECALL:${id}:${link.lotId}:DISPOSITION`, actorUserId: req.session.userId, reason: `Disposición ${link.disposition} por retiro ${recall.folio}` } });
          await tx.inventoryLot.update({ where: { id: link.lotId }, data: { quantityOnHand: 0, status: "DEPLETED" } });
        }
      }
      await tx.productRecall.update({ where: { id }, data: { status: "CLOSED", rootCause, correctiveAction, closedById: req.session.userId, closedAt: new Date() } });
      await recordAudit(tx, req, { action: "PRODUCT_RECALL_CLOSED", entityType: "ProductRecall", entityId: id, metadata: { rootCause, correctiveAction } });
    });
    res.json(recallDto(await db.productRecall.findUnique({ where: { id }, include: recallInclude })));
  }));
}
