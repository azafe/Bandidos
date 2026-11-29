// src/components/navigation/Sidebar.jsx
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  subscribeToPush,
  unsubscribeFromPush,
  getSubscriptionStatus,
} from "../../services/pushNotifications.js";
import { todayISO } from "../../utils/dates";
import { useChatInbox } from "../../context/ChatContext";
import { showApiError } from "../../utils/errorDialog";
import { isModuleEnabled } from "../../lib/modules";
import { tenantLogo } from "../../lib/brand";

export default function Sidebar({ isOpen = true, onNavigate }) {
  const { user, logout } = useAuth();
  const { unread } = useChatInbox();
  const showBackofficeLinks = user?.role === "admin" || user?.role === "super_admin";
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const pushSupported = "serviceWorker" in navigator && "PushManager" in window;

  useEffect(() => {
    if (!pushSupported) return;
    getSubscriptionStatus().then(setPushEnabled).catch(() => setPushEnabled(false));
  }, [pushSupported]);

  async function handlePushToggle() {
    setPushLoading(true);
    try {
      if (pushEnabled) {
        await unsubscribeFromPush();
        setPushEnabled(false);
      } else {
        await subscribeToPush();
        setPushEnabled(true);
      }
    } catch (err) {
      showApiError(err, "Error al configurar notificaciones.");
    } finally {
      setPushLoading(false);
    }
  }
  
  // Branding dinámico
  const brandName = user?.tenant_name || "Pelucann";
  const brandLogo = tenantLogo(user);
  const brandSubtitle = user?.role === "super_admin" ? "SaaS Admin" : "Peluquería Canina";

  const handleNavigate = () => {
    if (onNavigate) onNavigate();
  };

  const makeClassName = (isActive) =>
    "sidebar__nav-link" + (isActive ? " sidebar__nav-link--active" : "");

  const isEnabled = (mod) => isModuleEnabled(user, mod);

  return (
    <aside className={`sidebar ${isOpen ? "sidebar--open" : ""}`}>
      <div className="sidebar__brand">
        <div className="sidebar__logo-circle">
          {brandLogo ? (
            <img
              src={brandLogo}
              alt={`${brandName} Logo`}
              className="sidebar__logo-img"
            />
          ) : (
            <span className="sidebar__logo-img sidebar__logo-img--generic" role="img" aria-label={brandName}>🐾</span>
          )}
        </div>
        <div className="sidebar__brand-text">
          <span className="sidebar__brand-title">{brandName}</span>
          <span className="sidebar__brand-subtitle">{brandSubtitle}</span>
          {user?.role === "staff" && (
            <span className="sidebar__brand-role">staff</span>
          )}
          {user?.role === "admin" && (
            <span className="sidebar__brand-role sidebar__brand-role--admin">admin</span>
          )}
        </div>
      </div>

      <nav className="sidebar__nav">
        {user?.role !== "super_admin" && <>
          {(user?.employee_id || user?.chofer_id) && <NavLink to="/mi-cuenta" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Mi cuenta</NavLink>}
          <NavLink to="/chat" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Chat del equipo {unread > 0 && <span aria-label={`${unread} mensajes sin leer`}>({unread})</span>}</NavLink>
        </>}
        {user?.chofer_id && isEnabled("traslados") && <NavLink to="/traslados/dia" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Mis traslados</NavLink>}
        {user?.role !== "super_admin" && !user?.chofer_id && !user?.employee_id && (
          <>
            {isEnabled("dashboard") && user?.role !== "staff" && (
              <NavLink
                to="/"
                end
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Inicio
              </NavLink>
            )}

            {isEnabled("inversores") && user?.role === "admin" && (
              <NavLink to="/nueva-sucursal" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Nueva sucursal</NavLink>
            )}

            {isEnabled("inversores") && user?.role === "admin" && (
              <NavLink to="/inversores" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Inversores</NavLink>
            )}

            {isEnabled("agenda") && (
              <NavLink
                to="/agenda"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Agenda
              </NavLink>
            )}

            {isEnabled("traslados") && (isEnabled("agenda") || user?.role === "admin") && (
              <NavLink to="/traslados" className={({ isActive }) => makeClassName(isActive)} onClick={handleNavigate}>Bandimóviles</NavLink>
            )}

            {isEnabled("agenda") && user?.role === "admin" && (
              <NavLink
                to="/reservas-online"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Reservas online
              </NavLink>
            )}

            {isEnabled("comunicaciones") && (
              <NavLink
                to="/comunicaciones"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
                style={{ display: "flex", alignItems: "center" }}
              >
                Comunicaciones
                {(() => {
                  const today = todayISO();
                  const count = Number(localStorage.getItem("bandidos_comunicaciones_count") || 0);
                  const seen = localStorage.getItem("bandidos_comunicaciones_seen");
                  return count > 0 && seen !== today ? (
                    <span style={{
                      background: "#ef4444",
                      color: "white",
                      fontSize: "10px",
                      fontWeight: "600",
                      padding: "2px 6px",
                      borderRadius: "10px",
                      marginLeft: "6px",
                      lineHeight: 1.4,
                    }}>
                      {count}
                    </span>
                  ) : null;
                })()}
              </NavLink>
            )}

            {isEnabled("pets") && (
              <NavLink
                to="/pets"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Mascotas
              </NavLink>
            )}

            {isEnabled("services") && user?.role !== "staff" && (
              <NavLink
                to="/services"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Servicios
              </NavLink>
            )}

            {isEnabled("petshop") && (
              <NavLink
                to="/petshop"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                PetShop
              </NavLink>
            )}

            {isEnabled("expenses") && (
              <>
                <NavLink
                  to="/expenses/daily-incomes"
                  className={({ isActive }) => makeClassName(isActive)}
                  onClick={handleNavigate}
                >
                  Rendición de Caja
                </NavLink>

                <NavLink
                  to="/expenses/daily"
                  className={({ isActive }) => makeClassName(isActive)}
                  onClick={handleNavigate}
                >
                  Gastos Diarios
                </NavLink>

                {user?.role !== "staff" && (
                  <NavLink
                    to="/expenses/fixed"
                    className={({ isActive }) => makeClassName(isActive)}
                    onClick={handleNavigate}
                  >
                    Gastos Fijos
                  </NavLink>
                )}
              </>
            )}

            {isEnabled("catalog") && (
              <NavLink
                to="/catalog/service-types"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Tipos de Servicio
              </NavLink>
            )}

            {isEnabled("suppliers") && user?.role !== "staff" && (
              <NavLink
                to="/suppliers"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Proveedores
              </NavLink>
            )}

            {showBackofficeLinks && (
              <>
                <NavLink
                  to="/catalog/payment-methods"
                  className={({ isActive }) => makeClassName(isActive)}
                  onClick={handleNavigate}
                >
                  Método de Pago
                </NavLink>

                <NavLink
                  to="/catalog/expense-categories"
                  className={({ isActive }) => makeClassName(isActive)}
                  onClick={handleNavigate}
                >
                  Categoría Gastos
                </NavLink>

                {user?.role === "admin" && (
                  <NavLink
                    to="/admin/users"
                    className={({ isActive }) => makeClassName(isActive)}
                    onClick={handleNavigate}
                  >
                    Usuarios
                  </NavLink>
                )}
              </>
            )}

            {isEnabled("employees") && user?.role !== "staff" && (
              <NavLink
                to="/employees"
                className={({ isActive }) => makeClassName(isActive)}
                onClick={handleNavigate}
              >
                Equipo
              </NavLink>
            )}
          </>
        )}

        {user?.role === "super_admin" && (
          <NavLink
            to="/admin/super"
            className={({ isActive }) => makeClassName(isActive)}
            onClick={handleNavigate}
          >
            Super Admin
          </NavLink>
        )}
      </nav>

      <div className="sidebar__nav" style={{ marginTop: "auto" }}>
        {pushSupported && user?.role !== "super_admin" && (
          <button
            type="button"
            className={`sidebar__nav-link sidebar__push-toggle${pushEnabled ? " sidebar__push-toggle--on" : ""}`}
            onClick={handlePushToggle}
            disabled={pushLoading}
          >
            {pushLoading ? "..." : pushEnabled ? "🔔 Notificaciones activas" : "🔕 Activar notificaciones"}
          </button>
        )}
        <button
          type="button"
          className="sidebar__nav-link sidebar__nav-link--logout"
          onClick={() => {
            logout();
            handleNavigate();
          }}
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
