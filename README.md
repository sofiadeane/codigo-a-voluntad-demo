# Código a Voluntad: demo navegable

El sitio de [Código a Voluntad](https://github.com/FMartineezz/Tp-dds-CodigoAVoluntad) con datos
inventados, para recorrerlo sin instalar nada ni crear una cuenta. Es un trabajo grupal de Desarrollo
de Software (UTN); este repositorio solo arma la demo.

## Cómo funciona

GitHub Pages solo entrega archivos: no puede correr el servidor, la base de datos ni el servicio de
ingreso. La demo usa el front del equipo, sin modificarlo, y reemplaza lo que falta:

| En el proyecto | En la demo |
| --- | --- |
| Servidor y base de datos | `demo/backend.js`: contesta los mismos pedidos, con las mismas reglas |
| Ingreso con Keycloak | `demo/keycloak.js` y `demo/Ingresar.js`: la cuenta se elige en "Ver como", arriba de todo |
| Captcha | `demo/captcha.js`: se saltea |
| Fotos guardadas en la base | `demo/fotos/`: un archivo por foto |

`demo/conexion.js` desvía los pedidos del front hacia `demo/backend.js`. `demo/cartel.js` es el cartel
de arriba, que permite cambiar de cuenta. `vite.config.js` junta todo.

Los permisos son los del sitio: quien mira como visitante y abre una pantalla interna va al ingreso.
"Cuenta nueva" entra sin perfil, para recorrer el registro.

Lo que se cambia queda en la pestaña del navegador: se borra al cerrarla o con "Reiniciar".

**Límites.** No se pueden subir fotos nuevas, y nadie más ve lo que hacés.

## Los datos

`demo/datos.json` y `demo/fotos/` salen de los datos de ejemplo del equipo, con sus mismos nombres,
fotos y logos, que son de fantasía o de uso público. `volcar-datos.mjs` los copia y solo reemplaza
direcciones web, correos y teléfonos, para que ningún enlace lleve a la cuenta de alguien ajeno. Las
fechas se corren solas para que la actividad siempre parezca reciente.

## Armarla en tu computadora

Hace falta Node 22.

```bash
git clone https://github.com/FMartineezz/Tp-dds-CodigoAVoluntad equipo
git -C equipo checkout 8094dc246d61bcc66cd5fdb59f1883d46a9ed6b6
npm --prefix equipo ci
ln -s equipo/node_modules node_modules
npm run build
npx vite preview
```

La demo queda en <http://localhost:4173/codigo-a-voluntad-demo/>.

## Publicarla

Cada cambio en `main` la arma y la publica (`.github/workflows/publicar.yml`). Para mostrar una
versión más nueva del proyecto, se cambia el `ref` de ese archivo.
