// Genera demo/datos.json y demo/fotos/ a partir de los datos de ejemplo del equipo
// (packages/backend/seeds), con sus mismos nombres, fotos y logos.
// Solo hace falta correrlo si esos datos cambian:   node volcar-datos.mjs
//
// Los siembra en una base de Mongo temporal, con el mismo código que usa el proyecto, y guarda el
// resultado. Las direcciones web, los mails y los teléfonos pasan a ser de ejemplo, para que ningún
// enlace de la demo termine en la cuenta de alguien que no tiene nada que ver.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const BACKEND = new URL("./equipo/packages/backend/", import.meta.url);
const requerir = createRequire(new URL("package.json", BACKEND));
const mongoose = requerir("mongoose");
const { MongoMemoryServer } = requerir("mongodb-memory-server");
const { sembrar } = await import(new URL("seeds/sembrar.js", BACKEND));

// Palabras que en los datos del equipo están sin tilde o sin eñe.
const ORTOGRAFIA = {
  Programacion: "Programación",
  logica: "lógica",
  Creacion: "Creación",
  Disenio: "Diseño",
  Documentacion: "Documentación",
  Definicion: "Definición",
  Integracion: "Integración",
  ejecucion: "ejecución",
  verificacion: "verificación",
  Construccion: "Construcción",
  Automatizacion: "Automatización",
  transformacion: "transformación",
  analisis: "análisis",
  Organizacion: "Organización",
  discusion: "discusión",
  accion: "acción",
  publicos: "públicos",
  ecologicos: "ecológicos",
  jovenes: "jóvenes",
  "se publico": "se publicó",
};

/** Cambia un texto por su versión de ejemplo. */
function deEjemplo(texto) {
  if (/^https?:\/\//.test(texto)) {
    const { hostname, pathname } = new URL(texto);
    return `https://example.org/${(hostname.split(".")[0] + pathname).replace(/\/$/, "")}`;
  }
  if (/^\S+@\S+$/.test(texto)) return texto.replace(/@.*/, "@example.org");
  if (/^11\d{8}$/.test(texto)) return "1100000000";
  if (/^[a-z_\d]+$/.test(texto)) return texto; // ids, códigos y estados
  for (const [antes, despues] of Object.entries(ORTOGRAFIA)) {
    texto = texto.replace(new RegExp(`(?<!\\p{L})${antes}(?!\\p{L})`, "gu"), despues);
  }
  return texto;
}

const mongo = await MongoMemoryServer.create();
await mongoose.connect(mongo.getUri());
await sembrar();

const HORA = 60 * 60 * 1000;
const datos = { fecha: new Date().toISOString() };
for (const { name } of await mongoose.connection.db.listCollections().toArray()) {
  datos[name] = await mongoose.connection.db.collection(name).find().sort({ _id: 1 }).toArray();
}
await mongoose.disconnect();
await mongo.stop();

// Cada foto va a su archivo: demo/fotos/colectivos/<id>.jpg o demo/fotos/colaboradoras/<id>.jpg
const FOTOS = new URL("./demo/fotos/", import.meta.url);
rmSync(FOTOS, { recursive: true, force: true });
for (const [carpeta, fichas] of [["colectivos", datos.colectivos], ["colaboradoras", datos.personasColaboradoras]]) {
  mkdirSync(new URL(carpeta, FOTOS), { recursive: true });
  for (const { _id, fotoSubida, fotoArchivo } of fichas) {
    if (fotoSubida) writeFileSync(new URL(`${carpeta}/${_id}.jpg`, FOTOS), fotoArchivo.datos.buffer);
  }
}
// Se sembraron todas en el mismo segundo: se reparten para que no digan todas "Ahora".
datos.notificaciones.forEach((n, i) => (n.createdAt = new Date(n.createdAt - (i + 1) * 7 * HORA)));
datos.valoraciones.forEach((v, i) => (v.createdAt = new Date(v.createdAt - (i + 1) * 70 * HORA)));

const SOBRAN = ["fotoArchivo", "keycloackId", "__v"];
writeFileSync(
  new URL("./demo/datos.json", import.meta.url),
  JSON.stringify(
    datos,
    (clave, valor) => {
      if (SOBRAN.includes(clave)) return undefined;
      return typeof valor === "string" && !/^\d{4}-\d\d-\d\dT/.test(valor) ? deEjemplo(valor) : valor;
    },
    1,
  ) + "\n",
);
