import { primerNombre } from './salida';

// Cada burbuja del bot sale sin punto final; los puntos suspensivos quedan.
export function sinPuntoAlFinal(texto: string): string {
  return texto.trimEnd().replace(/(?<!\.)\.$/, '');
}

const COMPANERA_CON_NOMBRE = /((?:mi|tu|nuestra) compañera),? (?:Claudia|Clau)(?!\p{L})/giu;
const NOMBRE = /(?<![\p{L}\p{N}])(?:la )?(?:Claudia|Clau)(?![\p{L}\p{N}])/gu;
const TERCERO_ANTES =
  /(?<=(?<!\p{L})(?:a|con|de|por|que|confirma|escribe|contesta|responde|pasa|coordina|ve|cuenta|explica|arma|avisa|manda|dice) )(?:Claudia|Clau)(?![\p{L}\p{N}])/gu;
const TERCERO_DESPUES = /(?<![\p{L}\p{N}])(?:Claudia|Clau)(?= (?:te|se|le|lo|la|va|ya|puede|coordina|confirma|escribe)(?!\p{L}))/gu;

// El cliente no sabe quién es Claudia. El prompt ya lo pide; esto lo garantiza, porque el
// modelo copia el nombre de los mensajes viejos de la charla. Si la persona se llama Claudia
// sólo se cambia cuando la frase habla de un tercero, para no romper el trato por su nombre.
export function sinNombrarAClaudia(texto: string, nombreCliente?: string | null): string {
  const tocaya = /^clau/i.test(primerNombre(nombreCliente) ?? '');
  const base = texto.replace(COMPANERA_CON_NOMBRE, '$1');
  const cambiado = tocaya
    ? base.replace(TERCERO_ANTES, 'mi compañera').replace(TERCERO_DESPUES, 'mi compañera')
    : base.replace(NOMBRE, 'mi compañera');
  return cambiado.replace(/(^|[.!?\n]\s*)mi compañera/g, (_, antes: string) => `${antes}Mi compañera`);
}

// Con ella fuera de horario, "enseguida" es una promesa que no se cumple.
export function sinPrometerYa(texto: string): string {
  return texto.replace(
    /(?<!\p{L})(?:enseguida|en seguida|ahora mismo|ahora|ya|en un rato|en un ratito|en breve|en unos minutos)(?= (?:te|se) (?:va a )?(?:escrib|comunic|contact|contest|respond))/giu,
    (hallado) => (/^\p{Lu}/u.test(hallado) ? 'Apenas pueda' : 'apenas pueda'),
  );
}

export function pulir(texto: string, nombreCliente?: string | null): string {
  return sinPuntoAlFinal(sinNombrarAClaudia(texto, nombreCliente));
}
