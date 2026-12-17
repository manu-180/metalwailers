import type { Mensaje } from '../tipos';

// Sobre el texto sin tildes y en minúscula.
const QUEJA = [
  /\bno (me|nos) (escrib(an|as|a|ais)|molest(en|es|e)|insist(an|as|a)|jod(an|as))\b/,
  /\bno (me |nos )?(mand(en|es|e)|envi(en|es|e)) (mas|tantos|mensajes?|msjs?)\b/,
  /\b(dejen|deja|deje|paren|para) de (escrib|mand|molest|insist|jod|envi)/,
  /\bcantidad de (mensajes?|msjs?|whatsapps?)\b/,
  /\b(tantos|muchos|demasiados) (mensajes|msjs?)\b/,
  /\b(mensajes?|msjs?) todos los dias\b/,
];

const AVISA_ELLA = [
  /\b(te|les|le) (estoy |estaria |voy a |vamos a )?(avis|confirm)(o|are|aremos|amos|ando|aria|ar|aba|imos)\b/,
  /\b(te|les|le) (escribo|llamo|hablo|contacto) (luego|despues|cuando|manana|mas tarde|en (enero|febrero|marzo|unos|la semana))\b/,
  /\bvoy a (avisar|consultar|pensar|ver|hablar|charlar|averiguar|comparar|decidir)/,
  /(?<!\bno )\b(lo|la) (pienso|consulto|charlo|hablo|analizo|evaluo|estoy pensando|estoy viendo)\b/,
  /(?<!\b(no|ya) )\b(lo|la) (veo|vemos)(?= (y|con|bien|manana|despues)\b|[.,! ]*$)/,
  /\b(tengo|tenemos|tendria) que (pensar|consultar|hablar|charlar|ver|decidir)/,
  /\bestoy (esperando|pensando|evaluando|analizando)\b/,
  /\b(cuando|apenas|en cuanto|ni bien) (me decida|decida|nos decidamos|cobre|cobremos|pueda|junte)\b/,
  /\bya (te|les) hubiera (escrito|avisado|contestado)\b/,
];

const CORTESIA = new Set(
  'ok oka okey dale gracias muchas muchisimas mil de nada bueno buenisimo genial perfecto listo joya barbaro saludos igualmente abrazo hola si buen buenas dia noche noches tarde tardes a vos por la el info todo'.split(' '),
);
const ULTIMOS_DEL_CLIENTE = 3;

const plano = (m: Pick<Mensaje, 'texto' | 'transcripcion'>) =>
  (m.transcripcion || m.texto || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const esCortesia = (texto: string) =>
  texto
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .every((p) => CORTESIA.has(p));

// Corta antes de preguntarle al modelo: a quien se quejó de los mensajes, o cerró la charla
// diciendo que avisa o lo piensa, no se le escribe más hasta que escriba (16/12, dos clientes
// enojados). La queja vale en cualquier punto de la charla; el "te aviso" sólo si fue lo último
// que dijo, porque después pudo volver a preguntar.
export function pideQueNoInsistan(mensajes: Pick<Mensaje, 'autor' | 'texto' | 'transcripcion'>[]): string | null {
  const delCliente = mensajes
    .filter((m) => m.autor === 'cliente')
    .map(plano)
    .reverse();
  if (delCliente.some((t) => QUEJA.some((q) => q.test(t)))) return 'Se quejó de los mensajes o pidió que no le escriban';
  for (const texto of delCliente.slice(0, ULTIMOS_DEL_CLIENTE)) {
    if (AVISA_ELLA.some((a) => a.test(texto))) return 'Dijo que avisa o que lo está pensando';
    if (!esCortesia(texto)) return null;
  }
  return null;
}
