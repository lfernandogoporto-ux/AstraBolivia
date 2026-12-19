import { CajaIso } from "@/components/app/iconos";
import { Astronauta } from "@/components/landing/Tripulantes";

/**
 * El cohete de ASTRA en su plataforma, con la carga lista. FormEntrar cambia `data-estado` en .entrar:
 * al mandar la clave prende motores, si está mal se apaga y al entrar despega (todo en entrar.css).
 */
export function EscenaCohete() {
  const tramos = Array.from({ length: 10 }, (_, i) => 206 + i * 40);
  return (
    <div className="escena" aria-hidden="true">
      <svg viewBox="0 0 700 720" className="escena-svg">
        <defs>
          <linearGradient id="co-casco" x1="0" x2="1"><stop offset="0" stopColor="#c9d5f0" /><stop offset=".2" stopColor="#ffffff" /><stop offset=".55" stopColor="#eef2fc" /><stop offset="1" stopColor="#8396c4" /></linearGradient>
          <linearGradient id="co-rojo" x1="0" x2="1"><stop offset="0" stopColor="#b51f14" /><stop offset=".25" stopColor="#ff5b4b" /><stop offset=".6" stopColor="#da291c" /><stop offset="1" stopColor="#8d140c" /></linearGradient>
          <linearGradient id="co-verde" x1="0" x2="1"><stop offset="0" stopColor="#00602f" /><stop offset=".3" stopColor="#1ea45c" /><stop offset="1" stopColor="#00421f" /></linearGradient>
          <linearGradient id="co-acero" x1="0" x2="1"><stop offset="0" stopColor="#5b6d9e" /><stop offset=".3" stopColor="#a9b8dd" /><stop offset="1" stopColor="#33457a" /></linearGradient>
          <linearGradient id="co-fuego" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffbe6" /><stop offset=".22" stopColor="#ffd25a" /><stop offset=".55" stopColor="#ff7a2f" /><stop offset="1" stopColor="#e0115f" stopOpacity="0" /></linearGradient>
          <radialGradient id="co-vidrio" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#9bd8ff" /><stop offset=".5" stopColor="#2f6bff" /><stop offset="1" stopColor="#0a1c52" /></radialGradient>
          <radialGradient id="co-luz"><stop offset="0" stopColor="#ffb45a" stopOpacity=".9" /><stop offset="1" stopColor="#ff7a2f" stopOpacity="0" /></radialGradient>
          <clipPath id="co-v"><circle cx="350" cy="302" r="31" /></clipPath>
        </defs>

        {/* torre */}
        <g stroke="#6f83b8" strokeWidth="5" strokeLinecap="round" fill="none">
          <path d="M152 628V196M204 628V196" stroke="#8ea2d6" strokeWidth="7" />
          {tramos.map((y, i) => <path key={y} d={`M152 ${y}H204M${i % 2 ? 152 : 204} ${y}L${i % 2 ? 204 : 152} ${y + 40}`} />)}
          <path d="M178 196V150" stroke="#8ea2d6" />
        </g>
        <circle className="torre-luz" cx="178" cy="146" r="7" fill="#ff4d3d" />
        <g className="brazo"><path d="M204 330H292" stroke="#8ea2d6" strokeWidth="11" strokeLinecap="round" /><path d="M204 356L262 333" stroke="#6f83b8" strokeWidth="5" /><rect x="280" y="318" width="17" height="25" rx="5" fill="#f4e400" /></g>
        <g className="brazo"><path d="M204 486H262" stroke="#8ea2d6" strokeWidth="11" strokeLinecap="round" /><rect x="252" y="474" width="16" height="24" rx="5" fill="#f4e400" /></g>

        {/* plataforma */}
        <ellipse cx="350" cy="690" rx="300" ry="20" fill="#030817" opacity=".55" />
        <path d="M176 634H524L560 688H140Z" fill="#1b2d63" /><path d="M176 634H524L528 640H172Z" fill="#5f78b8" />
        <path d="M232 688l22-54h26l-20 54ZM420 634h26l20 54h-24Z" fill="#14224e" />
        <rect x="130" y="624" width="440" height="13" rx="6" fill="#42579a" /><g fill="#f4e400">{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${140 + i * 33} 637l9-13h12l-9 13Z`} opacity=".85" />)}</g>
        <circle className="brillo-motor" cx="350" cy="632" r="190" fill="url(#co-luz)" />

        {/* humo, detrás del cohete */}
        <g className="humo">{[[240, 640, 34], [460, 640, 36], [186, 656, 28], [514, 656, 30], [300, 650, 30], [400, 650, 30], [130, 668, 24], [570, 668, 24], [270, 662, 40], [430, 662, 40], [350, 668, 44]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? "#dfe8fb" : "#b9c8ea"} style={{ ["--i" as string]: i, ["--s" as string]: x! < 350 ? -1 : 1 }} />)}</g>

        <g className="cohete">
          <g className="cohete-fuego"><path d="M312 602C300 680 326 760 350 830C374 760 400 680 388 602Z" fill="url(#co-fuego)" /><path d="M330 602C326 650 338 700 350 740C362 700 374 650 370 602Z" fill="#fffbe6" /><path d="M258 606C250 650 262 700 270 730C280 700 290 650 284 606ZM416 606C410 650 420 700 430 730C438 700 450 650 442 606Z" fill="url(#co-fuego)" /></g>
          {/* aletas */}
          <path d="M292 492C252 528 232 566 228 612L292 586Z" fill="url(#co-rojo)" /><path d="M408 492C448 528 468 566 472 612L408 586Z" fill="url(#co-verde)" />
          {/* propulsores */}
          <path d="M270 404C286 424 290 444 290 464V596H250V464C250 444 254 424 270 404Z" fill="url(#co-casco)" /><path d="M270 404C281 418 286 431 288 446H252C254 431 259 418 270 404Z" fill="url(#co-rojo)" /><path d="M254 596H286L290 612H250Z" fill="url(#co-acero)" />
          <path d="M430 404C446 424 450 444 450 464V596H410V464C410 444 414 424 430 404Z" fill="url(#co-casco)" /><path d="M430 404C441 418 446 431 448 446H412C414 431 419 418 430 404Z" fill="url(#co-verde)" /><path d="M414 596H446L450 612H410Z" fill="url(#co-acero)" />
          <path d="M250 520H290M410 520H450M250 560H290M410 560H450" stroke="#8fa2cf" strokeWidth="2" />
          {/* cuerpo */}
          <path d="M318 590H382L392 610H308Z" fill="url(#co-acero)" />
          <path d="M350 118C396 174 416 250 416 336V590H284V336C284 250 304 174 350 118Z" fill="url(#co-casco)" />
          <path d="M350 118C378 152 397 193 407 238H293C303 193 322 152 350 118Z" fill="url(#co-rojo)" /><path d="M350 118V92" stroke="#dfe7fb" strokeWidth="5" strokeLinecap="round" />
          <path d="M293 238H407" stroke="#7b8fc2" strokeWidth="3" /><path d="M284 366H416M284 540H416" stroke="#9fb1da" strokeWidth="2" />
          <rect x="284" y="548" width="132" height="13" fill="#da291c" /><rect x="284" y="561" width="132" height="13" fill="#f4e400" /><rect x="284" y="574" width="132" height="13" fill="#007a3d" />
          <path d="M416 336V590H392C402 500 402 400 394 260L411 270C415 292 416 314 416 336Z" fill="#334b8c" opacity=".3" />
          <path d="M306 250C299 280 297 310 297 340V532" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".8" />
          {/* nombre y escotilla */}
          <text x="0" y="0" transform="translate(362 530) rotate(-90)" className="cohete-nombre">ASTRA</text>
          <circle cx="350" cy="302" r="40" fill="#6f83b5" /><circle cx="350" cy="302" r="33" fill="url(#co-vidrio)" />
          <g clipPath="url(#co-v)"><path d="M322 344Q325 320 350 320Q375 320 378 344Z" fill="#f3f6ff" /><circle cx="350" cy="306" r="20" fill="#fff" /><path d="M336 306Q336 294 350 294Q365 294 365 306Q365 318 350 318Q336 318 336 306Z" fill="#14234f" /><path d="M341 302Q344 298 350 297" stroke="#9ed2ff" strokeWidth="3" strokeLinecap="round" fill="none" /></g>
          <path d="M328 288Q336 276 350 274" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".75" />
          {[[316, 270], [384, 270], [316, 334], [384, 334]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#8fa2cf" />)}
        </g>
      </svg>
      <div className="carga"><CajaIso color="#2f6bff" tam={74} /><CajaIso color="#c8a06a" tam={92} /><CajaIso color="#2ea84a" tam={62} /></div>
      <Astronauta id="astro-entrar" className="astro-entrar" />
    </div>
  );
}
