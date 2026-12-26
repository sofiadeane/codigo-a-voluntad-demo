// Entrada de la demo: primero el servidor de mentira, después la aplicación del equipo sin cambios.
// Es como packages/frontend/src/main.js, con la carpeta de GitHub Pages como raíz de las rutas.
import "./conexion.js";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "../equipo/packages/frontend/src/estilos/index.css";
import "./cartel.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "../equipo/packages/frontend/src/App.js";
import "./cartel.js";

createRoot(document.getElementById("root")).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <App />
  </BrowserRouter>,
);
