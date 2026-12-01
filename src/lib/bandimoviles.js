// Bandimóviles 2.0: reglas de la pantalla «Hoy» y de «Mis traslados».
// Funciones puras para poder probarlas sin navegador.

export const NOMBRE_TRAMO = { busqueda: "Buscar", entrega: "Llevar a casa" };

export const hhmm = (v) => (v ? String(v).slice(0, 5) : "");

export function faltantes(tramo) {
  return [!tramo.direccion?.trim() && "dirección", !tramo.chofer_id && "chofer", !tramo.vehiculo_id && "móvil"].filter(Boolean);
}

// Dos toques por tramo: «a bordo» y «listo». «En camino» se muestra igual que
// pendiente; el servidor admite avanzar varios pasos de una vez.
export function siguientePaso(tramo, petName = "") {
  const pet = String(petName || "").trim() || "la mascota";
  const busqueda = tramo.tipo === "busqueda";
  if (tramo.estado === "pendiente" || tramo.estado === "en_camino") {
    return { estado: "retirado", label: busqueda ? `Ya tengo a ${pet}` : `Salí con ${pet}` };
  }
  if (tramo.estado === "retirado") {
    return { estado: "entregado", label: busqueda ? "Llegó al local" : `Entregué a ${pet}` };
  }
  return null;
}

export function estadoTramo(tramo) {
  if (tramo.estado === "entregado") return { texto: tramo.tipo === "busqueda" ? "En el local" : "Entregada", tono: "ok" };
  if (tramo.estado === "retirado") return { texto: "A bordo", tono: "activo" };
  if (tramo.estado === "en_camino") return { texto: "En camino", tono: "activo" };
  if (faltantes(tramo).length) return { texto: "Sin asignar", tono: "warn" };
  return { texto: "Por salir", tono: "" };
}

export function viajeTerminado(viaje) {
  return viaje.tramos.length > 0 && viaje.tramos.every((t) => t.estado === "entregado");
}

export function necesitaCobro(viaje) {
  return !viaje.cobro && !viaje.bonificado;
}

export function etiquetaPrecio(viaje) {
  if (viaje.bonificado) return "Sin cargo";
  if (viaje.precio_total == null) return "Sin precio";
  return plata(viaje.precio_total);
}

export function plata(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return `$${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

// Tramos que se ven el día elegido (un viaje puede tener la entrega otro día).
export function tramosDelDia(viaje, fecha) {
  return viaje.tramos.filter((t) => String(t.fecha_programada).slice(0, 10) === fecha);
}

export function resumenTablero(viajes, porCobrar, fecha) {
  const tramos = viajes.flatMap((v) => tramosDelDia(v, fecha));
  const pendientesCobro = porCobrar.filter((v) => v.precio_total != null);
  return {
    viajes: viajes.length,
    tramos: tramos.length,
    sinAsignar: tramos.filter((t) => t.estado !== "entregado" && faltantes(t).length > 0).length,
    enCurso: tramos.filter((t) => t.estado === "en_camino" || t.estado === "retirado").length,
    listos: tramos.filter((t) => t.estado === "entregado").length,
    porCobrar: porCobrar.length,
    montoPorCobrar: pendientesCobro.reduce((a, v) => a + Number(v.precio_total), 0),
    sinPrecio: porCobrar.length - pendientesCobro.length,
  };
}

// Si el chofer ya maneja un móvil ese día, se usa ese; si hay un único móvil
// activo, también. Si no se puede saber, queda para elegir.
export function movilSugerido(choferId, viajes, vehiculos) {
  if (!choferId) return null;
  const usados = viajes.flatMap((v) => v.tramos).filter((t) => t.chofer_id === choferId && t.vehiculo_id).map((t) => t.vehiculo_id);
  const distintos = [...new Set(usados)];
  if (distintos.length === 1) return distintos[0];
  const activos = vehiculos.filter((v) => v.activo);
  return activos.length === 1 ? activos[0].id : null;
}

export function tramosSinChofer(viajes, fecha) {
  return viajes.flatMap((v) => tramosDelDia(v, fecha)).filter((t) => t.estado !== "entregado" && !t.chofer_id);
}

// Para el texto del grupo de WhatsApp: tramos con los datos de la mascota.
export function tramosParaGrupo(viajes, fecha) {
  return viajes.flatMap((v) => tramosDelDia(v, fecha).map((t) => ({
    ...t,
    solicitud_id: v.id,
    turno_id: v.turno_id,
    turno_hora: v.turno_hora,
    pet_name: v.pet_name,
    owner_name: v.owner_name,
    owner_phone: v.owner_phone,
    precio_total: v.precio_total,
    bonificado: v.bonificado,
    cobro: v.cobro,
    viaje_notas: v.notas,
  })))
    .sort((a, b) => String(a.chofer_nombre || "~").localeCompare(String(b.chofer_nombre || "~"))
      || (a.orden_ruta ?? 999) - (b.orden_ruta ?? 999)
      || hhmm(a.hora_programada || "99").localeCompare(hhmm(b.hora_programada || "99")));
}

// Payload completo para PUT /v2/traslado-solicitudes/:id (al cambiar el precio).
export function solicitudDesdeViaje(viaje, { precio, bonificado }) {
  return {
    precio_total: bonificado ? 0 : precio == null || precio === "" ? null : Number(precio),
    bonificado: !!bonificado,
    notas: viaje.notas || null,
    tramos: viaje.tramos.map((t) => ({
      tipo: t.tipo,
      chofer_id: t.chofer_id || null,
      vehiculo_id: t.vehiculo_id || null,
      zona_id: t.zona_id || null,
      direccion: t.direccion || null,
      fecha_programada: String(t.fecha_programada).slice(0, 10),
      hora_programada: hhmm(t.hora_programada) || null,
      estado: t.estado,
      notas: t.notas || null,
    })),
  };
}

// Orden de «Mis traslados»: primero lo que está en curso, después lo que falta
// (por orden de ruta y hora) y al final lo terminado.
export function ordenChofer(items) {
  const peso = (t) => (t.estado === "retirado" || t.estado === "en_camino" ? 0 : t.estado === "pendiente" ? 1 : 2);
  return [...items].sort((a, b) => peso(a) - peso(b)
    || (a.orden_ruta ?? 999) - (b.orden_ruta ?? 999)
    || hhmm(a.hora_programada || "99").localeCompare(hhmm(b.hora_programada || "99")));
}

// Cuentas con choferes y socios en una frase: suma lo confirmado y lo nuevo
// del período (si se puede calcular). Positivo: la persona entrega al local.
export function cuentaEnPalabras(p) {
  const confirmado = Number(p.saldo_confirmado_pendiente) || 0;
  const nuevo = p.saldo_por_confirmar == null ? null : Number(p.saldo_por_confirmar) || 0;
  const total = confirmado + (nuevo ?? 0);
  const redondo = Math.round(total * 100) / 100;
  const texto = redondo > 0 ? `${p.name} tiene que entregar ${plata(redondo)} al local`
    : redondo < 0 ? `El local le debe ${plata(-redondo)} a ${p.name}`
      : nuevo == null ? `Faltan datos para saber la cuenta de ${p.name}` : `${p.name} está al día`;
  return { total: redondo, texto, incompleto: nuevo == null, sinConfirmar: nuevo != null && nuevo !== 0 };
}

// Tramos de un traslado nuevo cargado desde la Planilla: qué necesita, horas
// opcionales y, si ya se sabe, quién maneja y con qué móvil (vale para ambos).
export function tramosNuevos({ tipo = "ambos", direccion = "", horaBusqueda = "", horaEntrega = "", choferId = null, vehiculoId = null }) {
  const tipos = tipo === "ambos" ? ["busqueda", "entrega"] : [tipo];
  return tipos.map((t) => ({
    tipo: t,
    chofer_id: choferId || null,
    vehiculo_id: vehiculoId || null,
    zona_id: null,
    direccion: String(direccion).trim(),
    fecha_programada: "",
    hora_programada: (t === "busqueda" ? horaBusqueda : horaEntrega) || "",
    estado: "pendiente",
    notas: "",
  }));
}

// Mensajes para el cliente según el momento del viaje. Se abren en WhatsApp
// para revisarlos y enviarlos; nunca se mandan solos.
const primerNombre = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const saludo = (owner) => `Hola${primerNombre(owner) ? ` ${primerNombre(owner)}` : ""}! 🐾`;

export function mensajesCliente({ tipo, estado, owner_name, pet_name }) {
  const pet = String(pet_name || "").trim() || "tu mascota";
  const hola = saludo(owner_name);
  if (tipo === "busqueda") {
    if (estado === "pendiente" || estado === "en_camino") return [
      { id: "camino", label: "Voy en camino", texto: `${hola} Soy del Bandimóvil, ya vamos en camino a buscar a ${pet}. Llegamos en unos 15 minutos.` },
      { id: "llegue", label: "Llegué", texto: `${hola} Llegamos a buscar a ${pet}, estamos en la puerta.` },
    ];
    if (estado === "retirado") return [
      { id: "abordo", label: "Ya la tengo", texto: `${hola} ${pet} ya está con nosotros en el Bandimóvil, rumbo a la peluquería. Te avisamos cuando esté lista.` },
    ];
    return [];
  }
  if (estado === "pendiente" || estado === "en_camino") return [
    { id: "lista", label: "Está lista", texto: `${hola} ${pet} ya está lista y en un rato sale para tu casa en el Bandimóvil.` },
  ];
  if (estado === "retirado") return [
    { id: "camino", label: "Vamos para allá", texto: `${hola} Salimos con ${pet} para tu casa. Llegamos en unos 15 minutos.` },
    { id: "llegue", label: "Llegué", texto: `${hola} Llegamos con ${pet}, estamos en la puerta.` },
  ];
  return [];
}

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
function cuandoEs(fecha, hoyISO) {
  const [y, m, d] = String(fecha).slice(0, 10).split("-").map(Number);
  const dia = DIAS_SEMANA[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const [hy, hm, hd] = String(hoyISO).split("-").map(Number);
  const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(hy, hm - 1, hd)) / 86400000);
  return diff === 0 ? "hoy" : diff === 1 ? `mañana ${dia}` : `el ${dia} ${d}/${m}`;
}

// Recordatorio para confirmar el traslado con el cliente (el día anterior).
export function recordatorioCliente(viaje, hoyISO) {
  const pet = String(viaje.pet_name || "").trim() || "tu mascota";
  const partes = viaje.tramos.filter((t) => t.estado !== "cancelado").map((t) => {
    const cuando = cuandoEs(t.fecha_programada, hoyISO);
    const hora = hhmm(t.hora_programada);
    const accion = t.tipo === "busqueda" ? `pasamos a buscar a ${pet}` : `te llevamos a ${pet} de vuelta`;
    return `${cuando} ${accion}${hora ? ` a las ${hora}` : ""}${t.direccion ? ` (${t.direccion})` : ""}`;
  });
  if (!partes.length) return "";
  const texto = partes.length === 2 && partes[0].split(" ")[0] === partes[1].split(" ")[0]
    ? `${partes[0]} y ${partes[1].replace(/^(hoy|mañana \S+|el \S+ \S+) /, "")}`
    : partes.join(", y ");
  return `${saludo(viaje.owner_name)} Te recordamos que ${texto}. ¿Nos confirmás? 🚐`;
}
