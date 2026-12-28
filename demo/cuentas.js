// Las cuentas con las que se puede mirar la demo, y en qué pantalla arranca cada una.
// La elegida queda en esta pestaña del navegador.
export const CUENTAS = {
  col: { id: "a00000000000000000000005", inicio: "/panel" }, // FullstackFer
  org: { id: "c00000000000000000000001", inicio: "/org" }, // Colectivo Ambiental CABA
  adm: { id: "admin", inicio: "/admin" },
  nueva: { id: null, inicio: "/registro" }, // ya ingresó, pero le falta completar el registro
};

const CLAVE = "cav-demo-cuenta";

/** { tipo, id } de quien entró, o null si se está mirando sin cuenta. */
export const cuentaActual = () => JSON.parse(sessionStorage.getItem(CLAVE));

export const guardarCuenta = (tipo, id) => sessionStorage.setItem(CLAVE, JSON.stringify({ tipo, id }));

export const olvidarCuenta = () => sessionStorage.removeItem(CLAVE);

/** Abre una pantalla del sitio (la demo no está en la raíz del dominio). */
export function ir(ruta) {
  location.assign(import.meta.env.BASE_URL.replace(/\/$/, "") + ruta);
}
