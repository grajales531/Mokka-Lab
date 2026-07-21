import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import multer from "multer";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { extensionForImageMime, verifyImageUpload } from "./image-upload.js";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function booleanSetting(value) {
  return String(value || "").toLowerCase() === "true";
}

export function productImageStorageConfiguration(env = process.env, rootDir = process.cwd()) {
  const mode = String(env.PRODUCT_IMAGE_STORAGE || "local").trim().toLowerCase();
  if (!new Set(["local", "s3"]).has(mode)) throw new Error("PRODUCT_IMAGE_STORAGE debe ser local o s3.");
  const localDir = path.resolve(rootDir, "public", "img", "productos");
  if (mode === "local") return Object.freeze({ mode, localDir });

  const bucket = String(env.PRODUCT_IMAGE_S3_BUCKET || "").trim();
  const region = String(env.PRODUCT_IMAGE_S3_REGION || "").trim();
  const publicBaseUrl = String(env.PRODUCT_IMAGE_PUBLIC_BASE_URL || "").trim().replace(/\/$/, "");
  if (!bucket || !region || !publicBaseUrl) throw new Error("El almacenamiento S3 requiere PRODUCT_IMAGE_S3_BUCKET, PRODUCT_IMAGE_S3_REGION y PRODUCT_IMAGE_PUBLIC_BASE_URL.");
  let publicUrl;
  try { publicUrl = new URL(publicBaseUrl); }
  catch { throw new Error("PRODUCT_IMAGE_PUBLIC_BASE_URL debe ser una URL HTTPS válida."); }
  if (publicUrl.protocol !== "https:") throw new Error("PRODUCT_IMAGE_PUBLIC_BASE_URL debe usar HTTPS.");

  const endpoint = String(env.PRODUCT_IMAGE_S3_ENDPOINT || "").trim() || undefined;
  if (endpoint) {
    let endpointUrl;
    try { endpointUrl = new URL(endpoint); }
    catch { throw new Error("PRODUCT_IMAGE_S3_ENDPOINT debe ser una URL válida."); }
    if (String(env.NODE_ENV).toLowerCase() === "production" && endpointUrl.protocol !== "https:") throw new Error("PRODUCT_IMAGE_S3_ENDPOINT debe usar HTTPS en producción.");
  }
  const accessKeyId = String(env.PRODUCT_IMAGE_S3_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(env.PRODUCT_IMAGE_S3_SECRET_ACCESS_KEY || "");
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) throw new Error("Las credenciales S3 deben configurarse juntas.");

  return Object.freeze({
    mode,
    localDir,
    bucket,
    region,
    publicBaseUrl,
    endpoint,
    forcePathStyle: booleanSetting(env.PRODUCT_IMAGE_S3_FORCE_PATH_STYLE),
    credentials: accessKeyId ? { accessKeyId, secretAccessKey } : undefined,
  });
}

export function createProductImageUpload(rootDir, { env = process.env, client } = {}) {
  const configuration = productImageStorageConfiguration(env, rootDir);
  const s3 = configuration.mode === "s3" ? (client || new S3Client({
    region: configuration.region,
    endpoint: configuration.endpoint,
    forcePathStyle: configuration.forcePathStyle,
    credentials: configuration.credentials,
  })) : null;
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
      const allowed = ALLOWED_MIME_TYPES.has(file.mimetype);
      callback(allowed ? null : new Error("Formato de imagen no permitido."), allowed);
    },
  });

  async function removeStored(storageKey) {
    if (!storageKey) return;
    if (configuration.mode === "s3") {
      await s3.send(new DeleteObjectCommand({ Bucket: configuration.bucket, Key: storageKey }));
      return;
    }
    const target = path.resolve(configuration.localDir, storageKey);
    if (!target.startsWith(`${configuration.localDir}${path.sep}`)) return;
    await fs.promises.rm(target, { force: true });
  }

  function middleware(req, res, next) {
    upload.single("imagen")(req, res, (error) => {
      if (error) return next(error);
      if (!req.file) return next();
      Promise.resolve().then(async () => {
        if (!verifyImageUpload(req.file.buffer.subarray(0, 64), req.file.mimetype).valid) {
          throw Object.assign(new Error("El contenido del archivo no coincide con una imagen permitida."), { status: 400 });
        }
        const filename = `producto-${randomUUID()}${extensionForImageMime(req.file.mimetype)}`;
        const storageKey = configuration.mode === "s3" ? `products/${filename}` : filename;
        if (configuration.mode === "s3") {
          await s3.send(new PutObjectCommand({
            Bucket: configuration.bucket,
            Key: storageKey,
            Body: req.file.buffer,
            ContentType: req.file.mimetype,
            CacheControl: "public, max-age=31536000, immutable",
          }));
        } else {
          await fs.promises.mkdir(configuration.localDir, { recursive: true });
          await fs.promises.writeFile(path.join(configuration.localDir, storageKey), req.file.buffer, { flag: "wx" });
        }
        let committed = false;
        req.file.publicPath = configuration.mode === "s3"
          ? `${configuration.publicBaseUrl}/${storageKey}`
          : `img/productos/${storageKey}`;
        req.file.storageKey = storageKey;
        req.file.commit = () => { committed = true; };
        res.once("finish", () => {
          if (!committed && res.statusCode >= 400) removeStored(storageKey).catch(() => undefined);
        });
        next();
      }).catch((uploadError) => {
        req.file = undefined;
        next(uploadError.status ? uploadError : Object.assign(new Error("No fue posible almacenar la imagen cargada."), { status: 503, cause: uploadError }));
      });
    });
  }

  async function deleteImage(publicPath) {
    const value = String(publicPath || "");
    if (configuration.mode === "s3") {
      const prefix = `${configuration.publicBaseUrl}/`;
      if (value.startsWith(prefix)) await removeStored(value.slice(prefix.length));
      return;
    }
    const prefix = "img/productos/";
    if (value.startsWith(prefix)) await removeStored(value.slice(prefix.length));
  }

  return { configuration, localDir: configuration.localDir, middleware, deleteImage };
}
