import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(resolve(root, "index.html"), "utf8");
const canonical = "https://canteroroque-lgtm.github.io/diplomatura-calidad-y-seguridad-del-paciente/";
const failures = [];

const requireText = (text, label) => {
  if (!html.includes(text)) failures.push(`Falta ${label}`);
};

requireText(`<link rel="canonical" href="${canonical}">`, "la URL canónica correcta");
requireText(`<meta property="og:url" content="${canonical}">`, "og:url correcto");
requireText("social-card.jpg", "la tarjeta social");
requireText('lang="es-AR"', "el idioma regional");
requireText('aria-controls="navMob"', "la relación accesible del menú móvil");

if (html.includes("diplomatura-calidad-seguridad-paciente/")) {
  failures.push("Permanece la antigua URL incompleta");
}

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const duplicatedIds = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicatedIds.length) failures.push(`ID duplicados: ${[...new Set(duplicatedIds)].join(", ")}`);

for (const match of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.includes(match[1])) failures.push(`Destino interno inexistente: #${match[1]}`);
}

for (const match of html.matchAll(/aria-controls="([^"]+)"/g)) {
  if (!ids.includes(match[1])) failures.push(`aria-controls apunta a un ID inexistente: ${match[1]}`);
}

for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const reference = match[1];
  if (/^(?:https?:|mailto:|tel:|data:)/.test(reference)) continue;
  const localPath = resolve(root, reference.split(/[?#]/)[0]);
  if (!existsSync(localPath)) failures.push(`Recurso local inexistente: ${reference}`);
}

const jsonBlocks = [...html.matchAll(/<script type="application\/(?:ld\+json|json)"[^>]*>([\s\S]*?)<\/script>/g)];
for (const [index, block] of jsonBlocks.entries()) {
  try {
    JSON.parse(block[1]);
  } catch (error) {
    failures.push(`JSON inválido en el bloque ${index + 1}: ${error.message}`);
  }
}

const moduleBodies = [...html.matchAll(/<div class="mod-body"[^>]*>/g)].map((match) => match[0]);
if (!moduleBodies.length || moduleBodies.some((tag) => !tag.includes(" hidden"))) {
  failures.push("Todos los paneles de módulos deben iniciar ocultos con hidden");
}

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join("\n"));
  process.exit(1);
}

console.log(`Validación correcta: ${ids.length} ID únicos, ${jsonBlocks.length} bloques JSON y ${moduleBodies.length} módulos.`);
