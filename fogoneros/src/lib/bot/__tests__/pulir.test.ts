import { describe, expect, it } from 'vitest';
import { soloPideInfo } from '../pide-info';
import { armarSystem, bloqueTurno, fraseDePase, fraseDeTope } from '../prompt';
import { pulir, sinPrometerYa, sinPuntoAlFinal } from '../pulir';

const DIA = new Date('2026-12-16T15:00:00Z');
const NOCHE = new Date('2026-12-16T23:30:00Z');

describe('sinPuntoAlFinal', () => {
  it.each([
    ['Dale, te cuento.', 'Dale, te cuento'],
    ['Hola. Sale $436.000.', 'Hola. Sale $436.000'],
    ['Dejame ver...', 'Dejame ver...'],
    ['Cuál te gusta?', 'Cuál te gusta?'],
    ['Buenísimo!', 'Buenísimo!'],
  ])('%s', (entra, sale) => expect(sinPuntoAlFinal(entra)).toBe(sale));
});

describe('al cliente nunca se le nombra a Claudia', () => {
  it.each([
    ['El envío te lo confirma Claudia.', 'El envío te lo confirma mi compañera'],
    ['Claudia te escribe mañana', 'Mi compañera te escribe mañana'],
    ['Dale. Claudia lo ve', 'Dale. Mi compañera lo ve'],
    ['Te lo pasa mi compañera Claudia', 'Te lo pasa mi compañera'],
    ['Lo charlás con la Clau', 'Lo charlás con mi compañera'],
  ])('%s', (entra, sale) => expect(pulir(entra, 'Juan')).toBe(sale));

  it('si la clienta se llama Claudia, a ella la sigue tratando por su nombre', () => {
    expect(pulir('Dale Claudia, te cuento: el envío te lo confirma Claudia', 'Claudia Andrea')).toBe('Dale Claudia, te cuento: el envío te lo confirma mi compañera');
  });

  it('el modelo tampoco lee el nombre en las instrucciones, el contexto ni las notas', () => {
    const system = [
      ...armarSystem([{ titulo: 'Envíos', contenido: 'El costo lo confirma Claudia' }], [{ por_que: 'no nombró a Claudia', como: 'lo ve Claudia' }]),
      bloqueTurno({ ahora: DIA, saludo: null, primerContacto: true, audioMandado: true, flyersMandados: true, conPase: true }),
    ];
    expect(JSON.stringify(system)).not.toContain('Claudia');
  });
});

describe('frases de pase', () => {
  it('sólo promete enseguida cuando ella está', () => {
    expect(fraseDePase(DIA)).toBe('Ok, eso te lo va a contestar mi compañera, enseguida se comunica con vos');
    expect(fraseDePase(NOCHE)).not.toMatch(/enseguida/i);
    expect(fraseDeTope(NOCHE)).not.toMatch(/enseguida/i);
    expect(sinPrometerYa(fraseDePase(DIA))).toBe(fraseDePase(NOCHE));
    expect(sinPrometerYa('Dale, ya te escribe mi compañera')).toBe('Dale, apenas pueda te escribe mi compañera');
  });
});

describe('soloPideInfo', () => {
  it.each(['Info', 'info?', 'me pasas valor', 'cuanto sale', 'Cuánto sale el de 80?', 'Hola! Quiero precios y medidas del fogonero', 'Buenas, precio del combo full por favor'])('sí: %s', (t) =>
    expect(soloPideInfo([t])).toBe(true),
  );
  it.each(['Hola', 'cuanto sale el envio a Cordoba?', 'me llega para el viernes?', 'tengo un problema con mi pedido', 'quiero hablar con alguien', 'precio por mayor', ''])('no: %s', (t) =>
    expect(soloPideInfo([t])).toBe(false),
  );
});
