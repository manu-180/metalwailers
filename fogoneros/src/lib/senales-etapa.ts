import { createHash } from 'node:crypto';
import type { Chat, EtapaSenal } from '@/lib/tipos';

// Una venta recién marcada espera esto antes de salir: es el margen del "Deshacer".
export const GRACIA_VENTA_MS = 2 * 60 * 1000;

const ORDEN: EtapaSenal[] = ['interesado', 'negociando', 'compro'];

type ParaEtapa = Pick<Chat, 'etiqueta' | 'etiqueta_at' | 'interes' | 'interes_at' | 'venta_at' | 'venta_monto' | 'creado'>;

export type Senal = { etapa: EtapaSenal; ocurridoEn: string; valor: number | null };

// La etapa más avanzada a la que llegó la charla, juntando lo que marcó Claudia y lo que
// leyó el bot. "No responde" y "Descartado" no borran lo que ya pasó: quien negoció, negoció.
export function etapaDe(chat: ParaEtapa, ahoraMs: number): Senal | null {
  if (chat.venta_at) {
    if (ahoraMs - Date.parse(chat.venta_at) < GRACIA_VENTA_MS) return null;
    return { etapa: 'compro', ocurridoEn: chat.venta_at, valor: chat.venta_monto ? Number(chat.venta_monto) : null };
  }
  const candidatas: Senal[] = [];
  const cuandoEtiqueta = chat.etiqueta_at ?? chat.creado;
  if (chat.etiqueta === 'presupuesto' || chat.etiqueta === 'coordinando') {
    candidatas.push({ etapa: 'negociando', ocurridoEn: cuandoEtiqueta, valor: null });
  }
  if (chat.etiqueta === 'interesado') candidatas.push({ etapa: 'interesado', ocurridoEn: cuandoEtiqueta, valor: null });
  if (chat.interes) candidatas.push({ etapa: chat.interes, ocurridoEn: chat.interes_at ?? chat.creado, valor: null });
  if (candidatas.length === 0) return null;
  return candidatas.sort((a, b) => ORDEN.indexOf(b.etapa) - ORDEN.indexOf(a.etapa))[0];
}

// Como lo pide Meta: sólo dígitos con código de país, sin ceros adelante.
export function hashTelefono(telefono: string): string {
  return createHash('sha256').update(telefono.replace(/\D/g, '').replace(/^0+/, '')).digest('hex');
}

type ParaCuerpo = Pick<Chat, 'id' | 'telefono' | 'ctwa_clid' | 'anuncio_id'>;

// El cuerpo de POST /api/agencia/senales de APEX. El esquema de allá es estricto: un campo
// de más se rechaza, y el teléfono nunca viaja en claro.
export function cuerpoDeSenal(cliente: string, chat: ParaCuerpo, senal: Senal): Record<string, unknown> | null {
  const digitos = (chat.telefono ?? '').replace(/\D/g, '');
  if (digitos.length < 8 && !chat.ctwa_clid) return null;
  return {
    cliente,
    id_evento: `fg:${chat.id}:${senal.etapa}`,
    etapa: senal.etapa,
    ...(digitos.length >= 8 ? { telefono_hash: hashTelefono(digitos) } : {}),
    ...(chat.ctwa_clid ? { ctwa_clid: chat.ctwa_clid } : {}),
    ...(chat.anuncio_id ? { anuncio_id: chat.anuncio_id } : {}),
    ...(senal.etapa === 'compro' && senal.valor ? { valor: senal.valor, moneda: 'ARS' } : {}),
    ocurrido_en: new Date(senal.ocurridoEn).toISOString(),
  };
}
