import { NaveDibujo } from "@/components/landing/Tripulantes";
import { CajaIso } from "./iconos";

/** Mientras llegan los datos: la nave de ASTRA sube cajas con su rayo, una tras otra. Si el equipo pide menos movimiento, queda quieta. */
export function CargaNave({ texto = "Cargando el inventario" }: { texto?: string }) {
  return (
    <div className="carga-nave" role="status" aria-live="polite">
      <div className="carga-nave-escena" aria-hidden="true">
        <span className="carga-nave-estela" /><span className="carga-nave-estela" /><span className="carga-nave-estela" />
        <svg className="carga-nave-nave" viewBox="-50 -6 304 152"><NaveDibujo id="carga-nave" /></svg>
        <span className="carga-nave-rayo" />
        <span className="carga-nave-caja"><CajaIso color="#2f6bff" tam={42} /></span>
        <span className="carga-nave-caja"><CajaIso color="#c8a06a" tam={42} /></span>
        <span className="carga-nave-caja"><CajaIso color="#2ea84a" tam={42} /></span>
      </div>
      <p>{texto}<span className="carga-nave-puntos"><i>.</i><i>.</i><i>.</i></span></p>
    </div>
  );
}
