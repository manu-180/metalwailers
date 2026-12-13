const personas = { 60: 6, 80: 10, 100: 15, 120: 25 };
const estaca = (m) => (m >= 100 ? 'Estaca libro de 1 m para asar a la estaca (aguanta hasta 25 kg)' : 'Estaca libro de 0,75 m para asar a la estaca (aguanta hasta 15 kg)');
const regalo = (m) => (m >= 80 ? '- De regalo: sartén o provoletera' : null);

const combos = {
  clasico: (m) => ({
    titulo: `FOGONERO ${m} CM · COMBO CLÁSICO`,
    trae: [`- Fogonero de ${m} cm de diámetro en chapa de 3,2 mm`, '- Parrilla semicircular con doble altura', '- Brasero', '- Plancha'],
    m,
  }),
  full: (m) => ({
    titulo: `FOGONERO ${m} CM · COMBO FULL`,
    trae: [`- Fogonero de ${m} cm de diámetro en chapa de 3,2 mm`, '- Parrilla semicircular con doble altura', '- Brasero', '- Plancha', `- ${estaca(m)}`, regalo(m)].filter(Boolean),
    m,
  }),
  carreton100: () => ({
    titulo: 'FOGONERO CARRETÓN 100 CM CON RUEDAS',
    trae: ['- Fogonero de 100 cm a 75 cm de altura, con ruedas de 65 cm para moverlo por el jardín', '- Parrilla semicircular con doble altura', '- Brasero', '- Plancha', '- Estaca libro de 1 m para asar a la estaca (aguanta hasta 25 kg)', '- De regalo: sartén o provoletera'],
    m: 100,
  }),
  carreton120: () => ({
    titulo: 'FOGONERO CARRETÓN 120 CM CON RUEDAS',
    trae: ['- Fogonero de 120 cm a 75 cm de altura, con ruedas de 65 cm para moverlo por el jardín', '- Parrilla semicircular con doble altura', '- Brasero', '- Plancha', '- Estaca libro de 1 m para asar a la estaca (aguanta hasta 25 kg)', '- Sartén grande, sartén mediana y provoletera', '- De regalo: palita y atizador'],
    m: 120,
  }),
};

export function descripcion(c) {
  return `${c.titulo}

Somos fabricantes: hacemos fogoneros hace más de 20 años. Este combo trae:
${c.trae.join('\n')}

Para cuántos: hasta ${personas[c.m]} personas.

Por qué dura:
- Chapa de 3,2 mm de espesor: no se deforma con el fuego
- Pintura para alta temperatura, hasta 650 grados
- La parrilla va directo al fuego y no se dobla ni se desuelda
- 3 años de garantía de fábrica

Entrega:
- Zona norte del GBA (Tigre, Escobar, Pilar, San Fernando, San Isidro, Malvinas Argentinas, José C. Paz, San Miguel): envío sin cargo con nuestro propio flete. Lo coordinamos por la mensajería de la compra.
- Resto del país: lo retirás por nuestro showroom en Benavídez (la dirección te aparece al comprar) o te cotizamos el envío por la mensajería de la compra.

Medidas para elegir: 60 cm hasta 6 personas, 80 cm hasta 10, 100 cm hasta 15 y 120 cm hasta 25.

¿Dudas con la medida? Preguntanos y te decimos cuál te conviene según cuántos son.`;
}

// node descripciones.mjs <id de publicación> → texto listo para pegar
const id = process.argv[2];
const mapa = {
  1844734452: combos.clasico(80), 1844824918: combos.clasico(100), 1844812046: combos.clasico(120), 1844760240: combos.clasico(60),
  1859727432: combos.full(80), 1859521736: combos.full(120), 1859484478: combos.full(60), 1859612762: combos.full(100),
  1437578311: combos.carreton100(), 1437565429: combos.carreton120(),
};
if (id) process.stdout.write(JSON.stringify(descripcion(mapa[id])));
