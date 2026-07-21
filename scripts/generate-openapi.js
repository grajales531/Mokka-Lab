import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = path.join(root, "docs", "openapi.json");

function javascriptFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return javascriptFiles(target);
    return entry.isFile() && entry.name.endsWith(".js") ? [target] : [];
  });
}

const routeSources = [path.join(root, "server.js"), ...javascriptFiles(path.join(root, "src"))];
const source = routeSources.map((file) => fs.readFileSync(file, "utf8")).join("\n");
const routePattern = /app\.(get|post|put|delete|patch)\(\s*["'`]([^"'`]+)["'`]/g;
const paths = {};
let match;

while ((match = routePattern.exec(source))) {
  const [, method, legacyPath] = match;
  if (!legacyPath.startsWith("/api") || legacyPath === "/api/openapi.json") continue;
  const versionedPath = (legacyPath === "/api" ? "/api/v1" : legacyPath.replace(/^\/api/, "/api/v1")).replace(/:([A-Za-z][A-Za-z0-9_]*)/g, "{$1}");
  const parameters = [...versionedPath.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((entry) => ({ name: entry[1], in: "path", required: true, schema: /id$/i.test(entry[1]) ? { type: "integer", minimum: 1 } : { type: "string", minLength: 1 } }));
  paths[versionedPath] ||= {};
  paths[versionedPath][method] = {
    operationId: `${method}_${versionedPath.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "")}`,
    summary: `${method.toUpperCase()} ${legacyPath}`,
    ...(parameters.length ? { parameters } : {}),
    responses: {
      "200": { description: "Operación completada." },
      "400": { description: "Solicitud inválida." },
      "401": { description: "Autenticación requerida." },
      "403": { description: "Permiso insuficiente." },
      "404": { description: "Recurso no encontrado." },
      "409": { description: "Conflicto de estado o idempotencia." },
      "500": { description: "Error interno." },
    },
    "x-legacy-path": legacyPath,
  };
}

const document = {
  openapi: "3.1.0",
  info: { title: "MokaLab API", version: "1.0.0", description: "Inventario versionado generado desde las rutas Express. Los contratos de negocio y autorización se documentan en el plan maestro y la auditoría de casos de uso." },
  servers: [{ url: "/" }],
  components: { securitySchemes: { sessionCookie: { type: "apiKey", in: "cookie", name: "mokka_lab_session" } } },
  paths: Object.fromEntries(Object.entries(paths).sort(([left], [right]) => left.localeCompare(right))),
};
const serialized = `${JSON.stringify(document, null, 2)}\n`;

if (process.argv.includes("--check")) {
  const current = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, "utf8") : "";
  if (current !== serialized) {
    console.error("docs/openapi.json no coincide con las rutas actuales. Ejecuta npm run api:docs.");
    process.exitCode = 1;
  } else {
    console.log(`OpenAPI verificado: ${Object.keys(document.paths).length} rutas versionadas.`);
  }
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, serialized);
  console.log(`OpenAPI generado: ${Object.keys(document.paths).length} rutas versionadas en docs/openapi.json.`);
}
