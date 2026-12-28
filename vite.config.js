// Arma la demo con el código del equipo (carpeta equipo/, sin modificar) y cambia solo tres piezas:
// el servicio de ingreso (Keycloak), la pantalla que lleva a él y el captcha. El servidor se reemplaza en demo/conexion.js.
import { copyFileSync, cpSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import delEquipo from "./equipo/packages/frontend/vite.config.js";

const ruta = (archivo) => fileURLToPath(new URL(archivo, import.meta.url));

export default defineConfig({
  base: process.env.BASE ?? "/codigo-a-voluntad-demo/",
  publicDir: "equipo/packages/frontend/public",
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("https://api.example.org") },
  resolve: {
    alias: [
      { find: "keycloak-js", replacement: ruta("demo/keycloak.js") },
      { find: "@hcaptcha/react-hcaptcha", replacement: ruta("demo/captcha.js") },
      { find: /^.*\/paginas\/acceso\/Ingresar\.js$/, replacement: ruta("demo/Ingresar.js") },
    ],
  },
  plugins: [
    react({ include: /\.(js|jsx)$/ }),
    {
      // El front le pide cada foto al servidor. Acá son archivos: fotos/colectivos/<id>.jpg
      name: "fotos-en-archivos",
      enforce: "pre",
      transform(codigo, archivo) {
        if (!archivo.endsWith("/src/api/fotos.js")) return;
        const cambiado = codigo
          .replace("${import.meta.env.VITE_API_URL}/", "${import.meta.env.BASE_URL}fotos/")
          .replace("/foto?v=", ".jpg?v=");
        return { code: cambiado, map: null };
      },
      closeBundle: () => cpSync(ruta("demo/fotos"), ruta("sitio/fotos"), { recursive: true }),
    },
    {
      // GitHub Pages muestra 404.html cuando se entra directo a /panel: es la misma página.
      name: "pagina-404",
      closeBundle: () => copyFileSync(ruta("sitio/index.html"), ruta("sitio/404.html")),
    },
  ],
  esbuild: { loader: "jsx", include: /(src|demo)\/.*\.jsx?$/, exclude: [] },
  css: delEquipo.css,
  optimizeDeps: delEquipo.optimizeDeps,
  build: { outDir: "sitio" },
});
