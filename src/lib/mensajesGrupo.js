// Textos listos para pegar en el grupo de WhatsApp del equipo.
// Usan el formato de WhatsApp (*negrita*, _cursiva_) y no inventan datos:
// lo que falta se dice que falta.

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function partesFecha(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { dia: DIAS[weekday], fecha: `${d}/${m}` };
}

function sumarDia(iso, dias) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

// «jueves 13/11», con «hoy» o «mañana» adelante cuando corresponde.
export function etiquetaDiaGrupo(iso, hoyISO) {
  const { dia, fecha } = partesFecha(iso);
  const prefijo = iso === hoyISO ? "Hoy " : hoyISO && iso === sumarDia(hoyISO, 1) ? "Mañana " : "";
  return `${prefijo}${dia} ${fecha}`;
}

const limpio = (v) => String(v ?? "").trim();
const capitalizar = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// «09:30:00» → «09:30»; lo que no es una hora queda vacío.
const hhmmGrupo = (v) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
};

// «09hs», «12:30hs»: como lo escribe recepción en el grupo.
export function horaGrupo(v) {
  const h = hhmmGrupo(v);
  if (!h) return "";
  const [hh, mm] = h.split(":");
  return `${hh}${mm === "00" ? "" : `:${mm}`}hs`;
}

function plataGrupo(v) {
  const n = Number(v);
  return Number.isFinite(n) ? `$${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}` : "";
}

// Los tramos de un mismo traslado (buscar y llevar) van en un solo bloque.
function claveViaje(t) {
  if (t.solicitud_id != null) return `s${t.solicitud_id}`;
  if (t.turno_id != null) return `t${t.turno_id}`;
  if (!limpio(t.pet_name)) return `i${t.id ?? Math.random()}`;
  return `p${limpio(t.pet_name).toLowerCase()}|${limpio(t.owner_phone)}`;
}

export function viajesParaGrupo(tramos) {
  const viajes = new Map();
  for (const t of tramos || []) {
    const key = claveViaje(t);
    if (!viajes.has(key)) viajes.set(key, { ...t, tramos: [] });
    viajes.get(key).tramos.push(t);
  }
  return [...viajes.values()].map((v) => {
    const busqueda = v.tramos.find((t) => t.tipo === "busqueda");
    const entrega = v.tramos.find((t) => t.tipo === "entrega");
    // La hora del turno manda (si ese día se lo busca); si no, la de buscar o la de llevar.
    const hora = (busqueda && hhmmGrupo(v.turno_hora)) ||hhmmGrupo(busqueda?.hora_programada) || hhmmGrupo(entrega?.hora_programada);
    return {
      ...v,
      busqueda,
      entrega,
      principal: busqueda || entrega || v.tramos[0],
      hora,
      terminado: v.tramos.every((t) => t.estado === "entregado"),
    };
  });
}

function lineaTipo(v) {
  const otraHora = (t) => {
    const h = hhmmGrupo(t?.hora_programada);
    return h && h !== v.hora ? ` ${horaGrupo(h)}` : "";
  };
  if (v.busqueda && v.entrega) return `buscar${otraHora(v.busqueda)} y llevar a casa${otraHora(v.entrega)}`;
  if (v.busqueda) return `solo buscar${otraHora(v.busqueda)}`;
  return `devolver a su casa${otraHora(v.entrega)}`;
}

function marcaEstado(v) {
  if (v.terminado) return " ✅";
  if (v.busqueda?.estado === "entregado") return " · ✅ ya en el local";
  if (v.tramos.some((t) => t.estado === "retirado")) return " · 🚗 a bordo";
  return "";
}

function textoPrecio(v) {
  if (v.bonificado) return "sin cargo";
  const medio = limpio(typeof v.cobro?.medio === "string" ? v.cobro.medio : v.cobro?.medio?.name).toLowerCase();
  const cobrado = v.cobro ? ` (cobrado${medio ? ` ${medio}` : ""})` : "";
  if (v.precio_total == null || v.precio_total === "") {
    return v.cobro?.monto != null ? `${plataGrupo(v.cobro.monto)}${cobrado}` : "⚠️ falta precio";
  }
  return `${plataGrupo(v.precio_total)}${cobrado}`;
}

function bloqueViaje(v) {
  const direccion = limpio(v.principal.direccion) || limpio(v.entrega?.direccion);
  const otraDireccion = v.busqueda && v.entrega && limpio(v.entrega.direccion) && limpio(v.entrega.direccion) !== limpio(v.busqueda.direccion)
    ? limpio(v.entrega.direccion) : "";
  const dueno = [limpio(v.owner_name) || "Sin registrar", limpio(v.owner_phone)].filter(Boolean).join(" · ");
  const lineas = [
    `*Turno: ${v.hora ? horaGrupo(v.hora) : "sin horario"}* · ${lineaTipo(v)}${marcaEstado(v)}`,
    `Dirección: ${direccion || "⚠️ falta cargar"} · ${textoPrecio(v)}`,
  ];
  if (otraDireccion) lineas.push(`Devolver en: ${otraDireccion}`);
  lineas.push(`Dueño: ${dueno}`, `Bandido: ${(limpio(v.pet_name) || "Sin nombre").toUpperCase()}`);
  if (v.busqueda && v.entrega && (v.busqueda.chofer_id || null) !== (v.entrega.chofer_id || null)) {
    lineas.push(`Busca: ${limpio(v.busqueda.chofer_nombre) || "sin chofer"} · Lleva: ${limpio(v.entrega.chofer_nombre) || "sin chofer"}`);
  }
  const notas = [...new Set([limpio(v.viaje_notas), ...v.tramos.map((t) => limpio(t.notas))].filter(Boolean))];
  if (notas.length) lineas.push(`Nota: ${notas.join(" · ")}`);
  return lineas.join("\n");
}

// Lista de traslados del día para el grupo, con el formato que usa recepción:
// un bloque por mascota (buscar y llevar juntos), agrupado por chofer y
// ordenado por hora. Los cancelados no se incluyen. Con `soloPendientes`
// quedan afuera los viajes ya terminados («TRASLADOS QUE QUEDAN»).
export function textoTrasladosDia(fechaISO, tramos, { soloPendientes = false } = {}) {
  const dia = capitalizar(etiquetaDiaGrupo(fechaISO)).toUpperCase();
  const titulo = `*TRASLADOS ${soloPendientes ? "QUE QUEDAN " : ""}${dia}*`;
  const operativos = (tramos || []).filter((t) => t.estado !== "cancelado");
  const viajes = viajesParaGrupo(operativos).filter((v) => !soloPendientes || !v.terminado);
  if (!viajes.length) {
    return `${titulo}\n\n${soloPendientes && operativos.length ? "Ya se hicieron todos los traslados del día. 🙌" : "No hay traslados agendados."}`;
  }
  const grupos = new Map();
  for (const v of viajes) {
    const p = v.principal;
    const key = `${p.chofer_id || "-"}/${p.vehiculo_id || "-"}`;
    if (!grupos.has(key)) grupos.set(key, { sinChofer: !p.chofer_id, chofer: limpio(p.chofer_nombre) || "Sin chofer asignado", movil: limpio(p.vehiculo_nombre), items: [] });
    grupos.get(key).items.push(v);
  }
  const bloques = [...grupos.values()]
    .sort((a, b) => a.sinChofer - b.sinChofer || a.chofer.localeCompare(b.chofer))
    .map((g) => {
      const items = [...g.items].sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
      return [`🚗 *${g.chofer}*${g.movil ? ` · ${g.movil}` : ""}`, ...items.map(bloqueViaje)].join("\n\n");
    });
  return [titulo, ...bloques].join("\n\n");
}

// Horarios libres de uno o más días, como los devuelve la disponibilidad de
// la web de reservas: [{ date, status, slots: ["09:00", ...] }].
export function textoHorariosLibres(dias, { hoyISO, servicio, link } = {}) {
  const lineas = [`*Horarios libres*${limpio(servicio) ? ` · ${limpio(servicio)}` : ""}`, ""];
  for (const d of dias || []) {
    const etiqueta = capitalizar(etiquetaDiaGrupo(d.date, hoyISO));
    const slots = d.slots || [];
    const detalle = slots.length ? slots.join(" · ") : d.status === "closed" ? "Cerrado" : "Sin lugar";
    lineas.push(`*${etiqueta}:* ${detalle}`);
  }
  if (!(dias || []).length) lineas.push("No hay días disponibles para mostrar.");
  if (limpio(link)) lineas.push("", `Reservá acá 👉 ${limpio(link)}`);
  return lineas.join("\n");
}
