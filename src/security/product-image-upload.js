import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { extensionForImageMime, verifyImageUpload } from "./image-upload.js";

export function createProductImageUpload(rootDir) {
  const uploadDir = path.join(rootDir, "public", "img", "productos");
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  const storage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      callback(null, `producto-${uniqueSuffix}${extensionForImageMime(file.mimetype) || ".bin"}`);
    },
  });
  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
      const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
      callback(allowed.has(file.mimetype) ? null : new Error("Formato de imagen no permitido."), allowed.has(file.mimetype));
    },
  });

  function middleware(req, res, next) {
    upload.single("imagen")(req, res, (error) => {
      if (error) return next(error);
      if (!req.file) return next();
      try {
        const sample = fs.readFileSync(req.file.path).subarray(0, 64);
        if (!verifyImageUpload(sample, req.file.mimetype).valid) {
          fs.unlinkSync(req.file.path);
          req.file = undefined;
          return next(Object.assign(new Error("El contenido del archivo no coincide con una imagen permitida."), { status: 400 }));
        }
        return next();
      } catch (uploadError) {
        if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        req.file = undefined;
        return next(Object.assign(new Error("No fue posible validar la imagen cargada."), { status: 400, cause: uploadError }));
      }
    });
  }
  return { uploadDir, middleware };
}
