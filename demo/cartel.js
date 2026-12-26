// El cartel de arriba (con quién se está mirando) y el cuadro para elegir cuenta.
import { CUENTAS, cuentaActual, guardarCuenta, ir, olvidarCuenta } from "./cuentas.js";
import { reiniciarDatos } from "./backend.js";

const INICIO = { col: "/panel", org: "/org", adm: "/admin", nueva: "/registro" };
const cartel = document.getElementById("demo-cartel");
const actual = cuentaActual()?.tipo ?? "visitante";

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
    ir(INICIO[target.value]);
  }
});

const opciones = document.querySelector("#demo-ingreso ul");
for (const [tipo, { texto, detalle }] of Object.entries(CUENTAS)) {
  const boton = document.createElement("button");
  boton.value = tipo;
  boton.append(Object.assign(document.createElement("strong"), { textContent: texto }), detalle);
  const item = document.createElement("li");
  item.append(boton);
  opciones.append(item);
}
