// Ocupa el lugar de "keycloak-js", el servicio de ingreso. En la demo no hay clave: la sesión es la
// cuenta elegida en "Ver como" (cartel.js). El formulario de ingreso es Ingresar.js.
import { cuentaActual, ir, olvidarCuenta } from "./cuentas.js";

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

  logout() {
    olvidarCuenta();
    ir("/");
  }
}
