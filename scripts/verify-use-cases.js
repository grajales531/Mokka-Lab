import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const planPath = path.join(root, "docs", "PLAN_MAESTRO_CAFETERIA.md");
const closurePath = path.join(root, "docs", "AUDITORIA_CIERRE_45_CASOS.md");
const plan = fs.readFileSync(planPath, "utf8");
const closure = fs.readFileSync(closurePath, "utf8");
const rows = plan.split(/\r?\n/).filter((line) => /^\| CU-\d{2} \|/.test(line));
const parsed = rows.map((line) => {
  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
  return { id: cells[0], status: cells[2], phase: cells[5] };
});

const expectedIds = Array.from({ length: 45 }, (_, index) => `CU-${String(index + 1).padStart(2, "0")}`);
const actualIds = parsed.map(({ id }) => id);
const duplicateIds = actualIds.filter((id, index) => actualIds.indexOf(id) !== index);
const allowedStatuses = new Set(["Sí", "Parcial", "No"]);

if (JSON.stringify(actualIds) !== JSON.stringify(expectedIds)) {
  throw new Error(`La matriz debe contener CU-01 a CU-45 en orden. Encontrados: ${actualIds.join(", ")}`);
}
if (duplicateIds.length) throw new Error(`Casos de uso duplicados: ${[...new Set(duplicateIds)].join(", ")}`);
if (parsed.some(({ status }) => !allowedStatuses.has(status))) throw new Error("La matriz contiene un estado de cobertura no válido.");
if (parsed.some(({ phase }) => !/^F[0-8](?:\/F[0-8])?$/.test(phase))) throw new Error("La matriz contiene una fase no válida.");

const closureRows = closure.split(/\r?\n/).filter((line) => /^\| CU-\d{2} \|/.test(line)).map((line) => {
  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
  return { id: cells[0], coverage: cells[1] };
});
if (JSON.stringify(closureRows.map(({ id }) => id)) !== JSON.stringify(expectedIds)) throw new Error("La auditoría de cierre debe contener CU-01 a CU-45 en orden.");
if (closureRows.some(({ coverage }) => !new Set(["IMPLEMENTADO", "CONDICIONADO"]).has(coverage))) throw new Error("La auditoría de cierre contiene una cobertura no válida.");
const implemented = closureRows.filter(({ coverage }) => coverage === "IMPLEMENTADO").length;
const conditioned = closureRows.length - implemented;

console.log(`Trazabilidad verificada: 45 casos únicos; ${implemented} implementados y ${conditioned} condicionados.`);
