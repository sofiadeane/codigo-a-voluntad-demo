// Ocupa el lugar de "keycloak-js", el servicio de ingreso. En la demo no hay clave:
// se elige una cuenta de ejemplo en el cuadro "¿Con qué cuenta querés entrar?".
import { CUENTAS, cuentaActual, guardarCuenta, ir, olvidarCuenta } from "./cuentas.js";

export default class Keycloak {
  async init() {
    const cuenta = cuentaActual();
    this.authenticated = Boolean(cuenta);
    this.token = cuenta ? "demo" : undefined;
    this.tokenParsed = { realm_access: { roles: cuenta?.tipo === "adm" ? ["admin"] : [] } };
    return this.authenticated;
  }

  async updateToken() {
    return false;
  }

  login({ redirectUri }) {
    const { pathname, search } = new URL(redirectUri);
    const cuadro = document.getElementById("demo-ingreso");
    if (cuadro.open) return;
    cuadro.onclose = () => {
      if (!cuadro.returnValue) return ir("/"); // cerró sin elegir
      guardarCuenta(cuadro.returnValue, CUENTAS[cuadro.returnValue].id);
      ir(pathname + search);
    };
    cuadro.returnValue = "";
    cuadro.showModal();
  }

  logout() {
    olvidarCuenta();
    ir("/");
  }
}
