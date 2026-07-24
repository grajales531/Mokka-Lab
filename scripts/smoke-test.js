import "dotenv/config";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { encryptTotpSecret, totpCode } from "../src/security/totp.js";
import { syncLegacyProductStockProjection } from "../src/catalog/stock.js";
import { ApiSession } from "./smoke/api-session.js";
import { verifyPlatform } from "./smoke/platform.js";

process.env.PORT = "0";
process.env.MONITORING_TOKEN = "smoke-monitoring-token-that-is-long-enough";

const marker = `smoke-${Date.now()}`;
const email = `${marker}@mokka.local`;
const reviewComment = `${marker}-review`;
const suggestionComment = `${marker}-suggestion`;
const updatedPassword = "SmokeTest456";
let customerId;
let guestId;
let orderId;
let cashOrderId;
let customerCancelledOrderId;
let deliveryOrderId;
let rejectedOrderId;
let cashShiftId;
let posOrderId;
let temporaryCategoryId;
let temporaryCategoryProductId;
let temporaryGroupId;
let temporaryIngredientId;
let temporaryLotId;
let temporaryRecipeVersionId;
let temporarySupplierId;
let temporaryPurchaseOrderId;
let temporaryPromotionId;
let temporaryCourierUsername;
let temporarySupportTicketId;
let temporaryTransferBranchId;
let temporaryInventoryTransferId;
let temporaryPrivacyUserId;
let temporaryMfaUserId;
let temporaryStaffUserId;
let authoritativeStockProductId;
let temporaryComplianceControlId;
let temporarySafetyLogIds = [];
let temporaryRecallId;
const auditCorrelationIds = new Set();
const operationalPauseIds = [];

const { startServer, stopServer } = await import("../server.js");
const { prisma } = await import("../db/prisma.js");

let server;
try {
  server = await startServer();
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const storefrontResponse = await fetch(`${baseUrl}/`);
  assert.equal(storefrontResponse.status, 200, "La tienda debe responder.");
  const storefrontCsp = storefrontResponse.headers.get("content-security-policy") || "";
  assert.match(storefrontCsp, /img-src[^;]+https:\/\/images\.unsplash\.com/, "CSP debe permitir las imágenes verificadas del catálogo.");
  assert.match(storefrontCsp, /img-src[^;]+https:\/\/\*\.googleusercontent\.com/, "CSP debe permitir el avatar verificado de Google.");
  assert.equal((await fetch(`${baseUrl}/img/user-avatar.svg`)).status, 200, "El avatar local de respaldo debe existir.");
  const createSession = () => new ApiSession(baseUrl, { onCorrelationId: (id) => auditCorrelationIds.add(id) });
  const customer = createSession();
  await verifyPlatform({ baseUrl, session: customer, monitoringToken: process.env.MONITORING_TOKEN });
  await customer.request("/api/usuarios/sesion", { method: "POST", expected: 403, headers: { Origin: "https://sitio-no-autorizado.example", "Sec-Fetch-Site": "cross-site" }, body: { tipo: "invitado" } });
  const rateLimitEmail = `${marker}-rate-limit@mokka.local`;
  for (let attempt = 0; attempt < 12; attempt += 1) await customer.request("/api/usuarios/login", { method: "POST", expected: 401, body: { email: rateLimitEmail, contrasena: "Incorrecta123" } });
  await customer.request("/api/usuarios/login", { method: "POST", expected: 429, body: { email: rateLimitEmail, contrasena: "Incorrecta123" } });

  const branches = await customer.request("/api/sucursales");
  assert.ok(branches.length > 0, "Se necesita al menos una sucursal activa.");
  const branch = branches.find((candidate) => candidate.predeterminada) || branches[0];
  assert.equal(branch.codigo, "plaza");
  assert.equal(branch.nombre, "Moka-Lab");
  assert.deepEqual(
    { linea1: branch.direccion.linea1, ciudad: branch.direccion.ciudad, estado: branch.direccion.estado, codigoPostal: branch.direccion.codigoPostal, telefono: branch.telefono, zonaHoraria: branch.zonaHoraria },
    { linea1: "Plaza Américas", ciudad: "Mérida", estado: "Yucatán", codigoPostal: "12345", telefono: "999111222", zonaHoraria: "America/Mexico_City" },
  );
  const hoursByDay = new Map(branch.horarios.map((entry) => [entry.dia, entry]));
  for (const day of ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]) assert.deepEqual([hoursByDay.get(day)?.abre, hoursByDay.get(day)?.cierra], ["00:00", "22:00"]);
  for (const day of ["SATURDAY", "SUNDAY"]) assert.deepEqual([hoursByDay.get(day)?.abre, hoursByDay.get(day)?.cierra], ["00:00", "20:00"]);
  const channelsByMode = new Map(branch.canales.map((entry) => [`${entry.canal}:${entry.modalidad}`, entry]));
  assert.equal(channelsByMode.get("WEB:PICKUP")?.preparacionMinutos, 35);
  assert.equal(channelsByMode.get("WEB:DINE_IN")?.preparacionMinutos, 35);
  assert.deepEqual(
    channelsByMode.get("DELIVERY:DELIVERY"),
    { canal: "DELIVERY", modalidad: "DELIVERY", preparacionMinutos: 45, pedidoMinimo: 150, radioEntregaKm: 8, costoEntrega: 35, entregaGratisDesde: 350 },
  );
  const categories = await customer.request(`/api/categorias?sucursal=${branch.codigo}&canal=WEB&modalidad=PICKUP`);
  assert.ok(categories.length > 0, "Se necesita al menos una categoría publicada.");

  const catalog = await customer.request(`/api/productos?sucursal=${branch.codigo}&canal=WEB&modalidad=PICKUP`);
  assert.ok(catalog.length > 0, "El catálogo debe publicar productos.");
  assert.ok(
    catalog.every((product) => /^(?:\/?img\/|https:\/\/images\.unsplash\.com\/)/.test(product.imagen)),
    "El catálogo sólo debe exponer imágenes locales o del origen remoto aprobado.",
  );
  assert.ok(catalog.filter((product) => product.destacadoAutomatico).every((product) => product.destacadoCalculadoEn), "Todo destacado automático debe registrar cuándo fue calculado.");
  const available = catalog.find((product) => product.stock > 1 && product.categoria !== "Extras" && product.variantes?.length && product.gruposModificadores?.length)
    || catalog.find((product) => product.stock > 1 && product.categoria !== "Extras");
  assert.ok(available, "Se necesita un producto con al menos dos unidades para probar compra y repetición sin alterar la regla de agotados.");
  authoritativeStockProductId = available.id;
  const unavailable = catalog.find((product) => product.stock === 0);

  const guest = await customer.request("/api/usuarios/sesion", { method: "POST", body: { tipo: "invitado" } });
  guestId = guest.usuario.id;
  const complements = await customer.request(`/api/productos/${available.id}/complementos?sucursal=${branch.codigo}&canal=WEB&modalidad=PICKUP`);
  if (available.extrasPermitidos?.length) {
    assert.ok(complements.gruposExtras.length > 0, "Los extras vendibles deben publicarse en grupos autoritativos.");
    assert.deepEqual(
      [...new Set(complements.gruposExtras.flatMap((group) => group.opciones.map((option) => option.id)))].sort((a, b) => a - b),
      [...available.extrasPermitidos].sort((a, b) => a - b),
    );
    const disallowedExtra = catalog.find((product) => product.categoria === "Extras" && !available.extrasPermitidos.includes(product.id));
    if (disallowedExtra) {
      await customer.request("/api/carrito/agregar-pedido", {
        method: "POST", expected: 400,
        body: { productoPrincipalId: available.id, productosAdicionalesIds: [], extrasIds: [disallowedExtra.id] },
      });
    }
  }
  if (unavailable) {
    await customer.request("/api/carrito/agregar-pedido", {
      method: "POST",
      body: { productoPrincipalId: unavailable.id, productosAdicionalesIds: [], extrasIds: [] },
      expected: 409,
    });
  }

  await customer.request(`/api/productos/${available.id}/favorito`, { method: "POST" });
  await customer.request("/api/carrito/agregar-pedido", {
    method: "POST",
    body: {
      productoPrincipalId: available.id,
      productosAdicionalesIds: [],
      extrasIds: [],
      varianteId: available.variantes?.at(-1)?.id,
      modificadoresIds: (available.gruposModificadores || []).flatMap((group, index) => {
        const preferred = group.opciones.find((option) => option.nombre === "Avena" || option.nombre === "Vainilla");
        const fallback = index === 0 ? group.opciones.find((option) => option.activa !== false) : null;
        return preferred ? [preferred.id] : fallback ? [fallback.id] : [];
      }),
      instrucciones: "Prueba automatizada: servir con cuidado",
    },
  });

  const registered = await customer.request("/api/usuarios/registro", {
    method: "POST",
    expected: 201,
    body: { nombre: "Smoke Test", email, contrasena: "SmokeTest123" },
  });
  customerId = registered.usuario.id;
  const mergedCart = await customer.request(`/api/carrito/${customerId}`);
  assert.equal(mergedCart.length, 1);
  assert.equal(mergedCart[0].variante?.id, available.variantes?.at(-1)?.id);
  assert.ok(mergedCart[0].modificadores?.length > 0);
  assert.equal(mergedCart[0].instrucciones, "Prueba automatizada: servir con cuidado");
  await customer.request("/api/admin/auditoria", { expected: 403 });
  if (registered.tokenVerificacionDesarrollo) {
    await customer.request("/api/usuarios/correo/verificar", {
      method: "POST",
      body: { token: registered.tokenVerificacionDesarrollo },
    });
  }
  const profile = await customer.request("/api/usuarios/perfil");
  assert.equal(profile.perfil.nombre, "Smoke Test");
  const updatedProfile = await customer.request("/api/usuarios/perfil", {
    method: "PUT",
    body: { nombre: "Smoke Test Actualizado", telefono: "+52 55 1234 5678", idioma: "es-MX", marketing: true },
  });
  assert.equal(updatedProfile.perfil.marketing, true);
  const privacyExport = await customer.request("/api/usuarios/privacidad/exportar");
  assert.equal(privacyExport.perfil.email, email);
  assert.ok(Array.isArray(privacyExport.pedidos));
  const privacySession = createSession();
  const privacyEmail = `${marker}-privacy@mokka.local`;
  const privacyRegistration = await privacySession.request("/api/usuarios/registro", { method: "POST", expected: 201, body: { nombre: "Privacidad Smoke", email: privacyEmail, contrasena: "PrivacySmoke123" } });
  temporaryPrivacyUserId = privacyRegistration.usuario.id;
  await privacySession.request("/api/usuarios/privacidad/cuenta", { method: "DELETE", body: { confirmacion: "ELIMINAR", contrasena: "PrivacySmoke123" } });
  await privacySession.request("/api/usuarios/perfil", { expected: 401 });
  const anonymizedPrivacyUser = await prisma.user.findUnique({ where: { id: temporaryPrivacyUserId } });
  assert.equal(anonymizedPrivacyUser.active, false);
  assert.equal(anonymizedPrivacyUser.email, null);
  const createdAddress = await customer.request("/api/usuarios/direcciones", {
    method: "POST",
    expected: 201,
    body: {
      etiqueta: "Casa",
      destinatario: "Smoke Test",
      telefono: "+52 55 1234 5678",
      linea1: "Av. Prueba 100",
      ciudad: "Ciudad de México",
      estado: "CDMX",
      codigoPostal: "06600",
      pais: "MX",
      predeterminada: true,
    },
  });
  assert.equal(createdAddress.direccion.predeterminada, true);
  const addresses = await customer.request("/api/usuarios/direcciones");
  assert.equal(addresses.length, 1);

  const likeOn = await customer.request(`/api/productos/${available.id}/like`, { method: "POST" });
  const likeOff = await customer.request(`/api/productos/${available.id}/like`, { method: "POST" });
  assert.equal(likeOn.liked, true);
  assert.equal(likeOff.liked, false);
  assert.equal(likeOn.likes, available.likes + 1, "El contador público debe incluir sólo likes reales.");
  assert.equal(likeOff.likes, available.likes, "Quitar el like debe restaurar el contador real.");

  await customer.request(`/api/productos/${available.id}/resenas`, {
    method: "POST",
    expected: 409,
    body: { estrellas: 5, comentario: reviewComment },
  });

  await customer.request("/api/sugerencias", { method: "POST", body: { comentario: suggestionComment } });
  const resetRequest = await customer.request("/api/usuarios/contrasena/solicitar", { method: "POST", body: { email } });
  assert.ok(resetRequest.tokenDesarrollo, "La prueba requiere el token de recuperación de desarrollo.");
  await customer.request("/api/usuarios/contrasena/restablecer", {
    method: "POST",
    body: { token: resetRequest.tokenDesarrollo, contrasena: updatedPassword },
  });
  const beforeCheckoutStock = available.stock;
  const checkoutKey = `${marker}-checkout`;
  const checkoutBody = { metodoPago: "Tarjeta", propinaPorcentaje: 10, claveIdempotencia: checkoutKey, tipoDeclaracionAlimentaria: "ALLERGY", detalleDeclaracionAlimentaria: "Alergia grave al cacahuate", reconoceContactoCruzado: true };
  const checkout = await customer.request("/api/carrito/checkout", {
    method: "POST",
    headers: { "Idempotency-Key": checkoutKey },
    body: checkoutBody,
  });
  orderId = checkout.pedido.id;
  assert.equal(checkout.pedido.estadoPago, "Pagado");
  assert.match(checkout.pedido.folio, /^ML-\d{8}-[A-F0-9]{10}$/);
  assert.ok(checkout.pedido.desglose.propina > 0);
  assert.ok(checkout.pedido.eventos.some((event) => event.tipo === "ORDER_CREATED"));
  assert.equal(checkout.pedido.pago.proveedor, "CARD_TEST");
  assert.equal(checkout.pedido.pago.intentos.at(-1).estado, "SUCCEEDED");
  assert.deepEqual({ tipo: checkout.pedido.declaracionAlimentaria.tipo, estado: checkout.pedido.declaracionAlimentaria.estadoManejoAlergenos, reconoceContactoCruzado: checkout.pedido.declaracionAlimentaria.reconoceContactoCruzado }, { tipo: "ALLERGY", estado: "DECLARED", reconoceContactoCruzado: true });
  assert.equal(typeof checkout.pedido.nutricion.disponible, "boolean");
  assert.match(checkout.seguimientoToken, /^[A-Za-z0-9_-]{40,}$/);
  assert.match(checkout.seguimientoUrl, /^\/seguimiento#token=/);
  const replay = await customer.request("/api/carrito/checkout", { method: "POST", headers: { "Idempotency-Key": checkoutKey }, body: checkoutBody });
  assert.equal(replay.pedido.id, orderId, "Reintentar la misma clave no debe crear otro pedido.");
  assert.equal(replay.seguimientoToken, checkout.seguimientoToken, "La repetición idempotente conserva el enlace entregado originalmente.");
  await customer.request("/api/carrito/checkout", { method: "POST", expected: 409, headers: { "Idempotency-Key": checkoutKey }, body: { ...checkoutBody, propinaPorcentaje: 15 } });
  const tracking = await customer.request(`/api/pedidos/${orderId}/seguimiento`);
  assert.equal(tracking.folio, checkout.pedido.folio);
  const publicVisitor = createSession();
  const publicTracking = await publicVisitor.request(`/api/pedidos/seguimiento/publico/${checkout.seguimientoToken}`);
  assert.equal(publicTracking.folio, checkout.pedido.folio);
  assert.equal(publicTracking.estado, checkout.pedido.estado);
  const serializedPublicTracking = JSON.stringify(publicTracking);
  for (const privateField of ["email", "usuarioId", "contextoEntrega", "pago", "telefono", "direccion"]) {
    assert.equal(serializedPublicTracking.includes(`\"${privateField}\"`), false, `El seguimiento público no debe exponer ${privateField}.`);
  }
  await publicVisitor.request("/api/pedidos/seguimiento/publico/token-invalido", { expected: 404 });
  const renewedTracking = await customer.request(`/api/pedidos/${orderId}/seguimiento-token/renovar`, { method: "POST" });
  assert.notEqual(renewedTracking.seguimientoToken, checkout.seguimientoToken);
  await publicVisitor.request(`/api/pedidos/seguimiento/publico/${checkout.seguimientoToken}`, { expected: 404 });
  const renewedPublicTracking = await publicVisitor.request(`/api/pedidos/seguimiento/publico/${renewedTracking.seguimientoToken}`);
  assert.equal(renewedPublicTracking.folio, checkout.pedido.folio);
  const history = await customer.request("/api/pedidos/historial");
  assert.ok(history.some((order) => order.id === orderId));
  const repeatedOrder = await customer.request(`/api/pedidos/${orderId}/repetir`, { method: "POST" });
  assert.ok(repeatedOrder.carrito.length > 0, "Repetir debe reconstruir al menos una línea vigente.");
  assert.equal(repeatedOrder.carrito[0].productoId, available.id);
  assert.equal(repeatedOrder.carrito[0].instrucciones, "Prueba automatizada: servir con cuidado");
  await customer.request(`/api/pedidos/${orderId}/repetir`, { method: "POST", expected: 409 });
  for (const item of repeatedOrder.carrito) {
    await customer.request(`/api/carrito/eliminar/${customerId}/${item.idUnicoItem}`, { method: "DELETE" });
  }

  await customer.request("/api/usuarios/logout", { method: "POST" });
  const relogin = createSession();
  await relogin.request("/api/usuarios/login", {
    method: "POST",
    body: { email, contrasena: updatedPassword },
  });
  const historyAfterLogin = await relogin.request("/api/pedidos/historial");
  assert.ok(historyAfterLogin.some((order) => order.id === orderId));

  const admin = createSession();
  await admin.request("/api/admin/login", {
    method: "POST",
    body: { usuario: process.env.ADMIN_USERNAME, contrasena: process.env.ADMIN_PASSWORD },
  });
  const forgedImageForm = new FormData();
  forgedImageForm.append("imagen", new Blob(["contenido que no es una imagen"], { type: "image/png" }), "producto.png");
  const forgedImageResponse = await fetch(`${baseUrl}/api/productos`, {
    method: "POST",
    headers: { Cookie: admin.cookie, Accept: "application/json" },
    body: forgedImageForm,
  });
  assert.equal(forgedImageResponse.status, 400);
  assert.match((await forgedImageResponse.json()).error, /contenido del archivo/i);
  const mfaSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", mfaUsername = `${marker}-mfa`.slice(0,100);
  const mfaUser = await prisma.user.create({ data: { name:"MFA Smoke",username:mfaUsername,passwordHash:await bcrypt.hash("MfaSmoke123",12),provider:"LOCAL",role:"MANAGER",active:true,mfaSecretCipher:encryptTotpSecret(mfaSecret,process.env.SESSION_SECRET||"development-only-session-secret"),mfaEnabledAt:new Date() } });
  temporaryMfaUserId=mfaUser.id;
  const mfaSession=createSession();
  const mfaChallenge=await mfaSession.request("/api/admin/login",{method:"POST",expected:202,body:{usuario:mfaUsername,contrasena:"MfaSmoke123"}});
  assert.equal(mfaChallenge.mfaRequerido,true);
  await mfaSession.request("/api/admin/login",{method:"POST",body:{usuario:mfaUsername,contrasena:"MfaSmoke123",codigoMfa:totpCode(mfaSecret)}});
  const mfaBackofficeSession=await mfaSession.request("/api/admin/sesion");
  assert.equal(mfaBackofficeSession.rol,"MANAGER");
  await mfaSession.request("/api/admin/personal",{expected:403});
  const staffUsername=`${marker}-staff`.slice(0,100);
  let temporaryStaff=await admin.request("/api/admin/personal",{method:"POST",expected:201,body:{nombre:"Personal Smoke",usuario:staffUsername,telefono:"9991114444",contrasena:"StaffSmoke123",rol:"CASHIER"}});temporaryStaffUserId=temporaryStaff.id;assert.equal(temporaryStaff.rol,"CASHIER");
  await prisma.user.update({where:{id:temporaryStaffUserId},data:{mfaSecretCipher:encryptTotpSecret(mfaSecret,process.env.SESSION_SECRET||"development-only-session-secret"),mfaRecoveryCodeHashes:["hash-temporal"],mfaEnabledAt:new Date()}});
  const staffSession=createSession();
  const staffChallenge=await staffSession.request("/api/admin/login",{method:"POST",expected:202,body:{usuario:staffUsername,contrasena:"StaffSmoke123"}});assert.equal(staffChallenge.mfaRequerido,true);
  await staffSession.request("/api/admin/login",{method:"POST",body:{usuario:staffUsername,contrasena:"StaffSmoke123",codigoMfa:totpCode(mfaSecret)}});
  const staffBackofficeSession=await staffSession.request("/api/admin/sesion");assert.equal(staffBackofficeSession.rol,"CASHIER");assert.ok(staffBackofficeSession.capacidades.includes("backoffice.access"));assert.ok(staffBackofficeSession.capacidades.includes("cash_shifts.manage"));assert.equal(staffBackofficeSession.capacidades.includes("users.manage"),false);assert.equal(staffBackofficeSession.capacidades.includes("settings.manage"),false);
  await staffSession.request("/api/admin/personal",{expected:403});
  await staffSession.request("/api/admin/configuracion-comercial",{expected:403});
  await admin.request(`/api/admin/personal/${temporaryStaffUserId}/mfa/restablecer`,{method:"POST"});
  const staffAfterMfaReset=await prisma.user.findUnique({where:{id:temporaryStaffUserId}});assert.equal(staffAfterMfaReset.mfaEnabledAt,null);assert.equal(staffAfterMfaReset.mfaRecoveryCodeHashes,null);
  temporaryStaff=await admin.request(`/api/admin/personal/${temporaryStaffUserId}`,{method:"PUT",body:{nombre:"Personal Smoke Editado",rol:"KITCHEN",activo:false}});assert.equal(temporaryStaff.rol,"KITCHEN");assert.equal(temporaryStaff.activo,false);
  const staffList=await admin.request("/api/admin/personal");assert.ok(staffList.some((entry)=>entry.id===temporaryStaffUserId&&!entry.activo));
  const supportTicket = await relogin.request("/api/soporte/tickets", { method: "POST", expected: 201, body: { tipo: "ORDER_ISSUE", asunto: "Seguimiento automatizado", descripcion: "Necesito ayuda de prueba con el pedido registrado.", pedidoId: orderId } });
  temporarySupportTicketId = supportTicket.id;
  assert.equal(supportTicket.prioridad, "HIGH");
  let supportAdmin = await admin.request("/api/admin/soporte/tickets");
  assert.ok(supportAdmin.some((ticket) => ticket.id === temporarySupportTicketId));
  supportAdmin = await admin.request(`/api/admin/soporte/tickets/${temporarySupportTicketId}/mensajes`, { method: "POST", body: { mensaje: "Nota interna automatizada", interna: true } });
  assert.ok(supportAdmin.mensajes.some((message) => message.visibilidad === "INTERNAL"));
  const customerTicketsWithoutInternal = await relogin.request("/api/soporte/tickets");
  assert.equal(customerTicketsWithoutInternal.find((ticket) => ticket.id === temporarySupportTicketId).mensajes.some((message) => message.visibilidad === "INTERNAL"), false);
  await admin.request(`/api/admin/soporte/tickets/${temporarySupportTicketId}/mensajes`, { method: "POST", body: { mensaje: "Respuesta pública automatizada" } });
  const processedNotifications = await admin.request("/api/admin/notificaciones/procesar", { method: "POST", body: { limite: 100 } });
  assert.ok(processedNotifications.enviadas >= 2, "La cola debe entregar avisos internos y correo en modo de desarrollo.");
  const emailDelivery = await prisma.notificationDelivery.findFirst({ where: { userId: customerId, eventType: "ORDER_CREATED", channel: "EMAIL" } });
  assert.equal(emailDelivery.status, "SENT");
  assert.match(emailDelivery.providerReference, /^log-[a-f0-9]{24}$/);
  await prisma.notificationDelivery.update({ where: { id: emailDelivery.id }, data: { status: "PROCESSING", attempts: 1, lastAttemptAt: new Date(Date.now() - 16 * 60_000), sentAt: null, providerReference: null } });
  const recoveredNotifications = await admin.request("/api/admin/notificaciones/procesar", { method: "POST", body: { limite: 100 } });
  assert.ok(recoveredNotifications.recuperadas >= 1, "La cola debe recuperar entregas abandonadas en PROCESSING.");
  const recoveredEmailDelivery = await prisma.notificationDelivery.findUnique({ where: { id: emailDelivery.id } });
  assert.equal(recoveredEmailDelivery.status, "SENT");
  assert.match(recoveredEmailDelivery.providerReference, /^log-[a-f0-9]{24}$/);
  const notifications = await relogin.request("/api/usuarios/notificaciones");
  assert.ok(notifications.some((entry) => entry.tipo === "ORDER_CREATED" && entry.datos.orderId === orderId));
  const supportNotification = notifications.find((entry) => entry.tipo === "SUPPORT_REPLY" && entry.datos.ticketId === temporarySupportTicketId);
  assert.ok(supportNotification, "La respuesta pública debe generar un aviso de soporte.");
  await relogin.request(`/api/usuarios/notificaciones/${supportNotification.id}/leer`, { method: "POST" });
  const readNotifications = await relogin.request("/api/usuarios/notificaciones");
  assert.equal(readNotifications.find((entry) => entry.id === supportNotification.id).leida, true);
  const preferences = await relogin.request("/api/usuarios/notificaciones/preferencias");
  assert.equal(preferences.soporte, true);
  await relogin.request("/api/usuarios/notificaciones/preferencias", { method: "PUT", body: { ...preferences, soporte: false } });
  const supportDeliveriesBeforeOptOut = await prisma.notificationDelivery.count({ where: { userId: customerId, eventType: "SUPPORT_REPLY" } });
  await admin.request(`/api/admin/soporte/tickets/${temporarySupportTicketId}/mensajes`, { method: "POST", body: { mensaje: "Respuesta que respeta preferencia" } });
  const supportDeliveriesAfterOptOut = await prisma.notificationDelivery.count({ where: { userId: customerId, eventType: "SUPPORT_REPLY" } });
  assert.equal(supportDeliveriesAfterOptOut, supportDeliveriesBeforeOptOut);
  const notificationAdmin = await admin.request("/api/admin/notificaciones");
  assert.ok(notificationAdmin.plantillas.some((template) => template.evento === "SUPPORT_REPLY"));
  const customerReply = await relogin.request(`/api/soporte/tickets/${temporarySupportTicketId}/mensajes`, { method: "POST", body: { mensaje: "Confirmo recepción de la respuesta" } });
  assert.equal(customerReply.estado, "IN_PROGRESS");
  const resolvedSupport = await admin.request(`/api/admin/soporte/tickets/${temporarySupportTicketId}`, { method: "PUT", body: { estado: "RESOLVED", prioridad: "HIGH" } });
  assert.equal(resolvedSupport.estado, "RESOLVED");
  const adminBranches = await admin.request("/api/admin/sucursales");
  const adminCategories = await admin.request("/api/admin/categorias");
  const adminBranch = adminBranches.find((candidate) => candidate.codigo === branch.codigo);
  assert.ok(adminBranch);
  const contextualInventory = await admin.request(`/api/admin/existencias-productos?sucursalId=${adminBranch.id}&canal=WEB`);
  const contextualProduct = contextualInventory.productos.find((product) => product.id === available.id);
  assert.ok(contextualProduct?.ofertaConfigurada, "El inventario administrativo debe leer la oferta de sucursal/canal.");
  await admin.request(`/api/admin/existencias-productos/${available.id}`, {
    method: "PUT",
    body: { sucursalId: adminBranch.id, canal: "WEB", stock: contextualProduct.stock },
  });
  const initialOperations = await admin.request(`/api/admin/operacion?sucursalId=${adminBranch.id}`);
  assert.ok(initialOperations.estaciones.length >= 5);
  const fulfillmentPause = await admin.request("/api/admin/operacion/pausas", { method: "POST", expected: 201, body: { sucursalId: adminBranch.id, alcance: "FULFILLMENT", modalidad: "DINE_IN", motivo: "Pausa temporal automatizada", terminaEn: new Date(Date.now() + 30 * 60_000).toISOString() } });
  operationalPauseIds.push(fulfillmentPause.id);
  await admin.request(`/api/admin/pos/catalogo?sucursalId=${adminBranch.id}&modalidad=DINE_IN`, { expected: 409 });
  await admin.request(`/api/admin/operacion/pausas/${fulfillmentPause.id}/reanudar`, { method: "POST" });
  const firstStation = initialOperations.estaciones[0];
  await admin.request(`/api/admin/operacion/estaciones/${firstStation.id}/capacidad`, { method: "PUT", body: { capacidad: 1 } });
  const capacityOperations = await admin.request(`/api/admin/operacion?sucursalId=${adminBranch.id}`);
  assert.equal(capacityOperations.estaciones.find((station) => station.id === firstStation.id).capacidad, 1);
  await admin.request(`/api/admin/operacion/estaciones/${firstStation.id}/capacidad`, { method: "PUT", body: { capacidad: 10 } });
  assert.ok(adminCategories.length >= categories.length);
  await admin.request(`/api/admin/sucursales/${adminBranch.id}`, {
    method: "PUT",
    body: {
      nombre: adminBranch.nombre,
      codigo: adminBranch.codigo,
      zonaHoraria: adminBranch.zonaHoraria,
      direccion: adminBranch.direccion.linea1,
      direccion2: adminBranch.direccion.linea2,
      ciudad: adminBranch.direccion.ciudad,
      estado: adminBranch.direccion.estado,
      codigoPostal: adminBranch.direccion.codigoPostal,
      pais: adminBranch.direccion.pais,
      telefono: adminBranch.telefono,
      activa: adminBranch.activa,
      predeterminada: adminBranch.predeterminada,
      capacidadIntervalo: adminBranch.capacidadIntervalo,
      horarios: adminBranch.horarios,
      canales: adminBranch.canales,
    },
  });
  const adminConfigurator = await admin.request("/api/admin/configurador");
  const configuredProduct = adminConfigurator.productos.find((product) => product.id === available.id);
  assert.ok(configuredProduct, "El producto de prueba debe aparecer en el configurador administrativo.");
  assert.ok(adminConfigurator.grupos.length >= 20, "Se esperaba el catálogo completo de grupos de modificadores.");
  const savedConfigurator = await admin.request(`/api/admin/configurador/productos/${available.id}`, {
    method: "PUT",
    body: {
      variantes: configuredProduct.variantes,
      gruposModificadoresIds: configuredProduct.gruposModificadoresIds,
    },
  });
  assert.equal(savedConfigurator.productos.find((product) => product.id === available.id).variantes.length, configuredProduct.variantes.length);
  const commerceSettings = await admin.request("/api/admin/configuracion-comercial");
  assert.equal(commerceSettings.moneda, "MXN");
  await admin.request("/api/admin/configuracion-comercial", { method: "PUT", body: commerceSettings });
  const temporaryCategory = await admin.request("/api/admin/categorias", {
    method: "POST", expected: 201,
    body: { nombre: `${marker} categoría`, slug: `${marker}-category`, descripcion: "Categoría temporal", orden: 999, activa: true },
  });
  temporaryCategoryId = temporaryCategory.id;
  const temporaryCategoryProduct = await prisma.product.create({
    data: {
      name: `${marker} producto de categoría`,
      description: "Producto inactivo para validar la proyección de categoría.",
      price: 1,
      image: "/img/placeholder-product.svg",
      category: `${marker} categoría`,
      categoryId: temporaryCategoryId,
      active: false,
    },
  });
  temporaryCategoryProductId = temporaryCategoryProduct.id;
  await admin.request(`/api/admin/categorias/${temporaryCategoryId}`, {
    method: "PUT", body: { nombre: `${marker} categoría editada`, descripcion: "Editada", orden: 998, activa: true },
  });
  const projectedCategoryProduct = await prisma.product.findUnique({ where: { id: temporaryCategoryProductId } });
  assert.equal(projectedCategoryProduct.category, `${marker} categoría editada`, "Renombrar una categoría debe sincronizar su proyección textual.");
  await admin.request(`/api/admin/categorias/${temporaryCategoryId}`, { method: "DELETE" });

  const temporaryGroup = await admin.request("/api/admin/configurador/grupos", {
    method: "POST", expected: 201,
    body: {
      nombre: `${marker} grupo`, codigo: `${marker}-group`, descripcion: "Grupo temporal", minimo: 0, maximo: 1, orden: 999,
      opciones: [{ nombre: "Sin cambio", diferenciaPrecio: 0, predeterminada: true, activa: true }],
    },
  });
  temporaryGroupId = temporaryGroup.id;
  const temporaryGroupDto = temporaryGroup.grupos.find((group) => group.id === temporaryGroupId);
  await admin.request(`/api/admin/configurador/grupos/${temporaryGroupId}`, {
    method: "PUT",
    body: {
      ...temporaryGroupDto,
      nombre: `${marker} grupo editado`,
      opciones: [...temporaryGroupDto.opciones, { nombre: "Extra temporal", diferenciaPrecio: 5, predeterminada: false, activa: true }],
    },
  });
  await admin.request(`/api/admin/configurador/grupos/${temporaryGroupId}`, { method: "DELETE" });

  const inventory = await admin.request(`/api/admin/inventario/ingredientes?sucursalId=${adminBranch.id}`);
  assert.ok(inventory.unidades.length >= 5, "Se esperaban unidades de masa, volumen y conteo.");
  assert.ok(inventory.ingredientes.length >= 20, "Se esperaba el inventario base de una cafetería real.");
  const countUnit = inventory.unidades.find((unit) => unit.codigo === "UNIT");
  assert.ok(countUnit, "Debe existir la unidad de conteo.");
  const temporaryIngredient = await admin.request("/api/admin/inventario/ingredientes", {
    method: "POST",
    expected: 201,
    body: { sku: `${marker}-ingredient`, nombre: `${marker} ingrediente`, unidadId: countUnit.id, costoBase: 4.5, minimo: 2, puntoReorden: 3, vidaUtilDias: 30 },
  });
  temporaryIngredientId = temporaryIngredient.id;
  const receiptKey = `${marker}-inventory-receipt`;
  const temporaryLot = await admin.request("/api/admin/inventario/lotes", {
    method: "POST",
    expected: 201,
    body: { sucursalId: adminBranch.id, ingredienteId: temporaryIngredientId, codigoLote: `${marker}-lot`, cantidad: 10, costoUnitario: 4.5, claveIdempotencia: receiptKey, motivo: "Recepción automatizada de prueba" },
  });
  temporaryLotId = temporaryLot.id;
  const repeatedReceipt = await admin.request("/api/admin/inventario/lotes", {
    method: "POST",
    body: { sucursalId: adminBranch.id, ingredienteId: temporaryIngredientId, codigoLote: `${marker}-lot`, cantidad: 10, costoUnitario: 4.5, claveIdempotencia: receiptKey, motivo: "Recepción automatizada de prueba" },
  });
  assert.equal(repeatedReceipt.repetido, true);
  const inventoryMovement = await admin.request(`/api/admin/inventario/lotes/${temporaryLotId}/movimientos`, {
    method: "POST",
    body: { tipo: "WASTE", cantidad: 1.5, motivo: "Merma automatizada de prueba", claveIdempotencia: `${marker}-inventory-waste` },
  });
  assert.equal(inventoryMovement.existencia, 8.5);
  const repeatedMovement = await admin.request(`/api/admin/inventario/lotes/${temporaryLotId}/movimientos`, {
    method: "POST",
    body: { tipo: "WASTE", cantidad: 1.5, motivo: "Merma automatizada de prueba", claveIdempotencia: `${marker}-inventory-waste` },
  });
  assert.equal(repeatedMovement.repetido, true);
  const kardex = await admin.request(`/api/admin/inventario/kardex?sucursalId=${adminBranch.id}&ingredienteId=${temporaryIngredientId}`);
  assert.ok(kardex.some((movement) => movement.tipo === "PURCHASE_RECEIPT"));
  assert.ok(kardex.some((movement) => movement.tipo === "WASTE" && movement.cantidad === -1.5));
  const temporaryRecipe = await admin.request(`/api/admin/inventario/recetas/${available.id}/versiones`, {
    method: "POST",
    expected: 201,
    body: { estado: "DRAFT", rendimiento: 1, notas: "Versión automatizada de prueba", componentes: [{ ingredienteId: temporaryIngredientId, cantidad: 1, mermaPorcentaje: 0 }] },
  });
  temporaryRecipeVersionId = temporaryRecipe.id;
  assert.equal(temporaryRecipe.estado, "DRAFT");

  const temporarySupplier = await admin.request("/api/admin/compras/proveedores", {
    method: "POST",
    expected: 201,
    body: { codigo: `${marker}-supplier`, nombre: `${marker} proveedor`, entregaDias: 2, ingredientes: [{ ingredienteId: temporaryIngredientId, skuProveedor: `${marker}-vendor-sku`, costoUnitario: 4.25, compraMinima: 1, preferido: true }] },
  });
  temporarySupplierId = temporarySupplier.id;
  const purchasesBefore = await admin.request(`/api/admin/compras?sucursalId=${adminBranch.id}`);
  assert.ok(purchasesBefore.proveedores.some((supplier) => supplier.id === temporarySupplierId));
  const purchaseOrder = await admin.request("/api/admin/compras/ordenes", {
    method: "POST",
    expected: 201,
    body: { sucursalId: adminBranch.id, proveedorId: temporarySupplierId, notas: "Orden automatizada de prueba", lineas: [{ ingredienteId: temporaryIngredientId, cantidad: 10, costoUnitario: 4.25 }] },
  });
  temporaryPurchaseOrderId = purchaseOrder.id;
  assert.equal(purchaseOrder.estado, "DRAFT");
  await admin.request(`/api/admin/compras/ordenes/${temporaryPurchaseOrderId}/recibir`, { method: "POST", expected: 409, headers: { "Idempotency-Key": `${marker}-purchase-before-approval` }, body: { claveIdempotencia: `${marker}-purchase-before-approval`, lineas: [{ lineaId: purchaseOrder.lineas[0].id, cantidad: 1, codigoLote: `${marker}-blocked` }] } });
  const approvedPurchaseOrder = await admin.request(`/api/admin/compras/ordenes/${temporaryPurchaseOrderId}/aprobar`, { method: "POST" });
  assert.equal(approvedPurchaseOrder.estado, "SENT");
  assert.ok(approvedPurchaseOrder.aprobadoPor);
  const firstPurchaseReceiptKey = `${marker}-purchase-partial`;
  const firstPurchaseReceipt = await admin.request(`/api/admin/compras/ordenes/${temporaryPurchaseOrderId}/recibir`, {
    method: "POST", expected: 201, headers: { "Idempotency-Key": firstPurchaseReceiptKey },
    body: { claveIdempotencia: firstPurchaseReceiptKey, notas: "Recepción parcial automatizada", documentoProveedor: `${marker}-REM-1`, documentoUrl: "https://example.com/documento-controlado", lineas: [{ lineaId: purchaseOrder.lineas[0].id, cantidad: 4, costoUnitario: 4.75, codigoLote: `${marker}-po-lot-1` }] },
  });
  assert.ok(firstPurchaseReceipt.id);
  const repeatedPurchaseReceipt = await admin.request(`/api/admin/compras/ordenes/${temporaryPurchaseOrderId}/recibir`, {
    method: "POST", headers: { "Idempotency-Key": firstPurchaseReceiptKey },
    body: { claveIdempotencia: firstPurchaseReceiptKey, notas: "Recepción parcial automatizada", lineas: [{ lineaId: purchaseOrder.lineas[0].id, cantidad: 4, codigoLote: `${marker}-po-lot-1` }] },
  });
  assert.equal(repeatedPurchaseReceipt.repetido, true);
  const purchasesPartial = await admin.request(`/api/admin/compras?sucursalId=${adminBranch.id}`);
  assert.equal(purchasesPartial.ordenes.find((order) => order.id === temporaryPurchaseOrderId).estado, "PARTIALLY_RECEIVED");
  const partialReceipt = purchasesPartial.ordenes.find((order) => order.id === temporaryPurchaseOrderId).recepciones[0];
  assert.equal(partialReceipt.documentoProveedor, `${marker}-REM-1`);
  assert.equal(partialReceipt.lotes[0].diferenciaUnitaria, 0.5);
  await admin.request(`/api/admin/compras/ordenes/${temporaryPurchaseOrderId}/recibir`, {
    method: "POST", expected: 201, headers: { "Idempotency-Key": `${marker}-purchase-complete` },
    body: { claveIdempotencia: `${marker}-purchase-complete`, notas: "Recepción final automatizada", lineas: [{ lineaId: purchaseOrder.lineas[0].id, cantidad: 6, codigoLote: `${marker}-po-lot-2` }] },
  });
  const purchasesComplete = await admin.request(`/api/admin/compras?sucursalId=${adminBranch.id}`);
  const completedPurchase = purchasesComplete.ordenes.find((order) => order.id === temporaryPurchaseOrderId);
  assert.equal(completedPurchase.estado, "RECEIVED");
  assert.equal(completedPurchase.lineas[0].recibido, 10);

  const transferBranch = await admin.request("/api/admin/sucursales", {
    method: "POST", expected: 201,
    body: {
      codigo: `${marker}-transfer`.slice(0, 50),
      nombre: "Sucursal temporal de prueba",
      direccion: "Entorno automatizado",
      ciudad: "Mérida",
      estado: "Yucatán",
      codigoPostal: "00000",
      activa: true,
      canales: [{ canal: "WEB", modalidad: "PICKUP", habilitado: true, preparacionMinutos: 35 }],
    },
  });
  temporaryTransferBranchId = transferBranch.id;
  const [temporaryBranchRules, activeCategoryCount, temporaryBranchOffers, activeProductCount] = await Promise.all([
    prisma.categoryBranchRule.count({ where: { branchId: temporaryTransferBranchId, active: true } }),
    prisma.category.count({ where: { active: true } }),
    prisma.branchProductOffer.count({ where: { branchId: temporaryTransferBranchId, channel: "WEB", active: true, stock: 0 } }),
    prisma.product.count({ where: { active: true } }),
  ]);
  assert.equal(temporaryBranchRules, activeCategoryCount, "Una sucursal nueva debe heredar todas las categorías activas.");
  assert.equal(temporaryBranchOffers, activeProductCount, "Una sucursal nueva debe iniciar ofertas WEB explícitas con stock cero.");
  const dispatchKey = `${marker}-transfer-out`;
  const dispatchedTransfer = await admin.request("/api/admin/inventario/transferencias", { method: "POST", expected: 201, headers: { "Idempotency-Key": dispatchKey }, body: { sucursalOrigenId: adminBranch.id, sucursalDestinoId: temporaryTransferBranchId, motivo: "Transferencia automatizada entre sucursales", claveIdempotencia: dispatchKey, lineas: [{ loteId: temporaryLotId, cantidad: 1.5 }] } });
  temporaryInventoryTransferId = dispatchedTransfer.id;
  assert.equal(dispatchedTransfer.estado, "IN_TRANSIT");
  const transferReceiptKey = `${marker}-transfer-in`;
  const receivedTransfer = await admin.request(`/api/admin/inventario/transferencias/${temporaryInventoryTransferId}/recibir`, { method: "POST", headers: { "Idempotency-Key": transferReceiptKey }, body: { claveIdempotencia: transferReceiptKey } });
  assert.equal(receivedTransfer.estado, "RECEIVED");
  const transferKardex = await admin.request(`/api/admin/inventario/kardex?sucursalId=${temporaryTransferBranchId}&ingredienteId=${temporaryIngredientId}`);
  assert.ok(transferKardex.some((movement) => movement.tipo === "TRANSFER_IN" && movement.cantidad === 1.5));
  const repeatedTransferReceipt = await admin.request(`/api/admin/inventario/transferencias/${temporaryInventoryTransferId}/recibir`, { method: "POST", headers: { "Idempotency-Key": transferReceiptKey }, body: { claveIdempotencia: transferReceiptKey } });
  assert.equal(repeatedTransferReceipt.estado, "RECEIVED");

  let compliance = await admin.request("/api/admin/cumplimiento");
  assert.ok(compliance.controles.length >= 21, "El seed debe incluir controles de inocuidad, accesibilidad, seguridad, continuidad y regulación.");
  assert.ok(compliance.pedidosAlergia.some(order => order.id === orderId && order.estado === "DECLARED"));
  for (const status of ["ACCEPTED", "PREPARED", "SEALED"]) {
    const handled = await admin.request(`/api/admin/inocuidad/pedidos/${orderId}/alergenos`, { method: "PUT", body: { estado: status, notas: `Evidencia automatizada para ${status}` } });
    assert.equal(handled.estado, status);
  }
  const nutritionProfile = await admin.request(`/api/admin/cumplimiento/nutricion/productos/${temporaryCategoryProductId}`, { method: "PUT", body: { descripcionPorcion: "Porción automatizada", cantidadPorcion: 355, unidadPorcion: "ml", caloriesKcal: 120, proteinG: 3, carbohydratesG: 24, sugarsG: 18, fatG: 2, sodiumMg: 45, caffeineMg: 80, fuenteUrl: "https://example.org/smoke-nutrition", metodologia: "Ficha técnica de prueba", pais: "MX", verificadoEn: new Date().toISOString() } });
  assert.equal(nutritionProfile.perfil.disponible, true);
  assert.equal(nutritionProfile.perfil.nutrientes.caffeineMg, 80);
  const safetyLog = await admin.request("/api/admin/inocuidad/bitacora", { method: "POST", expected: 201, body: { tipo: "RECEIVING_TEMPERATURE", sucursalId: adminBranch.id, loteId: temporaryLotId, valor: 3.5, unidad: "°C", minimo: 0, maximo: 5, detalle: "Temperatura automatizada dentro de límite" } });
  temporarySafetyLogIds.push(safetyLog.id);
  assert.equal(safetyLog.aprobado, true);
  const failedSafetyLog = await admin.request("/api/admin/inocuidad/bitacora", { method: "POST", expected: 201, body: { tipo: "CLEANING_SANITIZATION", sucursalId: adminBranch.id, aprobado: false, detalle: "Superficie pendiente de sanitización", accionCorrectiva: "Sanitizar y volver a verificar" } });
  temporarySafetyLogIds.push(failedSafetyLog.id);
  assert.equal(failedSafetyLog.aprobado, false);
  const complianceControl = await admin.request("/api/admin/cumplimiento/controles", { method: "POST", expected: 201, body: { codigo: `${marker}-control`, dominio: "CONTINUITY", severidad: "HIGH", titulo: "Control temporal de continuidad", descripcion: "Verificación automatizada del flujo completo", responsableId: Number(process.env.SMOKE_ADMIN_ID || 0) || undefined } });
  temporaryComplianceControlId = complianceControl.id;
  const completedControl = await admin.request(`/api/admin/cumplimiento/controles/${temporaryComplianceControlId}`, { method: "PUT", body: { estado: "COMPLETED", notas: "Evidencia automatizada validada por smoke" } });
  assert.equal(completedControl.estado, "COMPLETED");
  const recall = await admin.request("/api/admin/inocuidad/retiros", { method: "POST", expected: 201, body: { severidad: "HIGH", titulo: "Retiro automatizado de prueba", motivo: "Validar cuarentena y conciliación transaccional", instruccionesVerificadas: "Separar el lote y detener su uso", lotesIds: [temporaryLotId] } });
  temporaryRecallId = recall.id;
  const activeRecall = await admin.request(`/api/admin/inocuidad/retiros/${temporaryRecallId}/activar`, { method: "POST" });
  assert.equal(activeRecall.estado, "ACTIVE");
  assert.equal(activeRecall.lotes[0].estado, "QUARANTINED");
  await admin.request(`/api/admin/inocuidad/retiros/${temporaryRecallId}/lotes/${temporaryLotId}`, { method: "PUT", body: { cantidadRecuperada: 0, disposicion: "RELEASED", notas: "Lote liberado después de verificación" } });
  const closedRecall = await admin.request(`/api/admin/inocuidad/retiros/${temporaryRecallId}/cerrar`, { method: "POST", body: { causaRaiz: "Simulación controlada", accionCorrectiva: "Prueba completada sin riesgo" } });
  assert.equal(closedRecall.estado, "CLOSED");
  assert.equal(closedRecall.lotes[0].estado, "ACTIVE");
  compliance = await admin.request("/api/admin/cumplimiento");
  assert.ok(compliance.controles.some(control => control.codigo === `FS-INC-${failedSafetyLog.id}`));

  const temporaryPromotion = await admin.request("/api/admin/promociones", {
    method: "POST", expected: 201,
    body: { codigo: `${marker}-promo`, nombre: `${marker} promoción`, tipo: "PERCENTAGE", valor: 10, subtotalMinimo: 1, descuentoMaximo: 25, iniciaEn: new Date(Date.now() - 60_000).toISOString(), terminaEn: new Date(Date.now() + 86_400_000).toISOString(), estado: "ACTIVE", combinacion: "STACKABLE", prioridad: 10, requiereCupon: true, limiteUsos: 100, limitePorUsuario: 2, canales: ["WEB"], modalidades: ["PICKUP"], productosIds: [available.id], categoriasIds: [] },
  });
  temporaryPromotionId = temporaryPromotion.id;
  const promotionSimulation = await admin.request("/api/admin/promociones/simular", { method: "POST", body: { subtotal: 100, envio: 0, canal: "WEB", modalidad: "PICKUP", cupon: `${marker}-promo`, lineas: [{ productoId: available.id, categoriaId: available.categoriaId, subtotal: 100 }] } });
  assert.equal(promotionSimulation.descuentoTotal, 10);
  const loyaltyAdjustmentKey = `${marker}-loyalty-adjust`;
  const loyaltyAdjustment = await admin.request(`/api/admin/fidelidad/${customerId}/ajustar`, { method: "POST", headers: { "Idempotency-Key": loyaltyAdjustmentKey }, body: { puntos: 100, motivo: "Saldo automatizado de prueba", claveIdempotencia: loyaltyAdjustmentKey } });
  assert.equal(loyaltyAdjustment.puntosDisponibles, 100);
  const repeatedLoyaltyAdjustment = await admin.request(`/api/admin/fidelidad/${customerId}/ajustar`, { method: "POST", headers: { "Idempotency-Key": loyaltyAdjustmentKey }, body: { puntos: 100, motivo: "Saldo automatizado de prueba", claveIdempotencia: loyaltyAdjustmentKey } });
  assert.equal(repeatedLoyaltyAdjustment.repetido, true);
  const loyaltyAccount = await relogin.request("/api/usuarios/fidelidad");
  assert.equal(loyaltyAccount.puntosDisponibles, 100);
  await prisma.$transaction(async (tx) => {
    const account = await tx.loyaltyAccount.findUniqueOrThrow({ where: { userId: customerId } });
    await tx.loyaltyAccount.update({ where: { id: account.id }, data: { availablePoints: { increment: 7 }, lifetimePoints: { increment: 7 } } });
    await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: account.id, type: "EARN", pointsDelta: 7, idempotencyKey: `${marker}-expired-earn`, reason: "Lote vencido automatizado", expiresAt: new Date(Date.now() - 60_000) } });
  });
  const expirationRun = await admin.request("/api/admin/fidelidad/vencimientos/procesar", { method: "POST" });
  assert.equal(expirationRun.puntosVencidos, 7);
  const loyaltyAfterExpiration = await relogin.request("/api/usuarios/fidelidad");
  assert.equal(loyaltyAfterExpiration.puntosDisponibles, 100);
  assert.ok(loyaltyAfterExpiration.movimientos.some((movement) => movement.tipo === "EXPIRE" && movement.puntos === -7));

  await prisma.product.update({ where: { id: available.id }, data: { stock: 0 } });
  await relogin.request("/api/carrito/agregar-pedido", {
    method: "POST",
    body: { productoPrincipalId: available.id, productosAdicionalesIds: [], extrasIds: [] },
  });
  const rejectionCheckout = await relogin.request("/api/carrito/checkout", {
    method: "POST",
    body: { metodoPago: "Tarjeta", claveIdempotencia: `${marker}-production-reject` },
  });
  const projectedAfterCheckout = await prisma.product.findUnique({ where: { id: available.id } });
  const offersAfterCheckout = await prisma.branchProductOffer.findMany({ where: { productId: available.id, active: true } });
  assert.equal(projectedAfterCheckout.stock, Math.max(...offersAfterCheckout.map((offer) => offer.stock)), "Checkout must rebuild the projection without using it as a sales limit.");
  rejectedOrderId = rejectionCheckout.pedido.id;
  const rejectedOrder = await admin.request(`/api/admin/pedidos/${rejectedOrderId}/rechazar`, {
    method: "POST",
    body: { motivo: "Capacidad operativa agotada para esta prueba", versionEsperada: rejectionCheckout.pedido.version },
  });
  assert.equal(rejectedOrder.estado, "Cancelado");
  assert.equal(rejectedOrder.estadoPago, "Reembolsado");
  assert.equal(rejectedOrder.produccion.decision, "REJECTED");
  assert.match(rejectedOrder.produccion.motivoRechazo, /Capacidad operativa/);
  const cancelledOrders = await admin.request(`/api/admin/pedidos/${orderId}/estado`, {
    method: "PUT",
    body: { estado: "CANCELLED", versionEsperada: checkout.pedido.version },
  });
  const cancelled = cancelledOrders.find((order) => order.id === orderId);
  assert.equal(cancelled.estado, "Cancelado");
  assert.equal(cancelled.estadoPago, "Reembolsado");
  assert.equal(cancelled.pago.reembolsado, cancelled.pago.monto);
  assert.equal(cancelled.pago.reembolsos.length, 1);
  const afterCancel = await admin.request(`/api/productos/${available.id}`);
  assert.equal(afterCancel.stock, beforeCheckoutStock);

  await relogin.request("/api/carrito/agregar-pedido", {
    method: "POST",
    body: { productoPrincipalId: available.id, productosAdicionalesIds: [], extrasIds: [] },
  });
  const customerCancellationCheckout = await relogin.request("/api/carrito/checkout", {
    method: "POST",
    body: { metodoPago: "Tarjeta", cupon: `${marker}-promo`, puntosCanjear: 20, claveIdempotencia: `${marker}-customer-cancel` },
  });
  customerCancelledOrderId = customerCancellationCheckout.pedido.id;
  assert.ok(customerCancellationCheckout.pedido.promociones.some((promotion) => promotion.id === temporaryPromotionId && promotion.estado === "APPLIED"));
  assert.ok(customerCancellationCheckout.pedido.fidelidad.movimientos.some((movement) => movement.tipo === "RESERVE" && movement.reservados === 20));
  const customerCancelled = await relogin.request(`/api/pedidos/${customerCancelledOrderId}/cancelar`, { method: "POST", body: { versionEsperada: customerCancellationCheckout.pedido.version } });
  assert.equal(customerCancelled.estado, "Cancelado");
  assert.equal(customerCancelled.estadoPago, "Reembolsado");
  assert.ok(customerCancelled.eventos.some((event) => event.tipo === "ORDER_CANCELLED_BY_CUSTOMER"));
  assert.ok(customerCancelled.promociones.some((promotion) => promotion.id === temporaryPromotionId && promotion.estado === "REVERSED"));
  const loyaltyAfterCancellation = await relogin.request("/api/usuarios/fidelidad");
  assert.equal(loyaltyAfterCancellation.puntosDisponibles, 100);
  assert.equal(loyaltyAfterCancellation.puntosReservados, 0);

  await relogin.request("/api/carrito/contexto", {
    method: "PUT",
    body: { sucursal: branch.codigo, canal: "DELIVERY", modalidad: "DELIVERY" },
  });
  const coverageQuote = await relogin.request("/api/entrega/cobertura", { method: "POST", body: { direccionId: createdAddress.direccion.id } });
  assert.ok(["COVERED", "REVIEW_REQUIRED", "NOT_CONFIGURED"].includes(coverageQuote.status));
  const deliveryCatalog = await relogin.request(`/api/productos?sucursal=${branch.codigo}&canal=DELIVERY&modalidad=DELIVERY`);
  const deliveryProducts = deliveryCatalog
    .filter((product) => product.stock > 0 && product.categoria !== "Extras")
    .sort((left, right) => right.precio - left.precio)
    .slice(0, 2);
  assert.equal(deliveryProducts.length, 2, "Se requieren dos productos para probar el mínimo de delivery.");
  for (const product of deliveryProducts) {
    await relogin.request("/api/carrito/agregar-pedido", {
      method: "POST",
      body: { productoPrincipalId: product.id, productosAdicionalesIds: [], extrasIds: [] },
    });
  }
  const localFutureParts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: branch.zonaHoraria,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(Date.now() + 2 * 86_400_000)).map((part) => [part.type, part.value]));
  const scheduledFor = `${localFutureParts.year}-${localFutureParts.month}-${localFutureParts.day}T18:00:00.000Z`;
  const deliveryCheckout = await relogin.request("/api/carrito/checkout", {
    method: "POST",
    body: {
      metodoPago: "Tarjeta",
      direccionId: createdAddress.direccion.id,
      programadoPara: scheduledFor,
      notasPedido: "Entregar siguiendo las instrucciones guardadas",
      claveIdempotencia: `${marker}-delivery`,
    },
  });
  deliveryOrderId = deliveryCheckout.pedido.id;
  assert.equal(deliveryCheckout.pedido.modalidad, "DELIVERY");
  assert.equal(deliveryCheckout.pedido.contextoEntrega.addressId, createdAddress.direccion.id);
  assert.equal(deliveryCheckout.pedido.programadoPara, scheduledFor);
  assert.equal(deliveryCheckout.pedido.notasPedido, "Entregar siguiendo las instrucciones guardadas");
  assert.equal(deliveryCheckout.pedido.entrega.estado, "PENDING_ASSIGNMENT");
  temporaryCourierUsername = `${marker}-courier`.toLowerCase();
  const courier = await admin.request("/api/admin/repartidores", { method: "POST", expected: 201, body: { sucursalId: adminBranch.id, nombre: "Repartidor Smoke", usuario: temporaryCourierUsername, telefono: "9991113333", contrasena: "SmokeCourier123", vehiculo: "Bicicleta" } });
  const assignedDelivery = await admin.request(`/api/admin/pedidos/${deliveryOrderId}/asignar-repartidor`, { method: "POST", body: { repartidorId: courier.id } });
  assert.equal(assignedDelivery.estado, "ASSIGNED");
  const courierSession = createSession();
  await courierSession.request("/api/admin/login", { method: "POST", body: { usuario: temporaryCourierUsername, contrasena: "SmokeCourier123" } });
  const courierDeliveries = await courierSession.request("/api/repartidor/entregas");
  const courierDelivery = courierDeliveries.find((entry) => entry.id === assignedDelivery.id);
  assert.equal(courierDelivery.destinatario.recipientName, "Smoke Test");
  assert.equal(JSON.stringify(courierDelivery.destinatario).includes("email"), false);
  let preparedDeliveryOrder = await admin.request(`/api/admin/pedidos/${deliveryOrderId}/aceptar`, { method: "POST", body: { versionEsperada: deliveryCheckout.pedido.version } });
  for (const initialTask of preparedDeliveryOrder.produccion.tareas) {
    let task = preparedDeliveryOrder.produccion.tareas.find((entry) => entry.id === initialTask.id);
    preparedDeliveryOrder = await admin.request(`/api/admin/produccion/tareas/${task.id}`, { method: "PUT", body: { estado: "IN_PROGRESS", versionEsperada: task.version } });
    task = preparedDeliveryOrder.produccion.tareas.find((entry) => entry.id === initialTask.id);
    preparedDeliveryOrder = await admin.request(`/api/admin/produccion/tareas/${task.id}`, { method: "PUT", body: { estado: "COMPLETED", versionEsperada: task.version } });
  }
  const readyDeliveryOrders = await admin.request(`/api/admin/pedidos/${deliveryOrderId}/estado`, { method: "PUT", body: { estado: "READY", versionEsperada: preparedDeliveryOrder.version } });
  assert.equal(readyDeliveryOrders.find((entry) => entry.id === deliveryOrderId).estado, "Listo para entregar");
  const pickedUpDelivery = await courierSession.request(`/api/admin/entregas/${assignedDelivery.id}/estado`, { method: "PUT", body: { estado: "PICKED_UP", versionEsperada: assignedDelivery.version } });
  const inTransitDelivery = await courierSession.request(`/api/admin/entregas/${assignedDelivery.id}/estado`, { method: "PUT", body: { estado: "IN_TRANSIT", versionEsperada: pickedUpDelivery.version } });
  const completedDelivery = await courierSession.request(`/api/admin/entregas/${assignedDelivery.id}/estado`, { method: "PUT", body: { estado: "DELIVERED", versionEsperada: inTransitDelivery.version } });
  assert.equal(completedDelivery.estado, "DELIVERED");
  assert.equal(completedDelivery.destinatario, null);
  const deliveryOperationsAfterCompletion = await admin.request(`/api/admin/entregas?sucursalId=${adminBranch.id}`);
  assert.equal(deliveryOperationsAfterCompletion.entregas.find((entry) => entry.id === assignedDelivery.id).estado, "DELIVERED");
  assert.equal(deliveryOperationsAfterCompletion.repartidores.find((entry) => entry.id === courier.id).disponibilidad, "AVAILABLE");

  await relogin.request("/api/carrito/contexto", {
    method: "PUT",
    body: { sucursal: branch.codigo, canal: "WEB", modalidad: "DINE_IN" },
  });

  await relogin.request("/api/carrito/agregar-pedido", {
    method: "POST",
    body: { productoPrincipalId: available.id, productosAdicionalesIds: [], extrasIds: [] },
  });
  const cashCheckout = await relogin.request("/api/carrito/checkout", {
    method: "POST",
    body: { metodoPago: "Efectivo", referenciaMesa: "Mesa de prueba" },
  });
  cashOrderId = cashCheckout.pedido.id;
  assert.equal(cashCheckout.pedido.estadoPago, "Pendiente");
  assert.equal(cashCheckout.pedido.contextoEntrega.tableReference, "Mesa de prueba");
  const reservationKardex = await admin.request(`/api/admin/inventario/kardex?sucursalId=${adminBranch.id}&limite=500`);
  assert.ok(reservationKardex.some((movement) => movement.tipo === "RESERVATION" && movement.referencia === `ORDER:${cashOrderId}`), "El checkout debe reservar ingredientes de la receta.");
  let productionOrder = await admin.request(`/api/admin/pedidos/${cashOrderId}/aceptar`, { method: "POST", body: { versionEsperada: cashCheckout.pedido.version } });
  assert.equal(productionOrder.produccion.decision, "ACCEPTED");
  assert.ok(productionOrder.produccion.tareas.length > 0);
  for (const [index, initialTask] of productionOrder.produccion.tareas.entries()) {
    let task = productionOrder.produccion.tareas.find((entry) => entry.id === initialTask.id);
    productionOrder = await admin.request(`/api/admin/produccion/tareas/${task.id}`, { method: "PUT", body: { estado: "IN_PROGRESS", versionEsperada: task.version } });
    assert.equal(productionOrder.estado, "En preparación");
    task = productionOrder.produccion.tareas.find((entry) => entry.id === task.id);
    if (index === 0) {
      const issue = await admin.request(`/api/admin/produccion/tareas/${task.id}/incidencias`, {
        method: "POST", expected: 201,
        body: { tipo: "SUBSTITUTION", descripcion: "Insumo temporalmente no disponible", sustitucion: "Alternativa autorizada", ajustePrecio: 0 },
      });
      let refreshed = (await admin.request("/api/admin/pedidos")).find((order) => order.id === cashOrderId);
      assert.equal(refreshed.produccion.tareas.find((entry) => entry.id === task.id).estadoCodigo, "BLOCKED");
      await admin.request(`/api/admin/produccion/incidencias/${issue.id}/resolver`, { method: "POST" });
      productionOrder = (await admin.request("/api/admin/pedidos")).find((order) => order.id === cashOrderId);
      task = productionOrder.produccion.tareas.find((entry) => entry.id === task.id);
      assert.equal(task.estadoCodigo, "QUEUED");
      productionOrder = await admin.request(`/api/admin/produccion/tareas/${task.id}`, { method: "PUT", body: { estado: "IN_PROGRESS", versionEsperada: task.version } });
      task = productionOrder.produccion.tareas.find((entry) => entry.id === task.id);
    }
    productionOrder = await admin.request(`/api/admin/produccion/tareas/${task.id}`, { method: "PUT", body: { estado: "COMPLETED", versionEsperada: task.version } });
  }
  assert.ok(productionOrder.produccion.tareas.every((task) => task.estadoCodigo === "COMPLETED"));
  await admin.request(`/api/admin/pedidos/${cashOrderId}/estado`, { method: "PUT", expected: 409, body: { estado: "READY", versionEsperada: cashCheckout.pedido.version } });
  const readyOrders = await admin.request(`/api/admin/pedidos/${cashOrderId}/estado`, { method: "PUT", body: { estado: "READY", versionEsperada: productionOrder.version } });
  const ready = readyOrders.find((order) => order.id === cashOrderId);
  await admin.request(`/api/admin/pedidos/${cashOrderId}/estado`, {
    method: "PUT",
    body: { estado: "DELIVERED" },
    expected: 409,
  });
  await admin.request(`/api/admin/pedidos/${cashOrderId}/pago`, { method: "PUT", expected: 409, body: { versionEsperada: cashCheckout.pedido.pago.version } });
  const openedShift = await admin.request("/api/admin/caja/abrir", {
    method: "POST", expected: 201,
    body: { sucursalId: adminBranch.id, codigoCaja: "SMOKE", fondoInicial: 200, notas: "Apertura automatizada de prueba" },
  });
  cashShiftId = openedShift.id;
  assert.equal(openedShift.efectivoEsperado, 200);
  const cashInKey = `${marker}-cash-in`;
  const shiftWithIncome = await admin.request(`/api/admin/caja/${cashShiftId}/movimientos`, {
    method: "POST", headers: { "Idempotency-Key": cashInKey },
    body: { tipo: "CASH_IN", monto: 50, motivo: "Cambio adicional de prueba", claveIdempotencia: cashInKey },
  });
  assert.equal(shiftWithIncome.efectivoEsperado, 250);
  const posCatalog = await admin.request(`/api/admin/pos/catalogo?sucursalId=${adminBranch.id}&modalidad=PICKUP`);
  const posProduct = posCatalog.find((product) => product.id === available.id) || posCatalog.find((product) => product.disponible && product.categoria !== "Extras");
  assert.ok(posProduct, "El POS requiere un producto disponible.");
  const posKey = `${marker}-pos-sale`;
  const posSaleBody = { sucursalId: adminBranch.id, modalidad: "PICKUP", metodoPago: "Efectivo", clienteId: customerId, claveIdempotencia: posKey, productos: [{ productoId: posProduct.id, cantidad: 1, varianteId: posProduct.variantes?.find((variant) => variant.predeterminada)?.id || posProduct.variantes?.[0]?.id, modificadoresIds: [] }] };
  const posSale = await admin.request("/api/admin/pos/ventas", { method: "POST", expected: 201, headers: { "Idempotency-Key": posKey }, body: posSaleBody });
  posOrderId = posSale.pedido.id;
  assert.equal(posSale.pedido.canal, "COUNTER");
  assert.equal(posSale.pedido.usuarioId, customerId);
  assert.equal(posSale.pedido.estadoPago, "Pagado");
  const posReplay = await admin.request("/api/admin/pos/ventas", { method: "POST", headers: { "Idempotency-Key": posKey }, body: posSaleBody });
  assert.equal(posReplay.pedido.id, posOrderId);
  const acceptedPos = await admin.request(`/api/admin/pedidos/${posOrderId}/aceptar`, { method: "POST", body: { versionEsperada: posSale.pedido.version } });
  const pausedTask = acceptedPos.produccion.tareas[0];
  const stationPause = await admin.request("/api/admin/operacion/pausas", { method: "POST", expected: 201, body: { sucursalId: adminBranch.id, alcance: "STATION", estacionId: pausedTask.estacionId, motivo: "Limpieza urgente automatizada", terminaEn: new Date(Date.now() + 30 * 60_000).toISOString() } });
  operationalPauseIds.push(stationPause.id);
  await admin.request(`/api/admin/produccion/tareas/${pausedTask.id}`, { method: "PUT", expected: 409, body: { estado: "IN_PROGRESS", versionEsperada: pausedTask.version } });
  await admin.request(`/api/admin/operacion/pausas/${stationPause.id}/reanudar`, { method: "POST" });
  const startedPos = await admin.request(`/api/admin/produccion/tareas/${pausedTask.id}`, { method: "PUT", body: { estado: "IN_PROGRESS", versionEsperada: pausedTask.version } });
  assert.equal(startedPos.produccion.tareas.find((task) => task.id === pausedTask.id).estadoCodigo, "IN_PROGRESS");
  const paidOrders = await admin.request(`/api/admin/pedidos/${cashOrderId}/pago`, { method: "PUT", body: { versionEsperada: cashCheckout.pedido.pago.version } });
  assert.equal(paidOrders.find((order) => order.id === cashOrderId).estadoPago, "Pagado");
  const deliveredOrders = await admin.request(`/api/admin/pedidos/${cashOrderId}/estado`, {
    method: "PUT",
    body: { estado: "DELIVERED", versionEsperada: ready.version },
  });
  assert.equal(deliveredOrders.find((order) => order.id === cashOrderId).estado, "Entregado");
  const reviewed = await relogin.request(`/api/productos/${available.id}/resenas`, { method: "POST", body: { estrellas: 5, comentario: reviewComment } });
  const verifiedReview = reviewed.resenas.find((review) => review.comentario === reviewComment);
  assert.equal(verifiedReview.compraVerificada, true);
  let moderatedReviews = await admin.request(`/api/admin/productos/${available.id}/resenas`);
  const reviewToModerate = moderatedReviews.find((review) => review.comentario === reviewComment);
  moderatedReviews = await admin.request(`/api/admin/productos/${available.id}/resenas/${reviewToModerate.id}/moderar`, { method: "PUT", body: { estado: "HIDDEN", motivo: "Moderación automatizada" } });
  assert.equal(moderatedReviews.find((review) => review.id === reviewToModerate.id).estado, "HIDDEN");
  const productWithHiddenReview = await admin.request(`/api/productos/${available.id}`);
  assert.equal(productWithHiddenReview.resenas.some((review) => review.comentario === reviewComment), false);
  await admin.request(`/api/admin/productos/${available.id}/resenas/${reviewToModerate.id}/moderar`, { method: "PUT", body: { estado: "PUBLISHED" } });
  const loyaltyAfterDelivery = await relogin.request("/api/usuarios/fidelidad");
  assert.ok(loyaltyAfterDelivery.puntosDisponibles > 100);
  assert.ok(loyaltyAfterDelivery.movimientos.some((movement) => movement.tipo === "EARN" && movement.pedidoId === cashOrderId));
  const consumptionKardex = await admin.request(`/api/admin/inventario/kardex?sucursalId=${adminBranch.id}&limite=500`);
  assert.ok(consumptionKardex.some((movement) => movement.tipo === "CONSUMPTION" && movement.referencia === `ORDER:${cashOrderId}`), "La entrega debe consumir la reserva de ingredientes.");
  const partialRefund = await admin.request(`/api/admin/pedidos/${cashOrderId}/reembolsos`, {
    method: "POST",
    headers: { "Idempotency-Key": `${marker}-partial-refund` },
    body: { monto: 10, motivo: "Ajuste parcial de prueba", claveIdempotencia: `${marker}-partial-refund` },
  });
  assert.equal(partialRefund.estadoPago, "Reembolso parcial");
  assert.equal(partialRefund.pago.reembolsado, 10);
  const replayRefund = await admin.request(`/api/admin/pedidos/${cashOrderId}/reembolsos`, {
    method: "POST",
    headers: { "Idempotency-Key": `${marker}-partial-refund` },
    body: { monto: 10, motivo: "Ajuste parcial de prueba", claveIdempotencia: `${marker}-partial-refund` },
  });
  assert.equal(replayRefund.pago.reembolsos.length, 1);
  const cashState = await admin.request(`/api/admin/caja?sucursalId=${adminBranch.id}&caja=SMOKE`);
  assert.equal(cashState.turnoAbierto.ventasEfectivo, Number((cashCheckout.pedido.total + posSale.pedido.total).toFixed(2)));
  assert.equal(cashState.turnoAbierto.reembolsosEfectivo, 10);
  assert.equal(cashState.turnoAbierto.efectivoEsperado, Number((240 + cashCheckout.pedido.total + posSale.pedido.total).toFixed(2)));
  const closedShift = await admin.request(`/api/admin/caja/${cashShiftId}/cerrar`, {
    method: "POST",
    body: { efectivoContado: cashState.turnoAbierto.efectivoEsperado, versionEsperada: cashState.turnoAbierto.version, notas: "Arqueo exacto de prueba" },
  });
  assert.equal(closedShift.estado, "CLOSED");
  assert.equal(closedShift.diferencia, 0);
  const analytics = await admin.request(`/api/admin/reportes/resumen?sucursalId=${adminBranch.id}&desde=${new Date(Date.now()-86_400_000).toISOString().slice(0,10)}&hasta=${new Date().toISOString().slice(0,10)}`);
  assert.ok(analytics.ventas.netRevenue > 0);
  assert.equal(analytics.conciliacionCaja.reconciled, true);
  const csvResponse = await fetch(`${baseUrl}/api/admin/reportes/exportar.csv?sucursalId=${adminBranch.id}`, { headers: { Cookie: admin.cookie } });
  assert.equal(csvResponse.status, 200);
  assert.match(await csvResponse.text(), /conciliacion_caja/);
  const csvCorrelationId = csvResponse.headers.get("x-correlation-id"); if (csvCorrelationId) auditCorrelationIds.add(csvCorrelationId);
  const operationalHealth = await admin.request("/api/admin/operacion/salud");
  assert.equal(operationalHealth.baseDeDatos.motor, "postgresql");
  // PostgreSQL/Supabase inicia con una línea base equivalente al historial
  // MySQL archivado; el número de archivos ya no representa cobertura.
  assert.ok(operationalHealth.baseDeDatos.migracionesAplicadas >= 1);
  assert.ok(operationalHealth.aplicacion.solicitudes > 0);
  const audit = await admin.request(`/api/admin/auditoria?entidad=Order&entidadId=${cashOrderId}`);
  assert.ok(audit.eventos.some((event) => event.action === "ORDER_STATUS_CHANGED"));

console.log("Smoke test PostgreSQL/API completado correctamente.");
} catch (error) {
  console.error("SMOKE_TEST_ERROR:", error);
  throw error;
} finally {
  if (auditCorrelationIds.size) {
    await prisma.auditEvent.deleteMany({ where: { correlationId: { in: [...auditCorrelationIds] } } });
  }
  const cleanupOrderIds = [orderId, customerCancelledOrderId, deliveryOrderId, cashOrderId, rejectedOrderId, posOrderId].filter(Boolean);
  const orderInventoryMovements = cleanupOrderIds.length
    ? await prisma.inventoryMovement.findMany({ where: { referenceType: "ORDER", referenceId: { in: cleanupOrderIds.map(String) } } })
    : [];
  const lotReversals = new Map();
  for (const movement of orderInventoryMovements) {
    if (!movement.lotId) continue;
    const totals = lotReversals.get(movement.lotId) || { quantity: 0, reserved: 0 };
    totals.quantity += Number(movement.quantityDelta);
    totals.reserved += Number(movement.reservedDelta);
    lotReversals.set(movement.lotId, totals);
  }
  for (const [lotId, totals] of lotReversals) {
    await prisma.inventoryLot.update({ where: { id: lotId }, data: { quantityOnHand: { increment: -totals.quantity }, reservedQuantity: { increment: -totals.reserved }, status: "ACTIVE" } });
  }
  if (orderInventoryMovements.length) await prisma.inventoryMovement.deleteMany({ where: { id: { in: orderInventoryMovements.map((movement) => movement.id) } } });
  for (const cleanupOrderId of cleanupOrderIds) {
    const order = await prisma.order.findUnique({ where: { id: cleanupOrderId }, include: { items: { include: { extras: true } } } });
    if (order && order.status !== "CANCELLED") {
      const restorations = [];
      const restoredProductIds = [];
      for (const item of order.items) {
        if (item.productId) {
          if (order.branchId) {
            restorations.push(prisma.branchProductOffer.updateMany({ where: { branchId: order.branchId, productId: item.productId, channel: order.channel }, data: { stock: { increment: item.quantity } } }));
            restoredProductIds.push(item.productId);
          } else restorations.push(prisma.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } }));
        }
        for (const extra of item.extras) {
          if (extra.productId) {
            if (order.branchId) {
              restorations.push(prisma.branchProductOffer.updateMany({ where: { branchId: order.branchId, productId: extra.productId, channel: order.channel }, data: { stock: { increment: item.quantity } } }));
              restoredProductIds.push(extra.productId);
            } else restorations.push(prisma.product.update({ where: { id: extra.productId }, data: { stock: { increment: item.quantity } } }));
          }
        }
      }
      if (restorations.length) await prisma.$transaction(restorations);
      await syncLegacyProductStockProjection(prisma, restoredProductIds);
    }
    await prisma.order.deleteMany({ where: { id: cleanupOrderId } });
  }
  await prisma.productReview.deleteMany({ where: { comment: reviewComment } });
  if (temporaryRecallId) await prisma.productRecall.deleteMany({ where: { id: temporaryRecallId } });
  if (temporarySafetyLogIds.length) {
    await prisma.complianceControl.deleteMany({ where: { code: { in: temporarySafetyLogIds.map(id => `FS-INC-${id}`) } } });
    await prisma.foodSafetyLog.deleteMany({ where: { id: { in: temporarySafetyLogIds } } });
  }
  if (temporaryComplianceControlId) await prisma.complianceControl.deleteMany({ where: { id: temporaryComplianceControlId } });
  await prisma.customerSuggestion.deleteMany({ where: { comment: suggestionComment } });
  if (temporaryGroupId) {
    await prisma.productModifierGroup.deleteMany({ where: { groupId: temporaryGroupId } });
    await prisma.modifierOption.deleteMany({ where: { groupId: temporaryGroupId } });
    await prisma.modifierGroup.deleteMany({ where: { id: temporaryGroupId } });
  }
  if (temporaryCategoryId) {
    if (temporaryCategoryProductId) await prisma.product.deleteMany({ where: { id: temporaryCategoryProductId } });
    await prisma.categoryBranchRule.deleteMany({ where: { categoryId: temporaryCategoryId } });
    await prisma.category.deleteMany({ where: { id: temporaryCategoryId } });
  }
  if (temporaryRecipeVersionId) await prisma.recipeVersion.deleteMany({ where: { id: temporaryRecipeVersionId } });
  if (temporaryPurchaseOrderId) {
    await prisma.purchaseReceipt.deleteMany({ where: { purchaseOrderId: temporaryPurchaseOrderId } });
    await prisma.purchaseOrder.deleteMany({ where: { id: temporaryPurchaseOrderId } });
  }
  if (temporarySupplierId) await prisma.supplier.deleteMany({ where: { id: temporarySupplierId } });
  if (temporaryPromotionId) await prisma.promotion.deleteMany({ where: { id: temporaryPromotionId } });
  if (temporaryIngredientId) {
    if (temporaryInventoryTransferId) {
      await prisma.inventoryTransferLine.deleteMany({ where: { inventoryTransferId: temporaryInventoryTransferId } });
      await prisma.inventoryTransfer.deleteMany({ where: { id: temporaryInventoryTransferId } });
    }
    await prisma.inventoryMovement.deleteMany({ where: { ingredientId: temporaryIngredientId } });
    await prisma.inventoryLot.deleteMany({ where: { ingredientId: temporaryIngredientId } });
    await prisma.ingredient.deleteMany({ where: { id: temporaryIngredientId } });
  }
  if (temporaryTransferBranchId) await prisma.branch.deleteMany({ where: { id: temporaryTransferBranchId } });
  if (cashShiftId) {
    await prisma.cashMovement.deleteMany({ where: { cashShiftId } });
    await prisma.cashShift.deleteMany({ where: { id: cashShiftId } });
  }
  if (operationalPauseIds.length) await prisma.operationalPause.deleteMany({ where: { id: { in: operationalPauseIds } } });
  await prisma.user.deleteMany({ where: { email } });
  if (temporaryPrivacyUserId) await prisma.user.deleteMany({ where: { id: temporaryPrivacyUserId } });
  if (temporaryMfaUserId) await prisma.user.deleteMany({ where: { id: temporaryMfaUserId } });
  if (temporaryStaffUserId) await prisma.user.deleteMany({ where: { id: temporaryStaffUserId } });
  if (temporaryCourierUsername) await prisma.user.deleteMany({ where: { username: temporaryCourierUsername } });
  if (guestId) await prisma.user.deleteMany({ where: { id: guestId, provider: "GUEST" } });
  if (authoritativeStockProductId) await syncLegacyProductStockProjection(prisma, [authoritativeStockProductId]);
  if (server) await stopServer();
}
