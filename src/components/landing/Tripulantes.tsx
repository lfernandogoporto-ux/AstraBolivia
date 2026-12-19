// Naves y astronautas de ASTRA, dibujados en SVG. Se mueven con CSS (landing.css) y se quedan quietos
// si el equipo pide menos movimiento. Son adorno: no se leen ni se pueden tocar.

/** La nave, mirando a la derecha, con su astronauta en la ventana. Ocupa 260 × 140. */
export function NaveDibujo({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-casco`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#e4ebfa" /><stop offset="1" stopColor="#9fb0d6" /></linearGradient>
        <linearGradient id={`${id}-fuego`} x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#fff6d0" /><stop offset=".3" stopColor="#ffb13d" /><stop offset=".7" stopColor="#f0452b" /><stop offset="1" stopColor="#e0115f" stopOpacity="0" /></linearGradient>
        <radialGradient id={`${id}-vidrio`} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#8fd3ff" /><stop offset=".55" stopColor="#2f6bff" /><stop offset="1" stopColor="#0c1f5c" /></radialGradient>
      </defs>
      <g className="nave-fuego"><path d="M62 52 C22 54 -6 62 -42 70 C-6 78 22 86 62 88Z" fill={`url(#${id}-fuego)`} /><path d="M62 61 C38 63 20 67 2 70 C20 73 38 77 62 79Z" fill="#fff6d0" opacity=".9" /></g>
      {/* alas */}
      <path d="M104 44 L70 8 Q62 0 56 10 L62 50Z" fill="#da291c" /><path d="M104 96 L70 132 Q62 140 56 130 L62 90Z" fill="#007a3d" />
      <path d="M78 46 L62 18 Q59 14 57 18 L62 50Z" fill="#a51c12" opacity=".7" /><path d="M78 94 L62 122 Q59 126 57 122 L62 90Z" fill="#005228" opacity=".7" />
      <rect x="50" y="50" width="22" height="40" rx="7" fill="#31426f" /><rect x="54" y="50" width="5" height="40" fill="#5a6ea6" />
      {/* casco */}
      <path d="M68 42 Q150 22 206 48 Q238 62 246 70 Q238 78 206 92 Q150 118 68 98 Q58 70 68 42Z" fill={`url(#${id}-casco)`} />
      <path d="M208 49 Q238 62 246 70 Q238 78 208 91 Q218 70 208 49Z" fill="#da291c" /><path d="M214 53 Q232 62 240 67 L219 66 Q218 59 214 53Z" fill="#ff8a7d" opacity=".8" />
      <path d="M88 37.500 L98 35.500 Q90 70 98 104.500 L88 102.500 Q80 70 88 37.500Z" fill="#da291c" /><path d="M99 35.300 L108 33.800 Q100 70 108 106.200 L99 104.700 Q91 70 99 35.300Z" fill="#f4e400" /><path d="M109 33.600 L118 32.500 Q110 70 118 107.500 L109 106.400 Q101 70 109 33.600Z" fill="#007a3d" />
      <path d="M76 92 Q150 110 214 86 Q150 122 70 98Z" fill="#6f83b5" opacity=".35" />
      {/* ventana con su astronauta */}
      <circle cx="164" cy="68" r="25" fill="#5c6f9f" /><circle cx="164" cy="68" r="21" fill={`url(#${id}-vidrio)`} />
      <clipPath id={`${id}-v`}><circle cx="164" cy="68" r="20.500" /></clipPath>
      <g clipPath={`url(#${id}-v)`}>
        <path d="M146 96 Q148 80 164 80 Q180 80 182 96Z" fill="#f3f6ff" /><circle cx="164" cy="70" r="13" fill="#ffffff" /><path d="M155 70 Q155 62 164 62 Q174 62 174 70 Q174 78 164 78 Q155 78 155 70Z" fill="#17264f" /><path d="M158 67 Q160 64 164 64" stroke="#9ed2ff" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      <path d="M150 58 Q155 50 164 49" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".75" />
      <circle cx="132" cy="54" r="2.200" fill="#8fa2cf" /><circle cx="132" cy="86" r="2.200" fill="#8fa2cf" /><circle cx="196" cy="56" r="2.200" fill="#8fa2cf" /><circle cx="196" cy="84" r="2.200" fill="#8fa2cf" />
    </g>
  );
}

export function Nave({ id, className }: { id: string; className?: string }) {
  return <svg className={`nave ${className ?? ""}`} viewBox="-50 -6 304 152" aria-hidden="true"><NaveDibujo id={id} /></svg>;
}

/** Astronauta de ASTRA saludando. `bandera` lo pone de pie con la tricolor, para la Luna. */
export function Astronauta({ id, className, bandera }: { id: string; className?: string; bandera?: boolean }) {
  const traje = `url(#${id}-traje)`;
  return (
    <svg className={`astronauta ${className ?? ""}`} viewBox={bandera ? "-70 -46 300 290" : "0 -6 220 262"} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-traje`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#e3eafa" /><stop offset="1" stopColor="#a9b9dd" /></linearGradient>
        <linearGradient id={`${id}-visor`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5fa8ff" /><stop offset=".35" stopColor="#1b3f96" /><stop offset=".75" stopColor="#0b1840" /><stop offset="1" stopColor="#7a3a9a" /></linearGradient>
      </defs>
      {bandera && (
        <g className="bandera">
          <path d="M-38 236 V-34" stroke="#dfe6f7" strokeWidth="5" strokeLinecap="round" />
          <g className="bandera-tela"><path d="M-36 -32 Q0 -46 34 -32 T104 -32 V-14 Q70 -2 34 -14 T-36 -14Z" fill="#da291c" /><path d="M-36 -14 Q0 -28 34 -14 T104 -14 V4 Q70 16 34 4 T-36 4Z" fill="#f4e400" /><path d="M-36 4 Q0 -10 34 4 T104 4 V22 Q70 34 34 22 T-36 22Z" fill="#007a3d" /></g>
        </g>
      )}
      {/* mochila */}
      <rect x="56" y="88" width="108" height="92" rx="24" fill="#7184b4" /><rect x="64" y="94" width="92" height="80" rx="18" fill="#5b6d9e" />
      {/* piernas */}
      {bandera ? (
        <g><path d="M92 168 L88 216" stroke={traje} strokeWidth="32" strokeLinecap="round" /><path d="M128 168 L132 216" stroke="#d5dff5" strokeWidth="32" strokeLinecap="round" /><path d="M70 232 Q70 216 88 216 Q106 216 105 232Z" fill="#33457a" /><path d="M115 232 Q115 216 132 216 Q150 216 150 232Z" fill="#33457a" /></g>
      ) : (
        <g><path d="M92 164 Q76 190 84 218" stroke={traje} strokeWidth="32" strokeLinecap="round" fill="none" /><path d="M126 166 Q148 184 140 212" stroke="#d5dff5" strokeWidth="32" strokeLinecap="round" fill="none" /><path d="M66 230 Q66 212 84 212 Q102 214 100 232 Q84 242 66 230Z" fill="#33457a" /><path d="M123 226 Q122 206 140 206 Q158 208 157 224 Q142 238 123 226Z" fill="#33457a" /></g>
      )}
      {/* brazo quieto */}
      <path d="M72 116 Q42 132 40 164" stroke="#d5dff5" strokeWidth="27" strokeLinecap="round" fill="none" /><circle cx="39" cy="172" r="14.500" fill="#33457a" />
      {/* cuerpo */}
      <path d="M70 112 Q70 92 110 92 Q150 92 150 112 L148 168 Q146 188 110 188 Q74 188 72 168Z" fill={traje} />
      <path d="M72 160 Q110 174 148 160 L147.500 170 Q110 184 72.500 170Z" fill="#da291c" /><path d="M72.500 168 Q110 182 147.500 168 L146.500 175 Q110 189 73.500 175Z" fill="#f4e400" /><path d="M73.500 174 Q110 188 146.500 174 Q144 184 132 187 Q110 191 88 187 Q76 184 73.500 174Z" fill="#007a3d" />
      <rect x="86" y="118" width="48" height="32" rx="8" fill="#22366f" /><circle cx="97" cy="128" r="4" fill="#ff5a4a" /><circle cx="110" cy="128" r="4" fill="#ffd84a" /><circle cx="123" cy="128" r="4" fill="#48dd92" /><rect x="93" y="138" width="34" height="5" rx="2.500" fill="#7fa6ff" />
      {/* brazo que saluda */}
      <g className="saludo-brazo"><path d="M148 116 Q176 108 182 72" stroke={traje} strokeWidth="27" strokeLinecap="round" fill="none" /><path d="M170 96 L186 101" stroke="#2f6bff" strokeWidth="6" strokeLinecap="round" /><circle cx="183" cy="63" r="14.500" fill="#33457a" /><path d="M176 56 L172 46 M183 52 L183 41 M190 56 L195 47" stroke="#33457a" strokeWidth="8" strokeLinecap="round" /></g>
      {/* casco */}
      <circle cx="110" cy="54" r="50" fill={traje} /><rect x="55" y="42" width="13" height="28" rx="6" fill="#7184b4" /><rect x="152" y="42" width="13" height="28" rx="6" fill="#7184b4" />
      <path d="M73 56 Q73 24 110 24 Q149 24 149 56 Q149 86 110 86 Q73 86 73 56Z" fill="#8c9dca" /><path d="M78 56 Q78 29 110 29 Q144 29 144 56 Q144 81 110 81 Q78 81 78 56Z" fill={`url(#${id}-visor)`} />
      <path d="M88 50 Q91 37 106 35" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".85" /><circle cx="87" cy="61" r="3.200" fill="#fff" opacity=".8" />
      <path d="M122 72 q4 -12 12 -16" stroke="#da291c" strokeWidth="2.400" fill="none" opacity=".8" /><path d="M126 73 q4 -11 11 -14" stroke="#f4e400" strokeWidth="2.400" fill="none" opacity=".8" /><path d="M130 73 q3 -9 9 -11" stroke="#1fae62" strokeWidth="2.400" fill="none" opacity=".8" />
    </svg>
  );
}
