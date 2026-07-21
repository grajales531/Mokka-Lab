import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const contracts = [
  { script: "app.js", page: "index.html" },
  { script: "admin.js", page: "admin.html" },
  { script: "admin-login.js", page: "admin-login.html" },
  { script: "admin-mfa.js", page: "admin-mfa.html" },
  { script: "seguimiento.js", page: "seguimiento.html" },
  { script: "pago-mercado-pago.js", page: "pago-mercado-pago.html" },
];
const failures = [];

function idsFrom(html) {
  return new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]));
}

function literalDomReferences(source) {
  const references = new Set();
  for (const match of source.matchAll(/getElementById\(\s*(["'])([^"']+)\1\s*\)/g)) references.add(match[2]);
  for (const match of source.matchAll(/querySelector\(\s*(["'])#([a-zA-Z][\w:-]*)\1\s*\)/g)) references.add(match[2]);
  return references;
}

for (const contract of contracts) {
  const source = fs.readFileSync(path.join(root, contract.script), "utf8");
  const html = fs.readFileSync(path.join(root, contract.page), "utf8");
  const ids = idsFrom(html);
  const dynamicIds = idsFrom(source);
  const missing = [...literalDomReferences(source)].filter((id) => !ids.has(id) && !dynamicIds.has(id));
  if (missing.length) failures.push(`${contract.script} referencia IDs ausentes en ${contract.page}: ${missing.join(", ")}`);
  if (/\bon(?:click|error|load|submit|change|input)\s*=/i.test(html)) failures.push(`${contract.page} contiene eventos inline bloqueados por CSP.`);
  if (/[ÃÂ]|â(?:€¦|€“|€”|€œ|€|€™)|ðŸ/.test(source) || /[ÃÂ]|â(?:€¦|€“|€”|€œ|€|€™)|ðŸ/.test(html)) {
    failures.push(`${contract.script}/${contract.page} contiene texto con codificación dañada.`);
  }
}

const adminHtml = fs.readFileSync(path.join(root, "admin.html"), "utf8");
const adminIds = idsFrom(adminHtml);
const adminTabs = [...adminHtml.matchAll(/\bdata-tab=["']([^"']+)["']/gi)].map((match) => match[1]);
const missingTabs = [...new Set(adminTabs)].filter((tab) => !adminIds.has(tab));
if (missingTabs.length) failures.push(`Pestañas administrativas sin panel: ${missingTabs.join(", ")}`);

const css = `${fs.readFileSync(path.join(root, "styles.css"), "utf8")}\n${fs.readFileSync(path.join(root, "admin.css"), "utf8")}`;
for (const token of ["--primary", "--bg-system", "--text-primary", "--text-secondary", "backdrop-filter"]) {
  if (!css.includes(token)) failures.push(`CSS no conserva el token Apple Glass ${token}.`);
}
if (!/@media\s*\([^)]*max-width/i.test(css)) failures.push("CSS no contiene reglas responsivas.");

assert.deepEqual(failures, [], `Contratos de interfaz inválidos:\n${failures.join("\n")}`);
console.log(`Contratos UI aprobados: ${contracts.length} superficies, ${adminTabs.length} accesos administrativos y tokens Apple Glass.`);
