// Gráficos pequeños en SVG, sin librerías.

export function Chispa({ datos, color = "var(--orbita)", alto = 38, ancho = 120 }: { datos: number[]; color?: string; alto?: number; ancho?: number }) {
  const max = Math.max(1, ...datos), paso = ancho / Math.max(1, datos.length - 1);
  const pts = datos.map((v, i) => [i * paso, alto - 4 - (v / max) * (alto - 10)] as const);
  const linea = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const ultimo = pts[pts.length - 1];
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" className="chispa">
      <path d={`${linea} L${ancho} ${alto} L0 ${alto}Z`} fill={color} opacity=".1" />
      <path d={linea} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {ultimo && <circle cx={ultimo[0]} cy={ultimo[1]} r="3.2" fill="#fff" stroke={color} strokeWidth="2" />}
    </svg>
  );
}

export function Dona({ partes, centro, sub, tam = 168 }: { partes: { n: number; color: string; etiqueta: string }[]; centro: string | number; sub: string; tam?: number }) {
  const total = partes.reduce((s, p) => s + p.n, 0) || 1, r = 52, c = 2 * Math.PI * r;
  const antes = partes.map((_, i) => partes.slice(0, i).reduce((s, p) => s + (p.n / total) * c, 0));
  return (
    <div className="dona-caja">
      <svg width={tam} height={tam} viewBox="0 0 140 140" role="img" aria-label={partes.map((p) => `${p.etiqueta}: ${p.n}`).join(", ")}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#eef1f8" strokeWidth="16" />
        {partes.map((p, i) => {
          if (p.n <= 0) return null;
          const largo = (p.n / total) * c, off = -antes[i]!;
          return <circle key={p.etiqueta} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0, largo - 2)} ${c}`} strokeDashoffset={off} transform="rotate(-90 70 70)" strokeLinecap="butt" />;
        })}
        <text x="70" y="68" textAnchor="middle" className="dona-n">{centro}</text>
        <text x="70" y="86" textAnchor="middle" className="dona-s">{sub}</text>
      </svg>
      <ul className="dona-leyenda">
        {partes.map((p) => <li key={p.etiqueta}><i style={{ background: p.color }} />{p.etiqueta}<b>{p.n}</b></li>)}
      </ul>
    </div>
  );
}

export function Barras({ datos, etiquetas, alto = 120 }: { datos: number[]; etiquetas: string[]; alto?: number }) {
  const max = Math.max(1, ...datos);
  return (
    <div className="barras" style={{ height: alto }} role="img" aria-label={etiquetas.map((e, i) => `${e}: ${datos[i]}`).join(", ")}>
      {datos.map((v, i) => (
        <div key={i} className="barra"><span style={{ height: `${Math.max(4, (v / max) * 100)}%` }} title={`${etiquetas[i]}: ${v}`} /><small>{etiquetas[i]}</small></div>
      ))}
    </div>
  );
}
