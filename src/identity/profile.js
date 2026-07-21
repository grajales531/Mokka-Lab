const SUPPORTED_LOCALES = new Set(["es-MX", "en-US"]);

function text(value, maxLength) {
  const normalized = String(value ?? "").trim();
  return normalized.slice(0, maxLength);
}

export function profileDto(user) {
  return {
    id: user.id,
    nombre: user.name,
    email: user.email,
    telefono: user.phone || "",
    idioma: user.locale,
    marketing: Boolean(user.marketingOptIn),
    correoVerificado: Boolean(user.emailVerifiedAt),
    proveedor: user.provider,
  };
}

export function profileUpdateInput(body, current) {
  const name = body.nombre === undefined ? current.name : text(body.nombre, 150);
  if (name.length < 2) throw validationError("El nombre debe tener entre 2 y 150 caracteres.");
  const phone = body.telefono === undefined ? current.phone : text(body.telefono, 30) || null;
  if (phone && !/^[+\d][\d\s().-]{6,29}$/.test(phone)) throw validationError("El teléfono no es válido.");
  const locale = body.idioma === undefined ? current.locale : text(body.idioma, 10);
  if (!SUPPORTED_LOCALES.has(locale)) throw validationError("El idioma no es compatible.");
  const marketingOptIn = body.marketing === undefined ? current.marketingOptIn : Boolean(body.marketing);
  return { name, phone, locale, marketingOptIn };
}

export function addressDto(address) {
  return {
    id: address.id,
    etiqueta: address.label,
    destinatario: address.recipientName,
    telefono: address.phone,
    linea1: address.line1,
    linea2: address.line2 || "",
    ciudad: address.city,
    estado: address.state,
    codigoPostal: address.postalCode,
    pais: address.countryCode,
    latitud: address.latitude === null ? null : Number(address.latitude),
    longitud: address.longitude === null ? null : Number(address.longitude),
    instrucciones: address.instructions || "",
    predeterminada: address.isDefault,
    validada: Boolean(address.validatedAt),
  };
}

export function addressInput(body) {
  const data = {
    label: text(body.etiqueta, 50),
    recipientName: text(body.destinatario, 150),
    phone: text(body.telefono, 30),
    line1: text(body.linea1, 191),
    line2: text(body.linea2, 191) || null,
    city: text(body.ciudad, 100),
    state: text(body.estado, 100),
    postalCode: text(body.codigoPostal, 20),
    countryCode: text(body.pais || "MX", 2).toUpperCase(),
    instructions: text(body.instrucciones, 500) || null,
    isDefault: Boolean(body.predeterminada),
  };
  for (const [field, value] of Object.entries({
    etiqueta: data.label,
    destinatario: data.recipientName,
    telefono: data.phone,
    dirección: data.line1,
    ciudad: data.city,
    estado: data.state,
    "código postal": data.postalCode,
  })) {
    if (!value) throw validationError(`El campo ${field} es obligatorio.`);
  }
  if (!/^[+\d][\d\s().-]{6,29}$/.test(data.phone)) throw validationError("El teléfono no es válido.");
  if (!/^[A-Z]{2}$/.test(data.countryCode)) throw validationError("El código de país no es válido.");
  data.latitude = coordinate(body.latitud, -90, 90, "latitud");
  data.longitude = coordinate(body.longitud, -180, 180, "longitud");
  return data;
}

function coordinate(value, minimum, maximum, field) {
  if (value === undefined || value === null || value === "") return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < minimum || numeric > maximum) {
    throw validationError(`La ${field} no es válida.`);
  }
  return numeric;
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}
