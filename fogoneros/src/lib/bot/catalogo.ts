import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { enviarMediaDelBot, enviarTextoDelBot } from '@/lib/enviar';
import { BUCKET, type Chat } from '@/lib/tipos';
import { LINKS_DE_COMPRA } from './modo';

const VIDA_URL_SEGUNDOS = 15 * 60;
const DELAY_MEDIA_MS = 1200;

export type Medio = { tipo: 'imagen' | 'video'; path: string; mime: string; orden: number };
export type Producto = { clave: string; nombre: string; link: string | null; medios: Medio[] };

// Los flyers del primer contacto viven como un producto inactivo: así no aparecen en la
// herramienta del modelo y comparten el reclamo de una sola vez por chat.
export const CLAVE_BIENVENIDA = 'bienvenida';

const COLUMNAS = 'clave, nombre, link, orden, fg_producto_medios (tipo, path, mime, orden)';

type FilaProducto = { clave: unknown; nombre: unknown; link: unknown; fg_producto_medios?: unknown };

function aProducto(p: FilaProducto): Producto {
  return {
    clave: p.clave as string,
    nombre: p.nombre as string,
    link: (p.link as string | null) ?? null,
    medios: [...((p.fg_producto_medios ?? []) as Medio[])].sort((a, b) => a.orden - b.orden),
  };
}

export async function cargarCatalogo(): Promise<Producto[]> {
  const { data, error } = await supabaseAdmin().from('fg_productos').select(COLUMNAS).eq('activo', true).order('orden');
  if (error) throw new Error(`No pude leer el catálogo: ${error.code}`);
  return (data ?? []).map(aProducto);
}

export async function cargarBienvenida(): Promise<Producto | null> {
  const { data, error } = await supabaseAdmin().from('fg_productos').select(COLUMNAS).eq('clave', CLAVE_BIENVENIDA).maybeSingle();
  if (error) throw new Error(`No pude leer los flyers de bienvenida: ${error.code}`);
  return data ? aProducto(data) : null;
}

export async function reclamar(chatId: string, clave: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc('fg_reclamar_producto', { p_chat: chatId, p_clave: clave });
  if (error) throw new Error(`No pude reclamar el producto: ${error.code}`);
  return data === true;
}

export async function urlFirmada(path: string): Promise<string> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET).createSignedUrl(path, VIDA_URL_SEGUNDOS);
  if (error || !data?.signedUrl) throw new Error(`No pude firmar ${path}`);
  return data.signedUrl;
}

// Cada envío tarda ~5 s en el gateway: con dos productos se recorta a ficha, una foto y
// el video para no pasarse del plazo de la función.
export function elegirMedios(medios: Medio[], maximo: number): Medio[] {
  if (medios.length <= maximo) return medios;
  const video = medios.find((m) => m.tipo === 'video');
  const imagenes = medios.filter((m) => m.tipo === 'imagen').slice(0, Math.max(1, maximo - (video ? 1 : 0)));
  return video ? [...imagenes, video] : imagenes;
}

export type ResultadoProducto = 'enviado' | 'ya_enviado' | 'desconocido' | 'fallo';

// Se reclama antes de mandar: repetir las fotos es peor que quedarse corto si la función muere.
export async function mandarProducto(
  chat: Pick<Chat, 'id' | 'jid' | 'telefono'>,
  producto: Producto | undefined,
  antesDeCadaEnvio: () => Promise<void>,
  maximo = Infinity,
  conLink = LINKS_DE_COMPRA,
  conPie = true,
): Promise<ResultadoProducto> {
  if (!producto || producto.medios.length === 0) return 'desconocido';
  if (!(await reclamar(chat.id, producto.clave))) return 'ya_enviado';

  let primero = true;
  for (const medio of elegirMedios(producto.medios, maximo)) {
    await antesDeCadaEnvio();
    const envio = await enviarMediaDelBot(
      chat,
      { tipo: medio.tipo, path: medio.path, mime: medio.mime, caption: primero && conPie ? producto.nombre : null },
      () => urlFirmada(medio.path),
      DELAY_MEDIA_MS,
    );
    if (!envio.ok) return 'fallo';
    primero = false;
  }
  if (conLink && producto.link) {
    await antesDeCadaEnvio();
    const texto = `Lo podés comprar directo acá: ${producto.link}`;
    const envio = await enviarTextoDelBot(chat, texto, DELAY_MEDIA_MS);
    if (!envio.ok) return 'fallo';
  }
  return 'enviado';
}
