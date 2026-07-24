import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { prisma, disconnectDatabase } from "../db/prisma.js";
import {
  ALLERGENS,
  DIETARY_TAGS,
  MODIFIER_GROUPS,
  PRODUCT_ALLERGENS,
  PRODUCT_DIETARY_TAGS,
  PRODUCT_VARIANTS,
} from "../src/catalog/default-configuration.js";
import { syncDefaultAddonGroup } from "../src/catalog/addons.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function slugify(value) {
  return String(value || "otros")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "otros";
}

async function readJsonIfPresent(filename) {
  try {
    const content = await fs.readFile(path.join(rootDir, filename), "utf8");
    return JSON.parse(content || "[]");
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function resetPostgresIdSequence(tableName) {
  // Las importaciones históricas conservan IDs explícitos. PostgreSQL no
  // adelanta automáticamente la secuencia en esos inserts como lo hacía
  // PostgreSQL, por lo que se sincroniza antes de crear registros nuevos.
  if (!new Set(["users", "products", "customer_suggestions"]).has(tableName)) throw new Error("Tabla de secuencia no autorizada.");
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX("id") FROM "${tableName}"), 1), true)`,
  );
}

function uniqueReviews(product) {
  const reviews = [...(product.resenas || []), ...(product["reseñas"] || [])];
  const seen = new Set();
  return reviews.filter((review) => {
    const key = `${review.fecha || ""}|${review.usuario || ""}|${review.comentario || ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function seedUsers() {
  const users = await readJsonIfPresent("usuarios.json");
  for (const user of users) {
    await prisma.user.upsert({
      where: { id: Number(user.id) },
      update: {
        name: user.nombre || "Cliente",
        email: user.email || null,
        photo: user.foto || null,
        active: true,
      },
      create: {
        id: Number(user.id),
        name: user.nombre || "Cliente",
        email: user.email || null,
        photo: user.foto || null,
        provider: "LOCAL",
        role: "CUSTOMER",
      },
    });
  }

  await resetPostgresIdSequence("users");

  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD es obligatorio para crear la cuenta administrativa inicial.");
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { username },
    update: { passwordHash, role: "ADMIN", active: true },
    create: {
      name: "Administrador Mokka Lab",
      username,
      passwordHash,
      provider: "LOCAL",
      role: "ADMIN",
    },
  });
}

async function seedComplianceControls() {
  const administrator = await prisma.user.findUnique({ where: { username: process.env.ADMIN_USERNAME || "admin" } });
  if (!administrator) throw new Error("No existe una cuenta administrativa para crear los controles de cumplimiento.");
  const controls = [
    ["FS-TEMP-RECEIPT", "FOOD_SAFETY", "Temperatura en recepción", "Registrar temperatura y límites por cada recepción de alimento sensible.", "HIGH", 1],
    ["FS-TEMP-STORAGE", "FOOD_SAFETY", "Temperatura de almacenamiento", "Verificar equipos y alimentos almacenados según límites definidos por operación.", "HIGH", 1],
    ["FS-CLEANING", "FOOD_SAFETY", "Limpieza y sanitización", "Conservar responsable, resultado, evidencia y acción correctiva de limpieza.", "HIGH", 1],
    ["FS-PEST", "FOOD_SAFETY", "Control de plagas", "Revisar el programa contratado y documentar cualquier indicio o tratamiento.", "HIGH", 30],
    ["FS-ILLNESS", "FOOD_SAFETY", "Enfermedad del personal", "Mantener un canal confidencial y aplicar la política real de exclusión o reasignación.", "CRITICAL", 90],
    ["FS-INSPECTION", "FOOD_SAFETY", "Preparación de inspección sanitaria", "Verificar bitácoras, lotes, limpieza, formación y acciones abiertas.", "HIGH", 30],
    ["A11Y-DIGITAL", "ACCESSIBILITY", "Auditoría de accesibilidad digital", "Probar teclado, zoom, contraste, lector de pantalla y correcciones antes de cerrar hallazgos.", "HIGH", 90],
    ["A11Y-PHYSICAL", "ACCESSIBILITY", "Ruta y atención accesibles", "Evaluar mostrador, ruta, señalización y ajustes razonables con personas usuarias.", "HIGH", 90],
    ["A11Y-TRAINING", "ACCESSIBILITY", "Atención inclusiva", "Capacitar al personal y registrar evidencia sin afirmar capacidades no disponibles.", "MEDIUM", 180],
    ["CYBER-ASSETS", "CYBERSECURITY", "Inventario de activos y responsables", "Mantener sistema, base, terminales, dominios, certificados y responsables reales.", "HIGH", 30],
    ["CYBER-PATCH", "CYBERSECURITY", "Parches y dependencias", "Revisar vulnerabilidades y aplicar actualizaciones según riesgo con regresión.", "CRITICAL", 30],
    ["CYBER-SECRETS", "CYBERSECURITY", "Rotación de secretos y certificados", "Rotar credenciales, tokens y certificados sin confirmarlos en repositorio.", "CRITICAL", 90],
    ["CYBER-INCIDENT", "CYBERSECURITY", "Respuesta a incidentes", "Probar contención, investigación, restauración y comunicación autorizada.", "CRITICAL", 180],
    ["BCP-RTO", "CONTINUITY", "Procesos críticos y RTO", "Definir tiempos máximos de recuperación para venta, caja, pedidos e inventario.", "HIGH", 180],
    ["BCP-MANUAL", "CONTINUITY", "Formatos manuales vigentes", "Conservar procedimientos controlados para operar y reconciliar durante una interrupción.", "HIGH", 90],
    ["BCP-RESTORE", "CONTINUITY", "Restauración tecnológica", "Ejecutar respaldo y restauración aislada, incluida copia externa cifrada.", "CRITICAL", 30],
    ["BCP-DRILL", "CONTINUITY", "Simulacro de continuidad", "Registrar escenario, tiempos, comunicación, resultado y plan de mejora.", "HIGH", 180],
    ["REG-REGISTER", "REGULATORY", "Inventario de obligaciones", "Asignar propietario, fecha, evidencia y estado a cada obligación aplicable.", "CRITICAL", 90],
    ["REG-CHANGE", "REGULATORY", "Cambios legales y de proveedor", "Evaluar cambios antes de actualizar políticas, declaraciones o procedimientos.", "HIGH", 90],
    ["REG-TRAINING", "REGULATORY", "Capacitación obligatoria", "Registrar población, versión, evidencia y renovación de capacitación requerida.", "HIGH", 180],
    ["REG-INSPECTION", "REGULATORY", "Inspecciones y remediación", "Conservar requerimiento, evidencia, responsable, fecha y cierre verificado.", "CRITICAL", 90],
  ];
  for (const [code, domain, title, description, severity, frequencyDays] of controls) {
    await prisma.complianceControl.upsert({
      where: { code },
      update: { domain, title, description, severity, frequencyDays },
      create: { code, domain, title, description, severity, frequencyDays, createdById: administrator.id, ownerUserId: administrator.id },
    });
  }
}

async function seedProducts() {
  const products = await readJsonIfPresent("productos.json");
  const categories = new Map();

  for (const name of [...new Set(products.map((product) => product.categoria || "Otros"))]) {
    const category = await prisma.category.upsert({
      where: { slug: slugify(name) },
      update: { name, active: true },
      create: { slug: slugify(name), name, active: true },
    });
    categories.set(name, category.id);
  }

  for (const product of products) {
    const categoryName = product.categoria || "Otros";
    const categoryId = categories.get(categoryName);
    await prisma.product.upsert({
      where: { id: Number(product.id) },
      update: {
        name: product.nombre,
        description: product.descripcion || "",
        price: Number(product.precio || 0),
        image: product.imagen || "img/default.svg",
        category: categoryName,
        categoryId,
        featuredManual: Boolean(product.destacado),
        discountPercent: Number(product.descuento || 0),
        stock: Number(product.stock || 0),
        popularityBaseline: Number(product.likes || 0),
        active: true,
        archivedAt: null,
      },
      create: {
        id: Number(product.id),
        name: product.nombre,
        description: product.descripcion || "",
        price: Number(product.precio || 0),
        image: product.imagen || "img/default.svg",
        category: categoryName,
        categoryId,
        featuredManual: Boolean(product.destacado),
        discountPercent: Number(product.descuento || 0),
        stock: Number(product.stock || 0),
        popularityBaseline: Number(product.likes || 0),
      },
    });
  }

  await resetPostgresIdSequence("products");

  for (const product of products) {
    const productId = Number(product.id);
    await prisma.productSuggestion.deleteMany({ where: { productId } });

    const suggestions = [...new Set((product.sugerencias || []).map(Number))];
    for (const [position, suggestedId] of suggestions.entries()) {
      if (products.some((candidate) => Number(candidate.id) === suggestedId)) {
        await prisma.productSuggestion.create({ data: { productId, suggestedId, position } });
      }
    }

    const allowedExtras = [...new Set((product.extrasPermitidos || []).map(Number))];
    await prisma.$transaction((tx) => syncDefaultAddonGroup(tx, {
      productId,
      productName: product.nombre,
      extraIds: allowedExtras.filter((extraId) => products.some((candidate) => Number(candidate.id) === extraId)),
    }));

    for (const review of uniqueReviews(product)) {
      const createdAt = review.fecha ? new Date(review.fecha) : new Date();
      const existing = await prisma.productReview.findFirst({
        where: {
          productId,
          displayName: review.usuario || "Cliente",
          comment: review.comentario || "",
          createdAt,
        },
      });
      if (!existing) {
        await prisma.productReview.create({
          data: {
            productId,
            displayName: review.usuario || "Cliente",
            photo: review.foto || null,
            rating: Number(review.estrellas || review.calificacion || 5),
            comment: review.comentario || "",
            createdAt,
          },
        });
      }
    }
  }
}

async function seedBranchAndCatalogStructure() {
  const [legacyBranch, existingPlaza] = await Promise.all([
    prisma.branch.findUnique({ where: { code: "centro" } }),
    prisma.branch.findUnique({ where: { code: "plaza" } }),
  ]);
  if (legacyBranch && !existingPlaza) {
    await prisma.branch.update({ where: { id: legacyBranch.id }, data: { code: "plaza" } });
  } else if (legacyBranch && existingPlaza) {
    await prisma.branch.update({ where: { id: legacyBranch.id }, data: { active: false, isDefault: false } });
  }
  const branch = await prisma.branch.upsert({
    where: { code: "plaza" },
    update: {
      name: "Moka-Lab",
      timezone: "America/Mexico_City",
      addressLine1: "Plaza Américas",
      addressLine2: null,
      city: "Mérida",
      state: "Yucatán",
      postalCode: "12345",
      countryCode: "MX",
      phone: "999111222",
      active: true,
      isDefault: true,
      capacityPerInterval: 20,
    },
    create: {
      code: "plaza",
      name: "Moka-Lab",
      timezone: "America/Mexico_City",
      addressLine1: "Plaza Américas",
      city: "Mérida",
      state: "Yucatán",
      postalCode: "12345",
      countryCode: "MX",
      phone: "999111222",
      active: true,
      isDefault: true,
      capacityPerInterval: 20,
    },
  });
  await prisma.branch.updateMany({ where: { id: { not: branch.id } }, data: { isDefault: false } });

  const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  for (const weekday of weekdays) {
    const weekend = weekday === "SATURDAY" || weekday === "SUNDAY";
    await prisma.branchRegularHours.upsert({
      where: { branchId_weekday: { branchId: branch.id, weekday } },
      update: { opensAt: "00:00", closesAt: weekend ? "20:00" : "22:00", isClosed: false },
      create: { branchId: branch.id, weekday, opensAt: "00:00", closesAt: weekend ? "20:00" : "22:00" },
    });
  }

  const channelModes = [
    ["WEB", "PICKUP", 35],
    ["WEB", "DINE_IN", 35],
    ["DELIVERY", "DELIVERY", 45],
    ["COUNTER", "PICKUP", 35],
    ["COUNTER", "DINE_IN", 35],
  ];
  for (const [channel, fulfillmentMode, leadTimeMinutes] of channelModes) {
    await prisma.branchChannel.upsert({
      where: { branchId_channel_fulfillmentMode: { branchId: branch.id, channel, fulfillmentMode } },
      update: {
        enabled: true,
        leadTimeMinutes,
        minimumOrder: fulfillmentMode === "DELIVERY" ? 150 : null,
        deliveryRadiusKm: fulfillmentMode === "DELIVERY" ? 8 : null,
        deliveryFee: fulfillmentMode === "DELIVERY" ? 35 : null,
        freeDeliveryFrom: fulfillmentMode === "DELIVERY" ? 350 : null,
      },
      create: {
        branchId: branch.id,
        channel,
        fulfillmentMode,
        enabled: true,
        leadTimeMinutes,
        minimumOrder: fulfillmentMode === "DELIVERY" ? 150 : null,
        deliveryRadiusKm: fulfillmentMode === "DELIVERY" ? 8 : null,
        deliveryFee: fulfillmentMode === "DELIVERY" ? 35 : null,
        freeDeliveryFrom: fulfillmentMode === "DELIVERY" ? 350 : null,
      },
    });
  }

  const products = await prisma.product.findMany({ orderBy: { id: "asc" } });
  const categoryNames = [...new Set(products.map((product) => product.category || "Otros"))];
  const categories = new Map();
  for (const [sortOrder, name] of categoryNames.entries()) {
    const category = await prisma.category.upsert({
      where: { slug: slugify(name) },
      update: { name, sortOrder, active: true },
      create: { slug: slugify(name), name, sortOrder, active: true },
    });
    categories.set(name, category);
    await prisma.categoryBranchRule.upsert({
      where: { branchId_categoryId: { branchId: branch.id, categoryId: category.id } },
      update: { active: true, sortOrder },
      create: { branchId: branch.id, categoryId: category.id, active: true, sortOrder },
    });
  }

  for (const product of products) {
    const category = categories.get(product.category || "Otros");
    await prisma.product.update({ where: { id: product.id }, data: { categoryId: category.id } });
    for (const channel of ["WEB", "COUNTER", "DELIVERY"]) {
      await prisma.branchProductOffer.upsert({
        where: { branchId_productId_channel: { branchId: branch.id, productId: product.id, channel } },
        update: { active: product.active, stock: product.stock },
        create: { branchId: branch.id, productId: product.id, channel, active: product.active, stock: product.stock },
      });
    }
  }
}

async function seedProductConfiguration() {
  await prisma.commerceSettings.upsert({
    where: { id: 1 },
    update: {
      currency: "MXN",
      pricesIncludeTax: true,
      taxRate: 16,
      tipPercentages: [0, 10, 15, 20],
      allowGuestCheckout: true,
      allowScheduledOrders: true,
      maxScheduledDays: 7,
      orderIntervalMinutes: 15,
      cancellationWindowMin: 5,
    },
    create: {
      id: 1,
      currency: "MXN",
      pricesIncludeTax: true,
      taxRate: 16,
      tipPercentages: [0, 10, 15, 20],
      allowGuestCheckout: true,
      allowScheduledOrders: true,
      maxScheduledDays: 7,
      orderIntervalMinutes: 15,
      cancellationWindowMin: 5,
    },
  });

  const existingProducts = await prisma.product.findMany({ select: { id: true } });
  const productIds = new Set(existingProducts.map((product) => product.id));
  for (const template of PRODUCT_VARIANTS) {
    for (const productId of template.productIds.filter((id) => productIds.has(id))) {
      for (const [sortOrder, option] of template.options.entries()) {
        await prisma.productVariant.upsert({
          where: { productId_name: { productId, name: option.name } },
          update: { priceDelta: option.priceDelta, isDefault: option.isDefault, active: true, sortOrder },
          create: { productId, name: option.name, priceDelta: option.priceDelta, isDefault: option.isDefault, active: true, sortOrder },
        });
      }
      await prisma.productVariant.updateMany({
        where: { productId, name: { notIn: template.options.map((option) => option.name) } },
        data: { active: false, isDefault: false },
      });
    }
  }

  for (const [groupOrder, definition] of MODIFIER_GROUPS.entries()) {
    const group = await prisma.modifierGroup.upsert({
      where: { code: definition.code },
      update: {
        name: definition.name,
        description: definition.description,
        minSelections: definition.minSelections,
        maxSelections: definition.maxSelections,
        required: definition.required,
        active: true,
        sortOrder: groupOrder,
      },
      create: {
        code: definition.code,
        name: definition.name,
        description: definition.description,
        minSelections: definition.minSelections,
        maxSelections: definition.maxSelections,
        required: definition.required,
        active: true,
        sortOrder: groupOrder,
      },
    });
    for (const [sortOrder, [name, priceDelta, isDefault = false]] of definition.options.entries()) {
      await prisma.modifierOption.upsert({
        where: { groupId_name: { groupId: group.id, name } },
        update: { priceDelta, isDefault, active: true, sortOrder },
        create: { groupId: group.id, name, priceDelta, isDefault, active: true, sortOrder },
      });
    }
    await prisma.modifierOption.updateMany({
      where: { groupId: group.id, name: { notIn: definition.options.map(([name]) => name) } },
      data: { active: false, isDefault: false },
    });
    await prisma.productModifierGroup.deleteMany({ where: { groupId: group.id } });
    const applicableIds = definition.productIds.filter((id) => productIds.has(id));
    if (applicableIds.length) {
      await prisma.productModifierGroup.createMany({
        data: applicableIds.map((productId) => ({ productId, groupId: group.id, sortOrder: groupOrder })),
      });
    }
  }

  const allergenIds = new Map();
  for (const [code, name] of ALLERGENS) {
    const allergen = await prisma.allergen.upsert({ where: { code }, update: { name, active: true }, create: { code, name } });
    allergenIds.set(code, allergen.id);
  }
  for (const [code, ids] of Object.entries(PRODUCT_ALLERGENS)) {
    const allergenId = allergenIds.get(code);
    await prisma.productAllergen.deleteMany({ where: { allergenId } });
    const applicableIds = ids.filter((id) => productIds.has(id));
    if (applicableIds.length) {
      await prisma.productAllergen.createMany({
        data: applicableIds.map((productId) => ({ productId, allergenId, mayContain: code === "nuts" || code === "sesame" })),
      });
    }
  }

  const tagIds = new Map();
  for (const [code, name] of DIETARY_TAGS) {
    const tag = await prisma.dietaryTag.upsert({ where: { code }, update: { name, active: true }, create: { code, name } });
    tagIds.set(code, tag.id);
  }
  for (const [code, ids] of Object.entries(PRODUCT_DIETARY_TAGS)) {
    const tagId = tagIds.get(code);
    await prisma.productDietaryTag.deleteMany({ where: { tagId } });
    const applicableIds = ids.filter((id) => productIds.has(id));
    if (applicableIds.length) {
      await prisma.productDietaryTag.createMany({ data: applicableIds.map((productId) => ({ productId, tagId })) });
    }
  }
}

function defaultStationCode(product) {
  const text = `${product.category || ""} ${product.name || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/cafe|bebida|frappe|latte|capuchino|americano|chai|chocolate|jugo|limonada|te\b/.test(text)) return "BAR";
  if (/postre|pan|galleta|muffin|brownie|tarta|cheesecake|helado/.test(text)) return "PASTRY";
  if (/ensalada|sandwich|frio/.test(text)) return "COLD_KITCHEN";
  return "HOT_KITCHEN";
}

async function seedProductionStations() {
  const branch = await prisma.branch.findUnique({ where: { code: "plaza" } });
  if (!branch) return;
  const definitions = [
    { code: "BAR", name: "Bar y bebidas", color: "#5AC8FA", sortOrder: 10 },
    { code: "HOT_KITCHEN", name: "Cocina caliente", color: "#FF9F0A", sortOrder: 20 },
    { code: "COLD_KITCHEN", name: "Cocina fría", color: "#30D158", sortOrder: 30 },
    { code: "PASTRY", name: "Panadería y postres", color: "#BF5AF2", sortOrder: 40 },
    { code: "HANDOFF", name: "Control y entrega", color: "#D4A373", sortOrder: 50 },
  ];
  const stations = new Map();
  for (const definition of definitions) {
    const station = await prisma.productionStation.upsert({
      where: { branchId_code: { branchId: branch.id, code: definition.code } },
      update: { name: definition.name, color: definition.color, sortOrder: definition.sortOrder, active: true },
      create: { branchId: branch.id, ...definition },
    });
    stations.set(station.code, station);
  }
  const products = await prisma.product.findMany({ include: { stationAssignments: true } });
  for (const product of products) {
    if (product.stationAssignments.length) continue;
    const station = stations.get(defaultStationCode(product));
    await prisma.productStationRule.create({ data: { productId: product.id, stationId: station.id } });
  }
}

const INGREDIENT_DEFINITIONS = [
  ["CAFE-GRANO", "Café en grano", "G", 0.45, 2000, 5000, 90],
  ["LECHE-ENTERA", "Leche entera", "ML", 0.03, 5000, 10000, 10],
  ["LECHE-AVENA", "Bebida de avena", "ML", 0.05, 3000, 6000, 30],
  ["AGUA", "Agua purificada", "ML", 0.001, 10000, 20000, null],
  ["HIELO", "Hielo", "G", 0.005, 5000, 10000, 2],
  ["AZUCAR", "Azúcar", "G", 0.02, 2000, 5000, 365],
  ["CHOCOLATE", "Chocolate", "G", 0.18, 1000, 2500, 180],
  ["TE", "Té e infusiones", "G", 0.35, 500, 1200, 365],
  ["HARINA", "Harina", "G", 0.025, 5000, 10000, 180],
  ["HUEVO", "Huevo", "UNIT", 3.5, 60, 120, 21],
  ["MANTEQUILLA", "Mantequilla", "G", 0.16, 1500, 3000, 45],
  ["QUESO", "Queso", "G", 0.2, 2000, 4000, 30],
  ["PAN", "Pan", "UNIT", 7, 40, 80, 5],
  ["POLLO", "Pollo", "G", 0.16, 3000, 6000, 7],
  ["VEGETALES", "Vegetales frescos", "G", 0.08, 4000, 8000, 7],
  ["FRUTA", "Fruta fresca", "G", 0.09, 4000, 8000, 7],
  ["JARABE-VAINILLA", "Jarabe de vainilla", "ML", 0.12, 1000, 2500, 180],
  ["JARABE-CARAMELO", "Jarabe de caramelo", "ML", 0.12, 1000, 2500, 180],
  ["CREMA-BATIDA", "Crema batida", "G", 0.15, 1000, 2000, 14],
  ["EMPAQUE", "Vaso o empaque", "UNIT", 4, 100, 250, null],
];

function recipeForProduct(product, ingredientBySku) {
  const text = `${product.category} ${product.name}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const components = [];
  const add = (sku, quantity, wastePercent = 0) => components.push({ ingredientId: ingredientBySku.get(sku).id, quantity, wastePercent });
  if (/cafe|americano|latte|capuchino|frappe/.test(text)) { add("CAFE-GRANO", 18, 2); add("AGUA", 220); }
  if (/latte|capuchino|frappe|chocolate|chai/.test(text)) add("LECHE-ENTERA", 200, 1);
  if (/frappe|jugo|limonada|bebida fria/.test(text)) add("HIELO", 150);
  if (/chocolate/.test(text)) add("CHOCOLATE", 25, 2);
  if (/chai|te\b/.test(text)) { add("TE", 8); if (!components.some(item => item.ingredientId === ingredientBySku.get("AGUA").id)) add("AGUA", 250); }
  if (/jugo|limonada|fruta/.test(text)) add("FRUTA", 180, 8);
  if (/postre|galleta|muffin|brownie|tarta|cheesecake|hotcake|crepa/.test(text)) { add("HARINA", 120, 3); add("HUEVO", 1); add("MANTEQUILLA", 25, 2); add("AZUCAR", 30); }
  if (/sandwich|hamburguesa/.test(text)) { add("PAN", 1); add("QUESO", 30, 2); add("VEGETALES", 40, 5); }
  if (/pollo/.test(text)) add("POLLO", 140, 5);
  if (/ensalada|chilaquiles|taco|omelette/.test(text)) { add("VEGETALES", 120, 8); if (/omelette/.test(text)) add("HUEVO", 2); }
  if (!components.length) add("EMPAQUE", 1);
  if (/bebida|cafe|latte|capuchino|frappe|americano|chai|chocolate|jugo|limonada|te\b/.test(text)) add("EMPAQUE", 1);
  return [...new Map(components.map(item => [item.ingredientId, item])).values()];
}

async function seedIngredientsRecipesAndLots() {
  const [branch, actor] = await Promise.all([
    prisma.branch.findUnique({ where: { code: "plaza" } }),
    prisma.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { id: "asc" } }),
  ]);
  if (!branch || !actor) return;
  const units = new Map();
  for (const definition of [
    { code: "G", name: "Gramo", symbol: "g", dimension: "MASS", baseFactor: 1 },
    { code: "KG", name: "Kilogramo", symbol: "kg", dimension: "MASS", baseFactor: 1000 },
    { code: "ML", name: "Mililitro", symbol: "ml", dimension: "VOLUME", baseFactor: 1 },
    { code: "L", name: "Litro", symbol: "l", dimension: "VOLUME", baseFactor: 1000 },
    { code: "UNIT", name: "Unidad", symbol: "u", dimension: "COUNT", baseFactor: 1 },
  ]) {
    units.set(definition.code, await prisma.measurementUnit.upsert({ where: { code: definition.code }, update: definition, create: definition }));
  }
  const ingredientBySku = new Map();
  for (const [sku, name, unitCode, baseCost, minimumStock, reorderPoint, shelfLifeDays] of INGREDIENT_DEFINITIONS) {
    const ingredient = await prisma.ingredient.upsert({ where: { sku }, update: { name, stockUnitId: units.get(unitCode).id, baseCost, minimumStock, reorderPoint, shelfLifeDays, active: true }, create: { sku, name, stockUnitId: units.get(unitCode).id, baseCost, minimumStock, reorderPoint, shelfLifeDays } });
    ingredientBySku.set(sku, ingredient);
    const lotCode = "INITIAL-20260717";
    const existingLot = await prisma.inventoryLot.findUnique({ where: { branchId_ingredientId_lotCode: { branchId: branch.id, ingredientId: ingredient.id, lotCode } } });
    if (!existingLot) {
      const initialQuantity = unitCode === "UNIT" ? 500 : 100000;
      await prisma.$transaction(async (tx) => {
        const lot = await tx.inventoryLot.create({ data: { branchId: branch.id, ingredientId: ingredient.id, lotCode, quantityOnHand: initialQuantity, unitCost: baseCost, expiresAt: shelfLifeDays ? new Date(Date.now() + shelfLifeDays * 86_400_000) : null } });
        await tx.inventoryMovement.create({ data: { branchId: branch.id, ingredientId: ingredient.id, lotId: lot.id, type: "OPENING", quantityDelta: initialQuantity, unitCost: baseCost, referenceType: "SEED", referenceId: lotCode, idempotencyKey: `OPENING-${ingredient.id}-${lotCode}`, actorUserId: actor.id, reason: "Existencia inicial para migración a inventario por ingredientes" } });
      });
    }
  }
  const products = await prisma.product.findMany({ where: { active: true }, include: { recipeVersions: true } });
  for (const product of products) {
    if (product.recipeVersions.length) continue;
    await prisma.recipeVersion.create({ data: { productId: product.id, version: 1, status: "ACTIVE", yieldQuantity: 1, effectiveFrom: new Date(), notes: "Receta base migrada; revisar cantidades antes de operación comercial real", createdById: actor.id, components: { create: recipeForProduct(product, ingredientBySku) } } });
  }
}

async function ensureLegacyUser(legacyId, email) {
  if (legacyId > 0) {
    const existing = await prisma.user.findUnique({ where: { id: legacyId } });
    if (existing) return existing.id;
  }

  const providerSub = `legacy-guest-${legacyId}`;
  const user = await prisma.user.upsert({
    where: { providerSub },
    update: {},
    create: {
      name: "Invitado migrado",
      email: email && email !== "invitado" ? email : null,
      provider: "GUEST",
      providerSub,
      role: "CUSTOMER",
    },
  });
  return user.id;
}

async function seedSuggestions() {
  const suggestions = await readJsonIfPresent("sugerencias.json");
  for (const suggestion of suggestions) {
    await prisma.customerSuggestion.upsert({
      where: { id: Number(suggestion.id) },
      update: { comment: suggestion.comentario || "", createdAt: new Date(suggestion.fecha || Date.now()) },
      create: {
        id: Number(suggestion.id),
        comment: suggestion.comentario || "",
        createdAt: new Date(suggestion.fecha || Date.now()),
      },
    });
  }
  await resetPostgresIdSequence("customer_suggestions");
}

async function seedNotificationTemplates() {
  const templates = [
    ["ORDER_CREATED_IN_APP", "ORDER_CREATED", "IN_APP", null, "Tu pedido {{folio}} fue recibido."],
    ["ORDER_CREATED_EMAIL", "ORDER_CREATED", "EMAIL", "Recibimos tu pedido {{folio}}", "Tu pedido {{folio}} fue recibido por un total de {{total}}."],
    ["ORDER_STATUS_IN_APP", "ORDER_STATUS", "IN_APP", null, "Tu pedido {{folio}} cambió a {{estado}}."],
    ["ORDER_STATUS_EMAIL", "ORDER_STATUS", "EMAIL", "Actualización de pedido {{folio}}", "Tu pedido ahora está {{estado}}."],
    ["PAYMENT_CAPTURED_IN_APP", "PAYMENT_CAPTURED", "IN_APP", null, "Confirmamos tu pago para {{folio}}."],
    ["PAYMENT_CAPTURED_EMAIL", "PAYMENT_CAPTURED", "EMAIL", "Pago confirmado {{folio}}", "Confirmamos tu pago por {{total}}."],
    ["DELIVERY_STATUS_IN_APP", "DELIVERY_STATUS", "IN_APP", null, "El estado de entrega de {{folio}} es {{estado}}."],
    ["DELIVERY_STATUS_EMAIL", "DELIVERY_STATUS", "EMAIL", "Actualización de entrega {{folio}}", "El estado de entrega es {{estado}}."],
    ["SUPPORT_REPLY_IN_APP", "SUPPORT_REPLY", "IN_APP", null, "Tienes una nueva respuesta en el ticket {{ticket}}."],
    ["SUPPORT_REPLY_EMAIL", "SUPPORT_REPLY", "EMAIL", "Nueva respuesta de soporte", "Tienes una nueva respuesta en el ticket {{ticket}}."],
  ];
  for (const [code, eventType, channel, subjectTemplate, bodyTemplate] of templates) {
    await prisma.notificationTemplate.upsert({
      where: { code_channel: { code, channel } },
      update: { eventType, subjectTemplate, bodyTemplate, active: true },
      create: { code, eventType, channel, subjectTemplate, bodyTemplate, active: true },
    });
  }
}

async function seedOrders() {
  const orders = await readJsonIfPresent("pedidos.json");
  for (const legacy of orders) {
    const orderId = Number(legacy.id);
    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (existing) continue;
    const userId = await ensureLegacyUser(Number(legacy.usuarioId || -orderId), legacy.email);
    const isCard = String(legacy.metodoPago || "").includes("Tarjeta");
    const statusMap = {
      Pendiente: "PENDING",
      "En preparación": "PREPARING",
      "Listo para entregar": "READY",
      Entregado: "DELIVERED",
      Cancelado: "CANCELLED",
    };
    await prisma.order.create({
      data: {
        id: orderId,
        folio: `ML-LEGACY-${String(orderId).padStart(8, "0")}`,
        userId,
        email: legacy.email && legacy.email !== "invitado" ? legacy.email : null,
        status: statusMap[legacy.estado] || "PENDING",
        itemsSubtotal: Number(legacy.total || 0),
        total: Number(legacy.total || 0),
        createdAt: new Date(legacy.fecha || Date.now()),
        payment: {
          create: {
            method: isCard ? "CARD_TEST" : "CASH",
            status: isCard || legacy.estado === "Entregado" ? "PAID" : "PENDING",
            provider: isCard ? "CARD_TEST" : "INTERNAL_CASH",
            amount: Number(legacy.total || 0),
            paidAt: isCard || legacy.estado === "Entregado" ? new Date(legacy.fecha || Date.now()) : null,
            attempts: {
              create: {
                idempotencyKey: `legacy-${orderId}`,
                provider: isCard ? "CARD_TEST" : "INTERNAL_CASH",
                status: isCard || legacy.estado === "Entregado" ? "SUCCEEDED" : "CREATED",
                amount: Number(legacy.total || 0),
                currency: "MXN",
                completedAt: isCard || legacy.estado === "Entregado" ? new Date(legacy.fecha || Date.now()) : null,
              },
            },
            events: { create: { type: "PAYMENT_IMPORTED", payload: { source: "pedidos.json" } } },
          },
        },
        items: {
          create: (legacy.productos || []).map((item) => ({
            productId: item.productoId ? Number(item.productoId) : null,
            name: item.nombre || "Producto",
            unitPrice: Number(item.precioUnitario || 0),
            quantity: Number(item.cantidad || 1),
            subtotal: Number(item.subtotal || 0),
          })),
        },
        events: {
          create: { type: "LEGACY_ORDER_IMPORTED", toStatus: statusMap[legacy.estado] || "PENDING", actorUserId: userId, metadata: { source: "pedidos.json" } },
        },
      },
    });
  }
}

async function seedCarts() {
  const items = await readJsonIfPresent("carrito.json");
  const grouped = Map.groupBy(items, (item) => Number(item.usuarioId));
  for (const [legacyUserId, cartItems] of grouped) {
    const userId = await ensureLegacyUser(legacyUserId);
    const cart = await prisma.cart.upsert({
      where: { userId },
      update: { status: "ACTIVE" },
      create: { userId, status: "ACTIVE" },
    });
    for (const item of cartItems) {
      const productId = Number(item.productoId);
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) continue;
      const itemId = String(item.idUnicoItem || `${productId}_${Date.now()}`).slice(0, 30);
      await prisma.cartItem.upsert({
        where: { id: itemId },
        update: { quantity: Number(item.cantidad || 1) },
        create: {
          id: itemId,
          cartId: cart.id,
          productId,
          quantity: Number(item.cantidad || 1),
          unitPrice: Number(item.precio || product.price),
          discountPercent: Number(item.descuento || 0),
          finalPrice: Number(item.precioFinal || product.price),
          extras: {
            create: (item.extras || []).map((extra) => ({
              productId: Number(extra.id),
              price: Number(extra.precio || 0),
            })),
          },
        },
      });
    }
  }
}

async function main() {
  await seedUsers();
  await seedNotificationTemplates();
  await seedComplianceControls();
  await seedProducts();
  await seedBranchAndCatalogStructure();
  await seedProductConfiguration();
  await seedProductionStations();
  await seedIngredientsRecipesAndLots();
  await seedSuggestions();
  await seedOrders();
  await seedCarts();
  console.log("Datos iniciales y archivos JSON migrados correctamente a PostgreSQL.");
}

main()
  .catch((error) => {
    console.error("No se pudo inicializar PostgreSQL:", error);
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
