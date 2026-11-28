// src/components/tienda/ProductArt.jsx
// Foto del producto (la que se sube desde el PetShop) o, si no tiene, un
// dibujo simple con el gradiente de marca, elegido por el nombre
// (src/lib/tienda/arte.js).
import { artePara, colorPara } from "../../lib/tienda/arte";

const INK = "#2b2140";

function Label({ x, y, w, h }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill="#fff" opacity="0.95" />
      <path d={`M${x + w / 2 - 6} ${y + h / 2 + 2}c0-3 2.5-5 6-5s6 2 6 5-2.5 3-6 3-6 0-6-3z`} fill="url(#tn-grad)" />
      <circle cx={x + w / 2 - 6} cy={y + h / 2 - 5} r="2" fill="url(#tn-grad)" />
      <circle cx={x + w / 2} cy={y + h / 2 - 8} r="2" fill="url(#tn-grad)" />
      <circle cx={x + w / 2 + 6} cy={y + h / 2 - 5} r="2" fill="url(#tn-grad)" />
    </g>
  );
}

const SHAPES = {
  bottle: (
    <>
      <rect x="52" y="18" width="16" height="12" rx="3" fill={INK} />
      <rect x="40" y="28" width="40" height="66" rx="12" fill="url(#tn-grad)" />
      <Label x={46} y={48} w={28} h={26} />
    </>
  ),
  spray: (
    <>
      <path d="M50 16h16v8h8v6H50z" fill={INK} />
      <rect x="54" y="30" width="10" height="8" fill={INK} />
      <rect x="42" y="38" width="36" height="56" rx="10" fill="url(#tn-grad)" />
      <Label x={47} y={52} w={26} h={24} />
      <circle cx="84" cy="20" r="2" fill={INK} opacity=".35" />
      <circle cx="90" cy="14" r="1.6" fill={INK} opacity=".25" />
      <circle cx="90" cy="25" r="1.6" fill={INK} opacity=".25" />
    </>
  ),
  jar: (
    <>
      <rect x="36" y="42" width="48" height="12" rx="4" fill={INK} />
      <rect x="34" y="52" width="52" height="40" rx="10" fill="url(#tn-grad)" />
      <Label x={46} y={60} w={28} h={24} />
    </>
  ),
  wipes: (
    <>
      <rect x="26" y="44" width="68" height="44" rx="12" fill="url(#tn-grad)" />
      <rect x="44" y="40" width="32" height="10" rx="5" fill={INK} />
      <path d="M50 40c4-10 16-10 20 0" fill="#fff" stroke={INK} strokeWidth="2" />
      <Label x={46} y={56} w={28} h={24} />
    </>
  ),
  brush: (
    <>
      <rect x="34" y="22" width="52" height="38" rx="10" fill="url(#tn-grad)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${42 + i * 9} 30v22`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 4" />
      ))}
      <rect x="54" y="58" width="12" height="38" rx="6" fill={INK} />
    </>
  ),
  comb: (
    <>
      <rect x="22" y="36" width="76" height="14" rx="5" fill="url(#tn-grad)" />
      {Array.from({ length: 13 }, (_, i) => (
        <rect key={i} x={25 + i * 5.6} y="48" width="2.6" height={i < 6 ? 30 : 24} rx="1.3" fill={INK} />
      ))}
    </>
  ),
  nails: (
    <>
      <path d="M40 30c10-6 22-2 26 10l4 14-10 4-6-12c-2-4-8-6-14-4z" fill="url(#tn-grad)" />
      <path d="M58 56l-18 30a7 7 0 0 0 12 6l16-30z" fill={INK} />
      <path d="M68 52l22 26a7 7 0 0 1-10 9L62 62z" fill={INK} opacity=".8" />
      <circle cx="64" cy="57" r="4" fill="#fff" />
    </>
  ),
  scissors: (
    <>
      <path d="M62 54L96 20" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M58 54L90 14" stroke="url(#tn-grad)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="44" cy="74" r="12" fill="none" stroke="url(#tn-grad)" strokeWidth="6" />
      <circle cx="68" cy="82" r="12" fill="none" stroke={INK} strokeWidth="6" />
      <path d="M50 64l10-10M62 72l2-14" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <circle cx="60" cy="56" r="3" fill="#fff" />
    </>
  ),
  clipper: (
    <>
      <rect x="44" y="30" width="32" height="64" rx="15" fill="url(#tn-grad)" />
      <rect x="46" y="18" width="28" height="14" rx="3" fill={INK} />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={48 + i * 5.2} y="12" width="3" height="8" fill={INK} />
      ))}
      <rect x="55" y="50" width="10" height="16" rx="5" fill="#fff" />
    </>
  ),
  dryer: (
    <>
      <rect x="22" y="34" width="56" height="34" rx="17" fill="url(#tn-grad)" />
      <rect x="76" y="40" width="22" height="22" rx="6" fill={INK} />
      <rect x="38" y="64" width="14" height="30" rx="6" fill={INK} />
      <circle cx="40" cy="51" r="8" fill="#fff" opacity=".9" />
      <path d="M102 44h8M102 51h12M102 58h8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity=".35" />
    </>
  ),
  bandana: (
    <>
      <path d="M18 36h84L60 92z" fill="url(#tn-grad)" />
      <path d="M18 36h84" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {[[42, 50], [60, 48], [78, 50], [52, 64], [68, 64], [60, 78]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#fff" opacity=".9" />
      ))}
    </>
  ),
  gift: (
    <>
      <rect x="28" y="46" width="64" height="46" rx="8" fill="url(#tn-grad)" />
      <rect x="24" y="36" width="72" height="14" rx="5" fill={INK} />
      <rect x="56" y="36" width="8" height="56" fill="#fff" opacity=".9" />
      <path d="M60 36c-6-14-22-12-18-2 2 4 10 2 18 2zM60 36c6-14 22-12 18-2-2 4-10 2-18 2z" fill="none" stroke={INK} strokeWidth="4" />
    </>
  ),
  box: (
    <>
      <path d="M24 44l36-14 36 14v38l-36 14-36-14z" fill="url(#tn-grad)" />
      <path d="M24 44l36 14 36-14M60 58v38" stroke={INK} strokeWidth="3" fill="none" />
      <path d="M42 37l36 14v12" stroke="#fff" strokeWidth="5" fill="none" opacity=".85" />
    </>
  ),
  sharpen: (
    <>
      <rect x="20" y="70" width="80" height="16" rx="5" fill={INK} />
      <path d="M36 66L88 22" stroke="url(#tn-grad)" strokeWidth="8" strokeLinecap="round" />
      <path d="M40 30l4 8M30 40l8 3M48 22l1 8" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".5" />
    </>
  ),
  school: (
    <>
      <path d="M14 46l46-20 46 20-46 20z" fill="url(#tn-grad)" />
      <path d="M34 56v18c0 8 52 8 52 0V56l-26 11z" fill={INK} />
      <path d="M98 50v24" stroke={INK} strokeWidth="3" />
      <circle cx="98" cy="77" r="4" fill="url(#tn-grad)" />
    </>
  ),
};

export default function ProductArt({ product }) {
  if (product.photo_url) {
    return <img className="tn-art tn-art--photo" src={product.photo_url} alt="" loading="lazy" />;
  }
  return (
    <div className="tn-art" style={{ background: colorPara(product.name) }} aria-hidden="true">
      <svg viewBox="0 0 120 110" width="100%" height="100%">
        <defs>
          <linearGradient id="tn-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff4fa8" />
            <stop offset="1" stopColor="#8356ff" />
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="100" rx="38" ry="5" fill={INK} opacity=".08" />
        {SHAPES[artePara(product.name, product.category ?? "")] || SHAPES.box}
      </svg>
    </div>
  );
}
