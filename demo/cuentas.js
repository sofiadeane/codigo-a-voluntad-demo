// Las cuentas con las que se puede entrar a la demo. La elegida queda en esta pestaña del navegador.
export const CUENTAS = {
  col: { texto: "Colaboradora", detalle: "FullstackFer", id: "a00000000000000000000005" },
  org: { texto: "Organización", detalle: "Colectivo Ambiental CABA", id: "c00000000000000000000001" },
  adm: { texto: "Administración", detalle: "Revisa denuncias y reportes", id: "admin" },
  nueva: { texto: "Cuenta nueva", detalle: "Para recorrer el registro", id: null },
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
