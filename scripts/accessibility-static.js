import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const pages = ["index.html", "admin.html", "admin-login.html", "admin-mfa.html", "seguimiento.html", "pago-mercado-pago.html"];
const failures = [];

for (const file of pages) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const check = (condition, message) => { if (!condition) failures.push(`${file}: ${message}`); };
  check(/<html[^>]+lang=["'][a-z]{2}/i.test(html), "falta idioma del documento");
  check(/<meta[^>]+name=["']viewport["']/i.test(html), "falta viewport responsivo");
  check(/<title>[^<]+<\/title>/i.test(html), "falta título descriptivo");
  check((html.match(/<main\b/gi) || []).length === 1, "debe existir exactamente un landmark main");
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  check(new Set(ids).size === ids.length, "hay IDs duplicados");
  for (const image of html.match(/<img\b[^>]*>/gi) || []) check(/\balt=["'][^"']*["']/i.test(image), `imagen sin alt: ${image.slice(0, 80)}`);
  for (const button of html.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi) || []) {
    const opening = button.match(/^<button\b[^>]*>/i)?.[0] || "";
    const text = button.replace(/<[^>]+>/g, "").replace(/&\w+;/g, "").trim();
    check(Boolean(text) || /\b(aria-label|title)=["'][^"']+["']/i.test(opening), `botón sin nombre accesible: ${opening.slice(0, 100)}`);
  }
  for (const match of html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const control = match[0];
    if (/type=["']hidden["']/i.test(control)) continue;
    const id = control.match(/\bid=["']([^"']+)["']/i)?.[1];
    const directName = /\b(aria-label|title)=["'][^"']+["']/i.test(control)
      || (/type=["'](?:submit|button)["']/i.test(control) && /\bvalue=["'][^"']+["']/i.test(control));
    const explicitLabel = id ? new RegExp(`<label[^>]+for=["']${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`, "i").test(html) : false;
    const before = html.slice(0, match.index);
    const lastLabelOpen = before.toLowerCase().lastIndexOf("<label");
    const lastLabelClose = before.toLowerCase().lastIndexOf("</label>");
    const wrappedLabel = lastLabelOpen > lastLabelClose && html.toLowerCase().indexOf("</label>", match.index) >= 0;
    check(directName || explicitLabel || wrappedLabel, `control sin nombre accesible: ${control.slice(0, 100)}`);
  }
}

for (const file of ["app.js", "admin.js"]) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  for (const image of source.match(/<img\b[^>]*>/gi) || []) {
    if (!/\balt=["'][^"']*["']/i.test(image)) failures.push(`${file}: imagen dinámica sin alt: ${image.slice(0, 100)}`);
    if (/secure-(fallback|avatar)-image/i.test(image) && !/\breferrerpolicy=["']no-referrer["']/i.test(image)) {
      failures.push(`${file}: imagen remota sin referrerpolicy=no-referrer: ${image.slice(0, 100)}`);
    }
  }
}

const avatarPath = path.join(root, "img", "user-avatar.svg");
if (!fs.existsSync(avatarPath)) failures.push("img/user-avatar.svg: falta el avatar local de respaldo");

for (const file of ["admin-login.html", "admin-mfa.html"]) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  for (const control of html.match(/<(input|select|textarea)\b[^>]*>/gi) || []) {
    if (/type=["']hidden["']/i.test(control)) continue;
    const id = control.match(/\bid=["']([^"']+)["']/i)?.[1];
    assert.ok(id, `${file}: control crítico sin ID`);
    if (!new RegExp(`<label[^>]+for=["']${id}["']`, "i").test(html) && !/aria-label=["'][^"']+["']/i.test(control)) failures.push(`${file}: ${id} no tiene label asociado`);
  }
  if (!/aria-live=["']polite["']/i.test(html)) failures.push(`${file}: falta región aria-live para errores`);
}

const css = `${fs.readFileSync(path.join(root,"styles.css"),"utf8")}\n${fs.readFileSync(path.join(root,"admin.css"),"utf8")}`;
if (!/:focus-visible/.test(css)) failures.push("CSS: falta indicador global de foco visible");

assert.deepEqual(failures, [], `Auditoría estática de accesibilidad:\n${failures.join("\n")}`);
console.log(`Accesibilidad estática aprobada: ${pages.length} páginas, landmarks, nombres, alt, IDs y foco.`);
