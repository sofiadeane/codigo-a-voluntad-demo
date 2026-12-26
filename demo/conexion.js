// Desvía los pedidos del front: en vez de salir a internet, los contesta demo/backend.js.
// Tiene que cargarse antes que la aplicación (es el primer import de main.js).
import axios, { AxiosError } from "axios";
import { responder } from "./backend.js";

axios.defaults.adapter = async (pedido) => {
  const cuerpo = typeof pedido.data === "string" ? JSON.parse(pedido.data) : undefined;
  const respuesta = {
    ...responder(pedido.method.toUpperCase(), pedido.url, pedido.params, cuerpo),
    headers: {},
    config: pedido,
  };
  if (respuesta.status >= 400) {
    throw new AxiosError(respuesta.data.message, undefined, pedido, null, respuesta);
  }
  return respuesta;
};

// El estado de la sesión es lo único que el front pide con fetch y no con axios.
const fetchReal = window.fetch;
window.fetch = async (direccion, opciones) => {
  const api = import.meta.env.VITE_API_URL;
  if (!String(direccion).startsWith(api)) return fetchReal(direccion, opciones);
  const { status, data } = responder("GET", String(direccion).slice(api.length));
  return new Response(JSON.stringify(data), { status });
};
