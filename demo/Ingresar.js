// Ocupa el lugar de la pantalla Ingresar del equipo, que manda al formulario de Keycloak. En la demo
// no hay clave: el formulario se ve, pero deshabilitado, y se entra desde "Ver como", en el cartel.
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../equipo/packages/frontend/src/contexto/index.js";
import { Button, Field, Heading, Text } from "../equipo/packages/frontend/src/atomos/index.js";
import sh from "../equipo/packages/frontend/src/plantillas/disposicion.module.css";

export default function Ingresar() {
  const { authenticated } = useAuth();
  const [params] = useSearchParams();

  // Con sesión, igual que en el sitio: ComprobarPerfil reparte a cada quien.
  if (authenticated) return <Navigate to={`/comprobar-perfil?${params}`} replace />;

  return (
    <div className={`container ${sh.page} demo-ingresar`}>
      <Heading level={1}>Ingresar</Heading>
      <Text id="demo-ingresar-pista">
        En la demo no se entra con usuario y contraseña. Para ver las pantallas internas, elegí{" "}
        <strong>Colaboradora</strong>, <strong>Organización</strong> o <strong>Administración</strong> en
        el menú <strong>Ver como</strong>, arriba de todo. Con <strong>Cuenta nueva</strong> se recorre
        el registro.
      </Text>
      <form aria-describedby="demo-ingresar-pista">
        <Field label="Usuario" autoComplete="off" disabled />
        <Field label="Contraseña" type="password" autoComplete="off" disabled />
        <Button disabled>Ingresar</Button>
      </form>
    </div>
  );
}
