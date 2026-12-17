const PALABRAS = new Set(
  `hola holaa holaaa buenas buenos buen dia dias tardes noches tarde noche que tal como estas esta estan andas todo bien va
  info informacion infor mas precio precios presio presios valor valores costo costos lista catalogo medida medidas tamano tamanos modelo modelos
  detalle detalles dato datos caracteristicas foto fotos opciones
  cuanto cuantos cuanta cuantas q k sale salen vale valen cuesta cuestan
  me te nos le les lo la los las el un una uno unos del de al a en por para con sobre y o e si su sus este estos ese esos eso
  pasas pasa pasame pasarias pasan pasar paso podes podrias podrian puedes podria puede pueden das dan dar darias dame mandas manda mandame mandan mandar mandarias
  envias enviame decis decime decirme saber conocer ver quiero quisiera queria necesito gustaria busco interesa interesado interesada interesan estoy soy
  tienen tenes tiene hay venden vendes
  porfa porfavor favor gracias muchas disculpa disculpe amigo santi
  fogonero fogoneros fogon fogones parrilla parrillas mw combo combos clasico full carreton campero ranchada ruedas patas
  60 80 100 120 cm cms vi anuncio publicidad instagram ig facebook web vengo mensaje completo toda`
    .split(/\s+/)
    .filter(Boolean),
);
const PIDE =
  /\b(info\w*|pre[cs]ios?|valor(es)?|costos?|medidas?|tamanos?|modelos?|catalogo|lista|detalles?|datos|caracteristicas|cuant[oa]s?|fogon\w*|parrillas?|combos?|carreton|campero|ranchada|interes\w*)\b/;

const plano = (textos: string[]) =>
  textos
    .join(' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Vocabulario cerrado: una sola palabra que no esté en la lista (una zona, un plazo, un
// reclamo) y ya no es "sólo pide info". Equivocarse para ese lado deja decidir al modelo.
const sinNadaMas = (junto: string) => junto !== '' && junto.split(' ').every((p) => PALABRAS.has(p));

export function soloPideInfo(textos: string[]): boolean {
  const junto = plano(textos);
  return PIDE.test(junto) && sinNadaMas(junto);
}

export function soloSaludaOPideInfo(textos: string[]): boolean {
  return sinNadaMas(plano(textos));
}
