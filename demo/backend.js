// El servidor de mentira: contesta los pedidos del front con datos guardados en esta pestaña.
// Las reglas (cupos, permisos, estados) son las del backend real, en packages/backend/src/services,
// y los mensajes de error salen de su mismo catálogo.
import ErrorCatalog from "../equipo/packages/backend/src/errors/errorCatalog.js";
import datos from "./datos.json";
import { cuentaActual, guardarCuenta } from "./cuentas.js";

// ───── La base ─────

const CLAVE = "cav-demo-datos";

/** Los datos de ejemplo, con las fechas corridas para que "ayer" siga siendo ayer. */
function datosIniciales() {
  const corrimiento = Date.now() - Date.parse(datos.fecha);
  const base = JSON.parse(JSON.stringify(datos), (_clave, valor) =>
    typeof valor === "string" && /^\d{4}-\d\d-\d\dT/.test(valor)
      ? new Date(Date.parse(valor) + corrimiento).toISOString()
      : valor,
  );
  const hace = (dias) => new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  base.preferencias = {};
  base.reportes = [
    { _id: "r2", tipo: "sugerencia", descripcion: "Estaría bueno poder filtrar los colectivos por provincia.", pantalla: "/colectivos", correo: null, estado: "nuevo", fecha: hace(1) },
    { _id: "r1", tipo: "error", descripcion: "En mi celular el botón de enviar queda tapado por el teclado.", pantalla: "/panel/mensajes", correo: "ana@example.org", estado: "en_revision", fecha: hace(4) },
  ];
  return base;
}

const db = JSON.parse(sessionStorage.getItem(CLAVE)) ?? datosIniciales();
const guardar = () => sessionStorage.setItem(CLAVE, JSON.stringify(db));
export const reiniciarDatos = () => sessionStorage.removeItem(CLAVE);

let creados = 0;
const ahora = () => new Date().toISOString();
/** Un id como los de Mongo: empieza con la hora, así lo más nuevo queda primero al ordenar. */
const nuevoId = () =>
  Math.floor(Date.now() / 1000).toString(16) + String(++creados).padStart(6, "0") + crypto.randomUUID().slice(0, 8) + "00";
const nuevo = (campos) => ({ _id: nuevoId(), ...campos, createdAt: ahora(), updatedAt: ahora() });

const porId = (lista, id) => lista.find((x) => x._id === id);
const masNuevos = (lista) => [...lista].sort((a, b) => (a._id < b._id ? 1 : -1));

// ───── Errores ─────

class ErrorDeApi extends Error {
  constructor(status, error, ...datosDelMensaje) {
    const { code, message } = typeof error === "string" ? { message: error } : error;
    super(typeof message === "function" ? message(...datosDelMensaje) : message);
    this.status = status;
    this.code = code;
  }
}

function exigir(condicion, status, error, ...datosDelMensaje) {
  if (!condicion) throw new ErrorDeApi(status, error, ...datosDelMensaje);
}

/** Registrarse también pide haber ingresado: el perfil se completa con la sesión ya abierta. */
const exigirSesion = () =>
  exigir(cuentaActual(), 401, "Para registrarte, elegí «Cuenta nueva» en el menú «Ver como», arriba de todo.");

const E = ErrorCatalog;
const buscarProyecto = (id) => porId(db.proyectos, id) ?? exigir(false, 404, E.PROYECTO_NO_ENCONTRADO, id);
const buscarColectivo = (id) => porId(db.colectivos, id) ?? exigir(false, 404, E.COLECTIVO_NO_ENCONTRADO, id);
const buscarPersona = (id) =>
  porId(db.personasColaboradoras, id) ?? exigir(false, 404, E.COLABORADORA_NO_ENCONTRADA);
const buscarPerfil = (proyecto, id) =>
  porId(proyecto.perfiles, id) ?? exigir(false, 404, E.PERFIL_NO_ENCONTRADO, id);

function exigirCuenta(id) {
  exigir(cuentaActual()?.id === id, 403, "Acceso denegado: no tenés permiso para esta acción");
}

function miProyecto(id) {
  const proyecto = buscarProyecto(id);
  exigirCuenta(proyecto.colectivo);
  return proyecto;
}

// ───── Cómo se muestra cada cosa ─────

const sinPrivados = ({ contactos, denuncias, ...resto }) => resto;
const elegir = (objeto, ...campos) => Object.fromEntries(campos.map((c) => [c, objeto?.[c]]));
const conColectivo = (p) => ({ ...p, colectivo: elegir(porId(db.colectivos, p.colectivo), "_id", "nombre", "fotoSubida") });
const idDeHabilidad = (codigo) =>
  db.habilidades.find((h) => h.codigo === codigo)?._id ??
  exigir(false, 404, E.HABILIDAD_NO_ENCONTRADA_POR_CODIGO, codigo);

function paginar(lista, { pagina = 1, limite = 20 }) {
  const desde = (pagina - 1) * limite;
  return {
    resultados: masNuevos(lista).slice(desde, desde + Number(limite)),
    pagina: Number(pagina),
    limite: Number(limite),
    total: lista.length,
    totalPaginas: Math.ceil(lista.length / limite),
  };
}

const contiene = (busqueda, ...textos) =>
  !busqueda || textos.some((t) => t?.toLowerCase().includes(busqueda.toLowerCase()));

function estadoDe(p) {
  if (p.finalizado) return "finalizado";
  const vencida = p.fechaLimiteBusqueda && new Date(p.fechaLimiteBusqueda) < new Date();
  return p.busquedaCerrada || vencida ? "en_curso" : "abierto";
}

const comparte = (unas, otras) => unas.some((x) => otras.includes(x));
const pideAlgunaDe = (proyecto, habilidades) =>
  proyecto.perfiles.some((pf) => comparte(pf.habilidadesRequeridas, habilidades));

const ocupados = (perfilId) => db.colaboraciones.filter((c) => c.perfil === perfilId && c.activo).length;

function aPerfil(datosDelPerfil) {
  const perfil = { ...datosDelPerfil };
  for (const campo of ["habilidadesRequeridas", "habilidadesOpcionales"]) {
    if (perfil[campo]) perfil[campo] = perfil[campo].map(idDeHabilidad);
  }
  return perfil;
}

function denuncias() {
  return db.colectivos.flatMap((c) =>
    (c.denuncias ?? []).map((d) => ({ ...d, colectivoId: c._id, colectivoNombre: c.nombre, colectivoActivo: c.activo })),
  );
}

function valoraciones(evaluador, esDeEsta) {
  const ids = db.colaboraciones.filter(esDeEsta).map((c) => c._id);
  return masNuevos(db.valoraciones.filter((v) => ids.includes(v.colaboracion) && v.evaluador === evaluador));
}

function verMensajes(campo, id) {
  exigirCuenta(id);
  return db.mensajes
    .filter((m) => m[campo] === id)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((m) => ({
      ...m,
      colectivo: sinPrivados(porId(db.colectivos, m.colectivo)),
      personaColaboradora: sinPrivados(porId(db.personasColaboradoras, m.personaColaboradora)),
      proyecto: porId(db.proyectos, m.proyecto),
    }));
}

function verNotificaciones(campo, id, destinatario) {
  return db.notificaciones
    .filter((n) => n[campo] === id && n.destinatario === destinatario)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((n) => ({ ...n, proyecto: elegir(porId(db.proyectos, n.proyecto), "_id", "titulo") }));
}

function notificar(persona, proyecto, destinatario, texto) {
  db.notificaciones.push(
    nuevo({ personaColaboradora: persona._id, colectivo: proyecto.colectivo, proyecto: proyecto._id, destinatario, texto }),
  );
}

function borrarDe(lista, id) {
  return lista.splice(lista.findIndex((x) => x._id === id), 1)[0];
}

// ───── Los pedidos: "MÉTODO /ruta" → qué contesta ─────

const RUTAS = {
  // Sesión y accesibilidad
  "GET /auth/estado": () => {
    const { tipo, id } = cuentaActual() ?? {};
    const lista = { col: db.personasColaboradoras, org: db.colectivos }[tipo];
    const ficha = lista && porId(lista, id);
    if (!ficha?.activo) return { perfilCompletado: false };
    return { perfilCompletado: true, rol: tipo, datos: ficha };
  },
  "GET /preferencias/accesibilidad": () => ({ opciones: db.preferencias[cuentaActual()?.id] ?? [] }),
  "PUT /preferencias/accesibilidad": (_p, _q, { opciones }) => {
    db.preferencias[cuentaActual()?.id] = opciones;
    return { opciones };
  },

  "GET /habilidades": () => db.habilidades,

  // Proyectos
  "GET /proyectos": (_p, q) => {
    const habilidad = q.habilidad && idDeHabilidad(q.habilidad);
    const pagina = paginar(
      db.proyectos.filter(
        (p) =>
          contiene(q.busqueda, p.titulo, p.descripcion) &&
          (!q.estado || estadoDe(p) === q.estado) &&
          (!q.modalidad || p.perfiles.some((pf) => pf.modalidadDeColaboracion === q.modalidad)) &&
          (!habilidad ||
            p.perfiles.some((pf) => [...pf.habilidadesRequeridas, ...pf.habilidadesOpcionales].includes(habilidad))),
      ),
      q,
    );
    return { ...pagina, resultados: pagina.resultados.map(conColectivo) };
  },
  "GET /proyectos/:id": ({ id }) => conColectivo(buscarProyecto(id)),
  "POST /proyectos": (_p, _q, cuerpo) => {
    const colectivo = buscarColectivo(cuentaActual()?.id);
    const repetido = db.proyectos.some((p) => p.titulo === cuerpo.titulo && p.colectivo === colectivo._id);
    exigir(!repetido, 409, E.PROYECTO_YA_EXISTENTE, cuerpo.titulo, colectivo.nombre);
    const proyecto = nuevo({
      ...cuerpo,
      perfiles: cuerpo.perfiles.map((pf) => nuevo({ habilidadesOpcionales: [], ...aPerfil(pf) })),
      colectivo: colectivo._id,
      logros: [],
      finalizado: false,
      busquedaCerrada: false,
    });
    db.proyectos.push(proyecto);
    colectivo.proyectos.push(proyecto._id);
    db.personasColaboradoras
      .filter((persona) => pideAlgunaDe(proyecto, persona.habilidades))
      .forEach((persona) =>
        notificar(persona, proyecto, "persona", `Hola ${persona.nombreFantasia}!, se publicó el proyecto "${proyecto.titulo}" del colectivo ${colectivo.nombre} que busca perfiles acordes a tus habilidades`),
      );
    return proyecto;
  },
  "PATCH /proyectos/:id": ({ id }, _q, cambios) => {
    const proyecto = miProyecto(id);
    exigir(!(cambios.finalizado && proyecto.finalizado), 400, E.PROYECTO_FINALIZADO, id);
    if (cambios.finalizado) {
      db.postulaciones
        .filter((p) => p.proyecto === id && p.estado === "pendiente")
        .forEach((p) => (p.estado = "rechazada"));
    }
    return Object.assign(proyecto, cambios);
  },
  "POST /proyectos/:id/perfiles": ({ id }, _q, cuerpo) => {
    const perfil = nuevo({ habilidadesOpcionales: [], ...aPerfil(cuerpo) });
    miProyecto(id).perfiles.push(perfil);
    return perfil;
  },
  "PATCH /proyectos/:id/perfiles/:hijo": ({ id, hijo }, _q, cambios) =>
    Object.assign(buscarPerfil(miProyecto(id), hijo), aPerfil(cambios)),
  "DELETE /proyectos/:id/perfiles/:hijo": ({ id, hijo }) => {
    const proyecto = miProyecto(id);
    buscarPerfil(proyecto, hijo);
    return borrarDe(proyecto.perfiles, hijo);
  },
  "POST /proyectos/:id/logros": ({ id }, _q, cuerpo) => {
    const proyecto = miProyecto(id);
    exigir(!proyecto.finalizado, 400, E.PROYECTO_FINALIZADO, id);
    exigirCien([...proyecto.logros, cuerpo]);
    const logro = nuevo(cuerpo);
    proyecto.logros.push(logro);
    return logro;
  },
  "PATCH /proyectos/:id/logros/:hijo": ({ id, hijo }, _q, cambios) => {
    const proyecto = miProyecto(id);
    exigir(!proyecto.finalizado, 400, E.PROYECTO_FINALIZADO, id);
    exigirCien(proyecto.logros.map((l) => (l._id === hijo ? { ...l, ...cambios } : l)));
    return Object.assign(porId(proyecto.logros, hijo), cambios);
  },
  "DELETE /proyectos/:id/logros/:hijo": ({ id, hijo }) => {
    const proyecto = miProyecto(id);
    exigir(!proyecto.finalizado, 400, E.PROYECTO_FINALIZADO, id);
    return borrarDe(proyecto.logros, hijo);
  },
  "GET /proyectos/:id/colaboraciones": ({ id }) =>
    masNuevos(db.colaboraciones.filter((c) => c.proyecto === id)).map((c) => ({
      ...c,
      personaColaboradora: c.anonima
        ? null
        : elegir(porId(db.personasColaboradoras, c.personaColaboradora), "_id", "nombreFantasia", "habilidades", "presentacion"),
    })),
  "GET /proyectos/:id/perfiles/:hijo/colaboradoras-acordes": ({ id, hijo }, q) => {
    const { habilidadesRequeridas } = buscarPerfil(buscarProyecto(id), hijo);
    return paginar(
      db.personasColaboradoras.filter((c) => comparte(c.habilidades, habilidadesRequeridas)).map(sinPrivados),
      q,
    );
  },

  // Postulaciones
  "POST /proyectos/:id/perfiles/:hijo/postulaciones": ({ id, hijo }, _q, { anonima = false }) => {
    const persona = buscarPersona(cuentaActual()?.id);
    const proyecto = buscarProyecto(id);
    const perfil = buscarPerfil(proyecto, hijo);
    const previa = db.postulaciones.find(
      (p) => p.personaColaboradora === persona._id && p.perfil === hijo && p.estado !== "rechazada",
    );
    exigir(!previa, 409, E.POSTULACION_DUPLICADA, persona.nombreFantasia, perfil.descripcion, previa?.estado);
    exigir(!proyecto.finalizado, 409, E.POSTULACION_PROYECTO_FINALIZADO, id);
    exigir(estadoDe(proyecto) === "abierto", 409, E.POSTULACION_BUSQUEDA_CERRADA, id);
    exigir(
      comparte(perfil.habilidadesRequeridas, persona.habilidades),
      400,
      E.POSTULACION_HABILIDAD_REQUERIDA,
      persona.nombreFantasia,
    );
    const postulacion = nuevo({
      personaColaboradora: persona._id,
      colectivo: proyecto.colectivo,
      proyecto: id,
      perfil: hijo,
      anonima,
      estado: "pendiente",
    });
    db.postulaciones.push(postulacion);
    return postulacion;
  },
  "GET /colaboradoras/:id/postulaciones": ({ id }) => {
    exigirCuenta(id);
    return masNuevos(db.postulaciones.filter((p) => p.personaColaboradora === id)).map(verPostulacion);
  },
  "GET /colectivos/:id/postulaciones": ({ id }, { estado }) => {
    exigirCuenta(id);
    return masNuevos(db.postulaciones.filter((p) => p.colectivo === id && (!estado || p.estado === estado))).map((p) => {
      const persona = porId(db.personasColaboradoras, p.personaColaboradora);
      return {
        ...verPostulacion(p),
        personaColaboradora: {
          id: persona._id,
          nombreFantasia: persona.nombreFantasia,
          habilidades: persona.habilidades.map((h) => porId(db.habilidades, h)),
          presentacion: persona.presentacion,
        },
      };
    });
  },
  "PATCH /postulaciones/:id": ({ id }, _q, { estado }) => {
    const postulacion = porId(db.postulaciones, id) ?? exigir(false, 404, E.POSTULACION_NO_ENCONTRADA, id);
    exigirCuenta(postulacion.colectivo);
    exigir(postulacion.estado === "pendiente", 409, E.POSTULACION_YA_RESUELTA);
    if (estado === "aceptada") {
      const proyecto = buscarProyecto(postulacion.proyecto);
      const { cantidadMaxima } = buscarPerfil(proyecto, postulacion.perfil);
      exigir(!proyecto.finalizado, 409, E.COLABORACION_PROYECTO_FINALIZADO);
      exigir(!cantidadMaxima || ocupados(postulacion.perfil) < cantidadMaxima, 409, E.COLABORACION_CUPO_COMPLETO);
      const { personaColaboradora, perfil, anonima } = postulacion;
      db.colaboraciones.push(nuevo({ personaColaboradora, proyecto: proyecto._id, perfil, anonima, activo: true }));
    }
    return Object.assign(postulacion, { estado, fechaResolucion: ahora() });
  },

  // Colaboraciones, valoraciones y denuncias
  "GET /colaboradoras/:id/colaboraciones": ({ id }) => {
    const denunciadas = denuncias().map((d) => d.colaboracionId);
    return masNuevos(db.colaboraciones.filter((c) => c.personaColaboradora === id)).map((c) => ({
      ...c,
      proyecto: conColectivo(porId(db.proyectos, c.proyecto)),
      denunciada: denunciadas.includes(c._id),
    }));
  },
  "DELETE /colaboraciones/:id": ({ id }) => {
    const { colaboracion, esLaPersona } = miColaboracion(id);
    exigir(colaboracion.activo, 409, E.COLABORACION_YA_DADA_DE_BAJA, id);
    Object.assign(colaboracion, { activo: false, fechaBaja: ahora(), bajaPor: esLaPersona ? "persona" : "colectivo" });
  },
  "POST /colaboraciones/:id/denuncia": ({ id }, _q, { descripcion }) => {
    const { proyecto } = miColaboracion(id);
    exigir(!denuncias().some((d) => d.colaboracionId === id), 409, E.DENUNCIA_DUPLICADA);
    const denuncia = nuevo({ descripcion, colaboracionId: id, estado: "pendiente", fecha: ahora() });
    (buscarColectivo(proyecto.colectivo).denuncias ??= []).push(denuncia);
    return denuncia;
  },
  "POST /valoraciones": (_p, _q, { colaboracionId, puntaje, comentario = null }) => {
    const { colaboracion, proyecto, esLaPersona } = miColaboracion(colaboracionId);
    exigir(!colaboracion.activo || proyecto.finalizado, 400, E.VALORACION_COLABORACION_NO_FINALIZADA);
    const evaluador = esLaPersona ? "persona" : "colectivo";
    const existe = db.valoraciones.some((v) => v.colaboracion === colaboracionId && v.evaluador === evaluador);
    exigir(!existe, 400, E.VALORACION_EXISTENTE, colaboracionId, evaluador);
    const partes = [colaboracion.personaColaboradora, proyecto.colectivo];
    const [autor, destinatario] = esLaPersona ? partes : partes.reverse();
    const valoracion = nuevo({ colaboracion: colaboracionId, evaluador, autor, destinatario, puntaje, comentario });
    db.valoraciones.push(valoracion);
    return valoracion;
  },
  "GET /colectivo/:id/valoraciones": ({ id }, { direccion }) =>
    valoraciones(
      direccion === "emitidas" ? "colectivo" : "persona",
      (c) => porId(db.proyectos, c.proyecto).colectivo === id,
    ),
  "GET /personaColaboradora/:id/valoraciones": ({ id }, { direccion }) =>
    valoraciones(direccion === "emitidas" ? "persona" : "colectivo", (c) => c.personaColaboradora === id),

  // Colectivos
  "GET /colectivos": (_p, q) => paginar(db.colectivos.filter((c) => c.activo).map(sinPrivados), q),
  "GET /colectivos/:id": ({ id }) => sinPrivados(buscarColectivo(id)),
  "POST /colectivos": (_p, _q, { captcha, ...cuerpo }) => {
    exigirSesion();
    exigir(!db.colectivos.some((c) => c.nombre === cuerpo.nombre), 409, E.COLECTIVO_YA_EXISTE, cuerpo.nombre);
    const colectivo = nuevo({ redesSociales: [], ...cuerpo, proyectos: [], denuncias: [], activo: true });
    db.colectivos.push(colectivo);
    guardarCuenta("org", colectivo._id);
    return sinPrivados(colectivo);
  },
  "PATCH /colectivos/:id": ({ id }, _q, cambios) => {
    exigirCuenta(id);
    return sinPrivados(Object.assign(buscarColectivo(id), cambios));
  },
  "DELETE /colectivos/:id": ({ id }) => {
    if (cuentaActual()?.tipo !== "adm") exigirCuenta(id);
    Object.assign(buscarColectivo(id), { activo: false, fotoSubida: null, updatedAt: ahora() });
  },
  "GET /colectivos/:id/proyectos": ({ id }, q) => {
    buscarColectivo(id);
    return paginar(db.proyectos.filter((p) => p.colectivo === id), q);
  },
  "GET /colectivos/:id/mensajes": ({ id }) => verMensajes("colectivo", id),
  "GET /colectivos/:id/notificaciones": ({ id }) => verNotificaciones("colectivo", id, "colectivo"),

  // Personas colaboradoras
  "GET /colaboradoras": (_p, q) => {
    const habilidad = q.habilidad && idDeHabilidad(q.habilidad);
    return paginar(
      db.personasColaboradoras
        .filter(
          (c) =>
            contiene(q.busqueda, c.nombre, c.apellido, c.nombreFantasia) &&
            (!habilidad || c.habilidades.includes(habilidad)) &&
            (q.aceptaMensajes === undefined || String(!c.bloquearMensajeInterno) === String(q.aceptaMensajes)),
        )
        .map(sinPrivados),
      q,
    );
  },
  "GET /colaboradoras/:id": ({ id }) => sinPrivados(buscarPersona(id)),
  "GET /colaboradoras/:id/contactos": ({ id }) => {
    const { tipo, id: yo } = cuentaActual() ?? {};
    const trabajanJuntos = db.colaboraciones.some(
      (c) => c.personaColaboradora === id && c.activo && porId(db.proyectos, c.proyecto).colectivo === yo,
    );
    exigir(yo === id || (tipo === "org" && trabajanJuntos), 403, E.COLABORADORA_CONTACTOS_SIN_ACCESO);
    return buscarPersona(id).contactos;
  },
  "POST /colaboradoras": (_p, _q, { captcha, ...cuerpo }) => {
    exigirSesion();
    const persona = nuevo({
      contactos: [],
      redesSociales: [],
      ...cuerpo,
      pronombres: cuerpo.pronombres ? [cuerpo.pronombres].flat() : null,
      habilidades: cuerpo.habilidades.map(idDeHabilidad),
      activo: true,
    });
    db.personasColaboradoras.push(persona);
    guardarCuenta("col", persona._id);
    db.proyectos
      .filter((p) => !p.finalizado && pideAlgunaDe(p, persona.habilidades))
      .forEach((p) =>
        notificar(persona, p, "colectivo", `Hola ${porId(db.colectivos, p.colectivo).nombre}!, hay una nueva persona colaboradora "${persona.nombreFantasia}" la cual tiene habilidades acordes al proyecto "${p.titulo}"`),
      );
    return sinPrivados(persona);
  },
  "PATCH /colaboradoras/:id": ({ id }, _q, cambios) => {
    exigirCuenta(id);
    if (cambios.habilidades) cambios.habilidades = cambios.habilidades.map(idDeHabilidad);
    return sinPrivados(Object.assign(buscarPersona(id), cambios));
  },
  "DELETE /colaboradoras/:id": ({ id }) => {
    if (cuentaActual()?.tipo !== "adm") exigirCuenta(id);
    const persona = buscarPersona(id);
    exigir(persona.activo, 409, E.COLABORADORA_YA_DADA_DE_BAJA, id);
    Object.assign(persona, {
      nombreFantasia: "UserEliminado",
      git: `github:UserEliminado${id}`,
      nombre: "Usuario",
      apellido: "Eliminado",
      pronombres: [],
      presentacion: "Presentacion Usuario Eliminado",
      contactos: [],
      sitioWeb: null,
      fotoSubida: null,
      activo: false,
    });
  },
  "GET /colaboradoras/:id/proyectos-acordes": ({ id }, q) => {
    const { habilidades } = buscarPersona(id);
    const pagina = paginar(
      db.proyectos.filter((p) => estadoDe(p) === "abierto" && pideAlgunaDe(p, habilidades)),
      q,
    );
    return { ...pagina, resultados: pagina.resultados.map(conColectivo) };
  },
  "GET /colaboradoras/:id/mensajes": ({ id }) => verMensajes("personaColaboradora", id),
  "GET /colaboradoras/:id/notificaciones": ({ id }) => verNotificaciones("personaColaboradora", id, "persona"),

  // Mensajes
  "POST /mensajes": (_p, _q, { colectivoId, personaColaboradoraId, proyectoId, texto }) => {
    const emisor = cuentaActual()?.tipo === "org" ? "colectivo" : "persona";
    exigirCuenta(emisor === "colectivo" ? colectivoId : personaColaboradoraId);
    if (emisor === "colectivo") {
      const persona = buscarPersona(personaColaboradoraId);
      exigir(!persona.bloquearMensajeInterno, 403, E.MENSAJE_DESTINATARIA_NO_ACEPTA, persona.nombreFantasia);
    } else {
      const hayCharla = db.mensajes.some(
        (m) => m.colectivo === colectivoId && m.personaColaboradora === personaColaboradoraId && m.proyecto === proyectoId,
      );
      exigir(hayCharla, 403, E.MENSAJE_SIN_CONVERSACION_PREVIA);
    }
    const mensaje = nuevo({
      colectivo: colectivoId,
      personaColaboradora: personaColaboradoraId,
      proyecto: proyectoId,
      emisor,
      texto,
      leido: false,
      date: ahora(),
    });
    db.mensajes.push(mensaje);
    return mensaje;
  },
  "PATCH /mensajes": (_p, _q, { colectivoId, personaColaboradoraId, proyectoId, leido }) => {
    const delOtro = cuentaActual()?.tipo === "org" ? "persona" : "colectivo";
    const suyos = db.mensajes.filter(
      (m) =>
        m.colectivo === colectivoId &&
        m.personaColaboradora === personaColaboradoraId &&
        m.proyecto === proyectoId &&
        m.emisor === delOtro,
    );
    suyos.forEach((m) => (m.leido = leido));
    return { actualizados: suyos.length };
  },

  // Fotos: las de ejemplo se ven y se pueden sacar, pero no hay dónde guardar una nueva
  "PUT /:recurso/:id/foto": () => exigir(false, 400, "En la demo no se pueden subir fotos."),
  "DELETE /:recurso/:id/foto": ({ recurso, id }) => {
    exigirCuenta(id);
    (recurso === "colectivos" ? buscarColectivo : buscarPersona)(id).fotoSubida = null;
  },

  // Reportes y administración
  "POST /reportes": (_p, _q, { captcha, ...cuerpo }) => {
    const reporte = { _id: nuevoId(), pantalla: null, correo: null, ...cuerpo, estado: "nuevo", fecha: ahora() };
    db.reportes.unshift(reporte);
    return reporte;
  },
  "GET /admin/reportes": (_p, { estado }) => db.reportes.filter((r) => !estado || r.estado === estado),
  "PATCH /admin/reportes/:id/estado": ({ id }, _q, { estado }) => Object.assign(porId(db.reportes, id), { estado }),
  "GET /admin/denuncias": (_p, { estado, colectivoId }) =>
    denuncias()
      .filter((d) => (!estado || d.estado === estado) && (!colectivoId || d.colectivoId === colectivoId))
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha)),
  "GET /admin/denuncias/:id": ({ id }) => {
    const denuncia = porId(denuncias(), id) ?? exigir(false, 404, E.DENUNCIA_NO_ENCONTRADA, id);
    const colaboracion = porId(db.colaboraciones, denuncia.colaboracionId);
    return {
      ...denuncia,
      colaboracion: {
        ...colaboracion,
        personaColaboradora: porId(db.personasColaboradoras, colaboracion.personaColaboradora),
        proyecto: elegir(porId(db.proyectos, colaboracion.proyecto), "_id", "titulo", "colectivo"),
      },
    };
  },
  "PATCH /admin/denuncias/:id/estado": ({ id }, _q, { estado }) => {
    const denuncia = porId(denuncias(), id) ?? exigir(false, 404, E.DENUNCIA_NO_ENCONTRADA, id);
    porId(porId(db.colectivos, denuncia.colectivoId).denuncias, id).estado = estado;
    return { ...denuncia, estado };
  },
  "GET /admin/colectivos/bajas": () =>
    db.colectivos
      .filter((c) => !c.activo)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map(sinPrivados),

  "GET /estadisticas": () => {
    const activos = db.colectivos.filter((c) => c.activo);
    const contar = (lista, clave) =>
      [...Map.groupBy(lista, (x) => x[clave])].sort(([, a], [, b]) => b.length - a.length);
    const finalizados = db.proyectos.filter((p) => p.finalizado).length;
    const anonimas = db.colaboraciones.filter((c) => c.anonima).length;
    return {
      estadisticasColaboraciones: {
        total: db.colaboraciones.length,
        anonimas,
        publicas: db.colaboraciones.length - anonimas,
      },
      estadisticasColectivos: {
        total: activos.length,
        porUbicacion: contar(activos, "ubicacion").map(([ubicacion, suyos]) => ({ ubicacion, cantidad: suyos.length })),
      },
      estadisticasProyectos: {
        proyectos: { total: db.proyectos.length, activos: db.proyectos.length - finalizados, finalizados },
        postulacionesPorProyecto: contar(db.postulaciones, "proyecto").map(([id, suyas]) => ({
          proyecto: porId(db.proyectos, id).titulo,
          cantidadPostulaciones: suyas.length,
          cantidadPostulacionesAceptadas: suyas.filter((p) => p.estado === "aceptada").length,
          cantidadPostulacionesPendientes: suyas.filter((p) => p.estado === "pendiente").length,
          cantidadPostulacionesRechazadas: suyas.filter((p) => p.estado === "rechazada").length,
        })),
      },
      estadisticasPersonasColaboradoras: { total: db.personasColaboradoras.length },
    };
  },
};

function exigirCien(logros) {
  exigir(logros.reduce((total, l) => total + l.porcentaje, 0) <= 100, 400, E.PROYECTO_PORCENTAJE_MAXIMO);
}

function verPostulacion({ _id, proyecto: proyectoId, perfil, estado, anonima }) {
  const proyecto = porId(db.proyectos, proyectoId);
  return {
    id: _id,
    proyecto: proyecto.titulo,
    proyectoId,
    perfil: porId(proyecto.perfiles, perfil)?.descripcion,
    perfilId: perfil,
    estado,
    anonima,
  };
}

/** Una colaboración, si quien pide es la persona que colabora o el colectivo del proyecto. */
function miColaboracion(id) {
  const colaboracion = porId(db.colaboraciones, id) ?? exigir(false, 404, E.COLABORACION_NO_ENCONTRADA, id);
  const proyecto = buscarProyecto(colaboracion.proyecto);
  const yo = cuentaActual()?.id;
  const esLaPersona = yo === colaboracion.personaColaboradora;
  exigir(esLaPersona || yo === proyecto.colectivo, 403, "Acceso denegado: no participás de esta colaboración");
  return { colaboracion, proyecto, esLaPersona };
}

// ───── Contestar ─────

const PATRONES = Object.entries(RUTAS).map(([clave, contestar]) => {
  const [metodo, ruta] = clave.split(" ");
  return { metodo, patron: new RegExp(`^${ruta.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), contestar };
});

/** Contesta un pedido: { status, data }. Nunca sale a internet. */
export function responder(metodo, ruta, consulta = {}, cuerpo = {}) {
  try {
    const ruteo = PATRONES.find((r) => r.metodo === metodo && r.patron.test(ruta));
    exigir(ruteo, 404, E.RECURSO_NO_ENCONTRADO);
    const data = ruteo.contestar(ruteo.patron.exec(ruta).groups ?? {}, consulta, cuerpo);
    if (metodo !== "GET") guardar();
    // Una copia: lo que la pantalla haga con la respuesta no tiene que tocar los datos.
    return { status: 200, data: data === undefined ? "" : JSON.parse(JSON.stringify(data)) };
  } catch (error) {
    if (!(error instanceof ErrorDeApi)) throw error;
    return { status: error.status, data: { code: error.code, message: error.message } };
  }
}
