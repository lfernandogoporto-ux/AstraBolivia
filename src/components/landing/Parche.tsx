// Insignia de misión para cada rol: nombre arriba, ASTRA Bolivia abajo, símbolo al centro.
type Icono = "estrella" | "brujula" | "caja" | "cohete" | "tablet";

const ICONOS: Record<Icono, React.ReactNode> = {
  estrella: <path d="M100 68 L108.8 89.2 L131.4 90.6 L114 105.2 L119.4 127.4 L100 115.2 L80.6 127.4 L86 105.2 L68.6 90.6 L91.2 89.2 Z" fill="#eaf2ff" />,
  brujula: (
    <>
      <circle cx="100" cy="100" r="26" fill="none" stroke="#eaf2ff" strokeWidth="2.5" opacity="0.5" />
      <path d="M100 66 L107 93 L134 100 L107 107 L100 134 L93 107 L66 100 L93 93 Z" fill="#eaf2ff" />
    </>
  ),
  caja: (
    <g fill="none" stroke="#eaf2ff" strokeWidth="3.5" strokeLinejoin="round">
      <path d="M100 70 L128 85 L128 115 L100 130 L72 115 L72 85 Z" />
      <path d="M72 85 L100 100 L128 85 M100 100 L100 130" />
    </g>
  ),
  cohete: (
    <>
      <path d="M100 64 C113 77 115 97 112 117 L88 117 C85 97 87 77 100 64 Z" fill="#eaf2ff" />
      <path d="M88 103 L77 124 L89 119 Z M112 103 L123 124 L111 119 Z" fill="#eaf2ff" />
      <circle cx="100" cy="91" r="6" fill="#0b1f4b" />
      <path d="M93 121 L100 138 L107 121 Z" fill="#f4e400" />
    </>
  ),
  tablet: (
    <g fill="none" stroke="#eaf2ff" strokeWidth="3.5">
      <rect x="76" y="70" width="48" height="62" rx="7" />
      <path d="M86 84 H114 M86 94 H108 M86 104 H112" strokeLinecap="round" opacity="0.7" />
      <circle cx="100" cy="122" r="2.5" fill="#eaf2ff" stroke="none" />
    </g>
  ),
};

export function Parche({ id, nombre, color, icono }: { id: string; nombre: string; color: string; icono: Icono }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`Insignia de ${nombre}`}>
      <defs>
        <path id={`${id}-arriba`} d="M 28 100 A 72 72 0 0 1 172 100" />
        <path id={`${id}-abajo`} d="M 16 100 A 84 84 0 0 0 184 100" />
      </defs>
      <circle cx="100" cy="100" r="97" fill="#0b1f4b" />
      <circle cx="100" cy="100" r="97" fill="none" stroke={color} strokeWidth="5" />
      <circle cx="100" cy="100" r="64" fill="#050b1f" stroke="rgba(158,197,255,.35)" strokeWidth="1.5" />
      <circle cx="12" cy="100" r="2.6" fill={color} />
      <circle cx="188" cy="100" r="2.6" fill={color} />
      <text className="parche-txt">
        <textPath href={`#${id}-arriba`} startOffset="50%" textAnchor="middle">{nombre.toUpperCase()}</textPath>
      </text>
      <text className="parche-txt parche-txt-abajo">
        <textPath href={`#${id}-abajo`} startOffset="50%" textAnchor="middle">ASTRA BOLIVIA</textPath>
      </text>
      {ICONOS[icono]}
    </svg>
  );
}
