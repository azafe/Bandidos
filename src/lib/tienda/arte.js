// src/lib/tienda/arte.js
// Dibujo de la tarjeta para los productos que todavía no tienen foto: se
// adivina por el nombre (shampoo → frasco, bandana → bandana…) y el color de
// fondo sale fijo del nombre, para que no cambie entre visitas.

const REGLAS = [
  [/perfume|colonia|spray|seco/i, "spray"],
  [/shampoo|champ[uú]|acondicionador|crema de enjuague|limpiador|loci[oó]n/i, "bottle"],
  [/b[aá]lsamo|pomada|crema|jab[oó]n/i, "jar"],
  [/toallit/i, "wipes"],
  [/cepill|carda|slicker/i, "brush"],
  [/peine/i, "comb"],
  [/corta ?u[ñn]as|u[ñn]as/i, "nails"],
  [/tijera/i, "scissors"],
  [/cuchilla|m[aá]quina/i, "clipper"],
  [/soplador|secador/i, "dryer"],
  [/bandana|pa[ñn]uelo|mo[ñn]o|collar|pechera|correa/i, "bandana"],
  [/gift|regalo|voucher/i, "gift"],
  [/afilad/i, "sharpen"],
  [/curso|capacitaci/i, "school"],
];

const COLORES = ["#fce7f3", "#ede9fe", "#e0e7ff", "#fae8ff", "#dcfce7", "#fef3c7", "#e0f2fe", "#ffedd5", "#ecfccb", "#fee2e2"];

export function artePara(nombre = "", categoria = "") {
  const texto = `${nombre} ${categoria}`;
  return REGLAS.find(([re]) => re.test(texto))?.[1] ?? "box";
}

export function colorPara(nombre = "") {
  let h = 0;
  for (const ch of String(nombre)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return COLORES[h % COLORES.length];
}
