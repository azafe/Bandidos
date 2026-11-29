// Módulos que el super admin prende o apaga por local (tenants.enabled_modules).
// El backend bloquea las rutas de los módulos autocontenidos (ver
// src/modules.js del backend); acá se ocultan del menú y de las pantallas.
export const MODULES = [
  { id: "dashboard", label: "Dashboard" },
  { id: "agenda", label: "Agenda" },
  { id: "services", label: "Servicios" },
  { id: "customers", label: "Clientes" },
  { id: "pets", label: "Mascotas" },
  { id: "expenses", label: "Gastos (Diarios y Fijos)" },
  { id: "employees", label: "Estilistas" },
  { id: "suppliers", label: "Proveedores" },
  { id: "catalog", label: "Catálogos" },
  { id: "petshop", label: "PetShop y tienda online" },
  { id: "comunicaciones", label: "Comunicaciones" },
  { id: "traslados", label: "Traslados (Bandimóviles)" },
  { id: "inversores", label: "Inversores y nueva sucursal" },
];

// Traslados e Inversores son circuitos de Bandidos: un local nuevo arranca sin ellos.
export const NEW_TENANT_MODULES = Object.fromEntries(
  MODULES.map((m) => [m.id, m.id !== "traslados" && m.id !== "inversores"])
);

// Sin dato cuenta como prendido, así los locales viejos no pierden nada.
export function isModuleEnabled(user, mod) {
  if (user?.role === "super_admin") return true;
  if (!user?.enabled_modules) return true;
  return user.enabled_modules[mod] !== false;
}
