import { describe, expect, it } from 'vitest';
import { pideQueNoInsistan } from '../no-insistir';

const charla = (...textos: string[]) => textos.map((texto) => ({ autor: 'cliente' as const, texto, transcripcion: null }));

describe('pideQueNoInsistan', () => {
  it.each([
    'Me mandaste cualquier cantidad de mensajes en 4 días',
    'no me mandé msj todos los días',
    'No me escriban más por favor',
    'dejen de mandar mensajes',
    'yo te aviso',
    'Dale, cualquier cosa les aviso',
    'lo estoy pensando',
    'Lo pienso y te confirmo',
    'voy a consultar con mi marido',
    'estoy esperando cobrar',
    'Cuando me decida te escribo',
    'si lo quisiera ya te hubiera escrito',
  ])('corta con "%s"', (texto) => {
    expect(pideQueNoInsistan(charla('Hola, precio del de 80?', texto))).not.toBeNull();
  });

  it('la queja vale aunque después haya escrito otra cosa', () => {
    expect(pideQueNoInsistan(charla('me mandan muchos mensajes', 'bueno, pasame el de 80'))).not.toBeNull();
  });

  it('un gracias después del "te aviso" no lo borra', () => {
    expect(pideQueNoInsistan(charla('lo veo y te aviso', 'Muchas gracias!'))).not.toBeNull();
  });

  it('si después volvió a preguntar, se lo sigue', () => {
    expect(pideQueNoInsistan(charla('te aviso', 'y el de 100 cuánto sale?'))).toBeNull();
  });

  it('lee también los audios', () => {
    expect(pideQueNoInsistan([{ autor: 'cliente', texto: null, transcripcion: 'Dale, te aviso cualquier cosa' }])).not.toBeNull();
  });

  it('no confunde lo que dijimos nosotros', () => {
    expect(pideQueNoInsistan([{ autor: 'bot', texto: 'Dale, te aviso', transcripcion: null }])).toBeNull();
  });

  it.each(['Info', 'Hola! Quiero precios y medidas del fogonero', 'Te escribo por el fogonero de 80', 'no me mandaste el precio', 'No mandan fotos?', 'somos 10, zona Tigre', 'es caro', 'Ok gracias', 'Me gusta el de 120 pero lo veo muy grande con las ruedas', 'siiiii ya lo veo'])(
    'no corta con "%s"',
    (texto) => {
      expect(pideQueNoInsistan(charla(texto))).toBeNull();
    },
  );
});
