export type Autor = 'cliente' | 'bot' | 'humano';
export type TipoMensaje = 'texto' | 'audio' | 'imagen' | 'documento' | 'video' | 'sticker' | 'otro';
export type EstadoMensaje = 'ok' | 'enviando' | 'error';
export type Etiqueta = 'interesado' | 'presupuesto' | 'coordinando' | 'vendido' | 'no_responde' | 'descartado';

export const ETIQUETAS: { valor: Etiqueta; nombre: string }[] = [
  { valor: 'interesado', nombre: 'Interesado' },
  { valor: 'presupuesto', nombre: 'Presupuesto enviado' },
  { valor: 'coordinando', nombre: 'Coordinando entrega' },
  { valor: 'vendido', nombre: 'Vendido' },
  { valor: 'no_responde', nombre: 'No responde' },
  { valor: 'descartado', nombre: 'Perdido' },
];

export type Interes = 'interesado' | 'negociando';
export type EtapaSenal = 'interesado' | 'negociando' | 'compro';

export type EstadoWhatsapp = 'sin_vincular' | 'conectando' | 'conectado' | 'desconectado';

export type Config = {
  id: number;
  bot_activo: boolean;
  instancia: string;
  saludo: string;
  audio_path: string | null;
  audio_mime: string | null;
  audio_nombre: string | null;
  wa_estado: EstadoWhatsapp;
  wa_numero: string | null;
  wa_estado_at: string | null;
  vinculado_at: string | null;
  actualizado: string;
};

export type EntradaContexto = {
  id: string;
  titulo: string;
  contenido: string;
  orden: number;
  activo: boolean;
  creado: string;
  actualizado: string;
};

export type Chat = {
  id: string;
  jid: string;
  lid: string | null;
  telefono: string | null;
  nombre: string | null;
  bot_activo: boolean;
  atencion: boolean;
  atencion_motivo: string | null;
  saludo_enviado: boolean;
  origen: string | null;
  desde_web: boolean;
  no_leidos: number;
  pendiente: boolean;
  pendiente_desde: string | null;
  procesando_hasta: string | null;
  atendido_hasta: string | null;
  ultimo_at: string | null;
  ultimo_preview: string | null;
  ultimo_autor: Autor | null;
  aviso_lead_at: string | null;
  etiqueta: Etiqueta | null;
  etiquetas: Etiqueta[];
  seguimientos: number;
  seguimiento_at: string | null;
  anuncio_id: string | null;
  ctwa_clid: string | null;
  etiqueta_at: string | null;
  interes: Interes | null;
  interes_motivo: string | null;
  interes_at: string | null;
  interes_hasta: string | null;
  venta_at: string | null;
  venta_monto: number | null;
  venta_por: string | null;
  venta_aviso_at: string | null;
  venta_el: string | null;
  venta_sugerida_at: string | null;
  venta_sugerida_motivo: string | null;
  venta_sugerida_no_at: string | null;
  resena_lista_at: string | null;
  resena_pedida_at: string | null;
  retomar_el: string | null;
  retomar_nota: string | null;
  perdido_motivo: string | null;
  perdido_at: string | null;
  productos_enviados?: string[];
  creado: string;
};

export type Mensaje = {
  id: string;
  chat_id: string;
  wa_id: string | null;
  autor: Autor;
  tipo: TipoMensaje;
  texto: string | null;
  transcripcion: string | null;
  media_path: string | null;
  media_mime: string | null;
  media_nombre: string | null;
  estado: EstadoMensaje;
  error: string | null;
  borrado_at: string | null;
  creado: string;
};

export type Nota = {
  id: string;
  mensaje_id: string | null;
  chat_id: string | null;
  respuesta: string;
  por_que: string;
  como: string | null;
  activa: boolean;
  autor: string | null;
  creado: string;
  desactivada: string | null;
};

export type Totales = { leads: number; campana: number; charlas: number; claudia: number; ventas: number; ventas_monto: number };

export type Panel = {
  actual: Totales;
  anterior: Totales;
  // `inicio` es AAAA-MM-DD, o AAAA-MM-DDTHH cuando el período es de un solo día.
  serie: { inicio: string; leads: number }[];
};

export const BUCKET = 'fogoneros';

// La principal es la que leen el bot y las señales: la etapa más avanzada de las elegidas.
const PESO_PRINCIPAL: Etiqueta[] = ['vendido', 'coordinando', 'presupuesto', 'interesado', 'descartado', 'no_responde'];
export function etiquetaPrincipal(etiquetas: Etiqueta[]): Etiqueta | null {
  return PESO_PRINCIPAL.find((e) => etiquetas.includes(e)) ?? null;
}
