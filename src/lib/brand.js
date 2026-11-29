// Marca del último local que abrió sesión en este dispositivo. La pantalla de
// carga aparece antes de saber quién es el usuario, así que usa este dato
// guardado para no mostrarle a un local el logo de otro.
import bandidosLogo from "../assets/bandidos-logo.jpg";

const KEY = "pelucan:ultima-marca";

// Bandidos no tiene logo_url cargado en la base: su logo viene con la app.
// Ningún otro local debe heredarlo; sin logo propio usan la huellita.
const BANDIDOS_TENANT_ID = "00000000-0000-0000-0000-000000000001";

export function tenantLogo(user) {
  if (user?.tenant_logo) return user.tenant_logo;
  return user?.tenant_id === BANDIDOS_TENANT_ID ? bandidosLogo : null;
}

export function rememberBrand(user) {
  if (!user?.tenant_name) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ name: user.tenant_name, logo: tenantLogo(user) }));
  } catch {
    // Sin almacenamiento la pantalla de carga usa la marca genérica.
  }
}

export function lastBrand() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "null");
    return data && typeof data.name === "string" ? data : null;
  } catch {
    return null;
  }
}
