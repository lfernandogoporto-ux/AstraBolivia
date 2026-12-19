// Tipos de las tablas de la base. Solo lo que la app usa.

export type Rol = "admin" | "directivo" | "staff" | "mentor" | "consulta";
export type TipoBien = "consumible" | "reutilizable" | "activo";
export type TipoMueble =
  | "repisa_colgada" | "estante" | "repisa" | "mueble" | "cajonera" | "zona_piso"
  | "mesa" | "silla" | "tv" | "pizarra" | "tablero";
export type TipoMovimiento = "entrada" | "salida" | "prestamo" | "devolucion" | "ajuste" | "baja" | "traslado";

export interface Ambiente { letra: string; nombre: string; tipo: string; activo: boolean; notas: string | null }
export interface Rama { codigo: string; nombre: string; descripcion: string | null; activa: boolean }
export interface Subcategoria { codigo: string; nombre: string; categoria: string }

export interface Persona {
  id: string; user_id: string | null; codigo: string | null; nombre: string; rol: Rol; rama: string | null;
  puede_autorizar: boolean; foto_url: string | null; activo: boolean; ejemplo: boolean;
}
export interface Cuarto { persona_id: string; ambiente: string; cargo: "responsable" | "suplente" }
export interface Tablet { id: string; user_id: string | null; ambiente: string; nombre: string; activa: boolean }

export interface Mueble {
  id: string; ambiente: string; codigo: string | null; tipo: TipoMueble; nombre: string | null;
  x: number; y: number; ancho: number; fondo: number; angulo: number | null; niveles: number[];
  dos_lados: boolean; forma: string | null; esquina: string | null; activo_codigo: string | null; ejemplo: boolean;
}

export interface Producto {
  codigo: string; nombre: string; especificacion: string | null; subcategoria: string; tipo_bien: TipoBien;
  unidad: string; stock_minimo: number; cantidad_reposicion: number | null; rama: string | null;
  se_vende: boolean; foto_url: string | null; activo: boolean; ejemplo: boolean;
}
export interface Costo { producto: string; costo_referencia: number | null; precio_venta: number | null }

export interface Caja {
  id: string; codigo: string; nombre: string; tipo: string; tamano: string | null; medidas: string | null;
  color: string | null; foto_url: string | null; mueble_id: string; lado: number; nivel: number; posicion: number;
  pos_x: number | null; pos_y: number | null; fuera_con: string | null; fuera_desde: string | null;
  fuera_vuelve_el: string | null; ejemplo: boolean;
}

export interface Stock {
  id: string; producto: string; mueble_id: string; lado: number; nivel: number; posicion: number;
  caja_id: string | null; cantidad: number; verificado_en: string | null; verificado_por: string | null;
}

export interface Activo {
  codigo: string; producto: string; estado: string; mueble_id: string | null; notas: string | null;
  pos_x: number | null; pos_y: number | null; foto_url: string | null;
  ultimo_mantenimiento: string | null; mantenimiento_cada_dias: number | null;
}

export interface Movimiento {
  id: number; tipo: TipoMovimiento; stock_id: string | null; activo: string | null; cantidad: number; hizo: string;
  para: string | null; externo: boolean; institucion: string | null; motivo: string | null; uso: string | null;
  rama: string | null; autorizado_por: string | null; vuelve_el: string | null; creado_en: string;
}

export interface Prestamo {
  id: number; salida: number; devolucion: number | null; quien: string; persona_id: string | null;
  vuelve_el: string; devuelto_en: string | null;
}

export interface Aviso {
  id: number; tipo: "agotado" | "queda1" | "bajo" | "atrasado" | "falta" | "roto"; producto: string | null;
  ambiente: string | null; mensaje: string; creado_por: string | null; creado_en: string;
}

export interface Kit { id: string; nombre: string; descripcion: string | null; rama: string | null; activo: boolean }
export interface KitItem { kit_id: string; producto: string; cantidad: number }

export interface Reserva {
  id: string; titulo: string; fecha: string; hora_inicio: string | null; hora_fin: string | null; rama: string | null;
  ambiente: string | null; persona_id: string | null; presta: boolean; notas: string | null;
  estado: "apartada" | "entregada" | "cancelada"; creado_por: string | null; creado_en: string; entregada_en: string | null; ejemplo: boolean;
}
export interface Compra { id: number; producto: string; cantidad: number; costo_unitario: number; total: number; nota: string | null; hizo: string | null; creado_en: string }
export interface ReservaItem { reserva_id: string; producto: string; cantidad: number }

export interface MovimientoCaja {
  id: number; caja_id: string; tipo: "sale" | "vuelve" | "mueve"; hizo: string; para: string | null;
  vuelve_el: string | null; desde_mueble: string | null; hacia_mueble: string | null; creado_en: string;
}

export const ROLES: Record<Rol, string> = {
  admin: "Administrador", directivo: "Directivo", staff: "Staff", mentor: "Mentor", consulta: "Solo consulta",
};

export const TIPOS_MUEBLE: Record<TipoMueble, string> = {
  repisa_colgada: "Repisa flotante (en la pared)", estante: "Estante", repisa: "Repisa", mueble: "Mueble o armario",
  cajonera: "Cajonera", zona_piso: "Zona de piso", mesa: "Mesa o escritorio", silla: "Silla", tv: "TV o monitor",
  pizarra: "Pizarra", tablero: "Tablero de herramientas",
};

/** Muebles con niveles y divisiones donde se guardan cosas. */
export const GUARDA = new Set<TipoMueble>(["repisa_colgada", "estante", "repisa", "mueble", "cajonera", "zona_piso", "tablero"]);
