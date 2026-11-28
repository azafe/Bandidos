import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import BandimovilesHoyPage from "./BandimovilesHoyPage";
import MisTrasladosPage from "./MisTrasladosPage";
import TrasladosDiaPage from "./TrasladosDiaPage";
import "../../styles/bandimoviles-inicio.css";

// Los choferes ven solo «Mis traslados», en cualquiera de las dos direcciones.
export function BandimovilesIndex() {
  const { user } = useAuth();
  return user?.chofer_id ? <MisTrasladosPage /> : <BandimovilesHoyPage />;
}
export function BandimovilesRutas() {
  const { user } = useAuth();
  return user?.chofer_id ? <MisTrasladosPage /> : <TrasladosDiaPage />;
}

export default function BandimovilesLayout() {
  const { user } = useAuth();
  if (user?.chofer_id) return <Outlet />;
  return <div className="bandi-section">
    <div className="bandi-section__nav">
      <nav aria-label="Secciones de Bandimóviles">
        <NavLink to="/traslados" end>Hoy</NavLink>
        <NavLink to="/traslados/dia">Rutas por chofer</NavLink>
        {user?.role === "admin" && <>
          <NavLink to="/traslados/rendiciones">Cuentas con choferes</NavLink>
          <NavLink to="/traslados/resultados">Resultados</NavLink>
          <NavLink to="/traslados/configuracion">Configuración</NavLink>
        </>}
      </nav>
    </div>
    <Outlet />
  </div>;
}
