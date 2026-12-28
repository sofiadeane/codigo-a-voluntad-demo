// El cartel de arriba: muestra con qué cuenta se está mirando y permite cambiarla.
import { CUENTAS, cuentaActual, guardarCuenta, ir, olvidarCuenta } from "./cuentas.js";
import { reiniciarDatos } from "./backend.js";

const cartel = document.getElementById("demo-cartel");
const actual = cuentaActual()?.tipo ?? "visitante";

/**
 * A dónde va una cuenta al elegirla: a la pantalla que había mandado a ingresar (?volver=), si es
 * pública o de esa cuenta; si no, a su inicio.
 */
function destino(tipo) {
  const { inicio } = CUENTAS[tipo];
  const volver = new URLSearchParams(location.search).get("volver");
  if (tipo === "nueva" || !volver?.startsWith("/") || volver.startsWith("//")) return inicio;
  const area = Object.values(CUENTAS).find((c) => `${volver}/`.startsWith(`${c.inicio}/`));
  return !area || area.inicio === inicio ? volver : inicio;
}

cartel.querySelector(`[value=${actual}]`)?.setAttribute("aria-pressed", "true");
cartel.addEventListener("click", ({ target }) => {
  if (target.value === "reiniciar") {
    reiniciarDatos();
    olvidarCuenta();
    ir("/");
  } else if (target.value === "visitante") {
    olvidarCuenta();
    ir("/");
  } else if (target.value) {
    guardarCuenta(target.value, CUENTAS[target.value].id);
    ir(destino(target.value));
  }
});
