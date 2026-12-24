import { describe, expect, it, vi } from 'vitest';
import { crearCola } from './cola';

type Respuesta = { ok: boolean };

function servidor() {
  const llamadas: { que: string; responder: (r: Respuesta) => void; cortar: () => void }[] = [];
  return {
    llamadas,
    que: () => llamadas.map((l) => l.que),
    mandar: (que: string) => () => new Promise<Respuesta>((responder, romper) => llamadas.push({ que, responder, cortar: () => romper(new Error('sin red')) })),
  };
}

const asentar = () => new Promise((r) => setTimeout(r));
const BIEN = { ok: true };
const MAL = { ok: false };

describe('la cola de guardado', () => {
  it('manda en el momento y avisa que quedó guardado', async () => {
    const cola = crearCola();
    const s = servidor();
    const alGuardar = vi.fn();
    const alFallar = vi.fn();
    cola.encolar('a', { entera: true, mandar: s.mandar('1'), alGuardar, alFallar });
    expect(s.que()).toEqual(['1']);
    expect(cola.pendientes()).toEqual(['a']);
    s.llamadas[0].responder(BIEN);
    await asentar();
    expect(alGuardar).toHaveBeenCalledTimes(1);
    expect(alFallar).not.toHaveBeenCalled();
    expect(cola.pendientes()).toEqual([]);
  });

  it('lo de un mismo pedido sale en fila y lo de otro no espera', async () => {
    const cola = crearCola();
    const s = servidor();
    const alFallar = vi.fn();
    cola.encolar('a', { entera: false, mandar: s.mandar('a1'), alFallar });
    cola.encolar('a', { entera: false, mandar: s.mandar('a2'), alFallar });
    cola.encolar('b', { entera: true, mandar: s.mandar('b1'), alFallar });
    await asentar();
    expect(s.que()).toEqual(['a1', 'b1']);
    s.llamadas[0].responder(BIEN);
    await asentar();
    expect(s.que()).toEqual(['a1', 'b1', 'a2']);
  });

  it('saltea la versión que no llegó a salir si atrás hay una más nueva', async () => {
    const cola = crearCola();
    const s = servidor();
    const guardadas: string[] = [];
    const version = (que: string) => ({ entera: true, mandar: s.mandar(que), alGuardar: () => void guardadas.push(que), alFallar: vi.fn() });
    cola.encolar('a', version('1'));
    cola.encolar('a', version('2'));
    cola.encolar('a', version('3'));
    s.llamadas[0].responder(BIEN);
    await asentar();
    expect(s.que()).toEqual(['1', '3']);
    s.llamadas[1].responder(BIEN);
    await asentar();
    expect(guardadas).toEqual(['1', '3']);
    expect(cola.pendientes()).toEqual([]);
  });

  it('si falla una versión y atrás hay otra, no molesta: la que sigue lleva todo', async () => {
    const cola = crearCola();
    const s = servidor();
    const primera = vi.fn();
    const segunda = vi.fn();
    cola.encolar('a', { entera: true, mandar: s.mandar('1'), alFallar: primera });
    cola.encolar('a', { entera: true, mandar: s.mandar('2'), alFallar: segunda });
    s.llamadas[0].responder(MAL);
    await asentar();
    s.llamadas[1].responder(MAL);
    await asentar();
    expect(primera).not.toHaveBeenCalled();
    expect(segunda.mock.calls).toEqual([[false]]);
  });

  it('un corte es una falla, y lo que venga después sale igual', async () => {
    const cola = crearCola();
    const s = servidor();
    const alFallar = vi.fn();
    cola.encolar('a', { entera: true, mandar: s.mandar('1'), alFallar });
    s.llamadas[0].cortar();
    await asentar();
    expect(alFallar).toHaveBeenCalledTimes(1);
    cola.encolar('a', { entera: true, mandar: s.mandar('2'), alFallar });
    expect(s.que()).toEqual(['1', '2']);
  });

  it('un comprobante no se saltea, y si falla avisa que atrás espera el pedido entero', async () => {
    const cola = crearCola();
    const s = servidor();
    const comprobante = vi.fn();
    const entero = vi.fn();
    cola.encolar('a', { entera: true, mandar: s.mandar('1'), alFallar: entero });
    cola.encolar('a', { entera: false, mandar: s.mandar('comprobante'), alFallar: comprobante });
    cola.encolar('a', { entera: true, mandar: s.mandar('2'), alFallar: entero });
    s.llamadas[0].responder(BIEN);
    await asentar();
    s.llamadas[1].responder(MAL);
    await asentar();
    expect(comprobante.mock.calls).toEqual([[true]]);
    expect(s.que()).toEqual(['1', 'comprobante', '2']);
    expect(entero).not.toHaveBeenCalled();
  });

  it('lo que se encola al fallar va último y reemplaza a la versión que esperaba', async () => {
    const cola = crearCola();
    const s = servidor();
    cola.encolar('a', {
      entera: false,
      mandar: s.mandar('comprobante'),
      alFallar: () => cola.encolar('a', { entera: true, mandar: s.mandar('corregida'), alFallar: vi.fn() }),
    });
    cola.encolar('a', { entera: true, mandar: s.mandar('1'), alFallar: vi.fn() });
    s.llamadas[0].responder(MAL);
    await asentar();
    expect(s.que()).toEqual(['comprobante', 'corregida']);
    s.llamadas[1].responder(BIEN);
    await asentar();
    expect(cola.pendientes()).toEqual([]);
  });

  it('avisa a quien escucha cuando cambia lo que falta guardar', async () => {
    const cola = crearCola();
    const s = servidor();
    const vistos: number[] = [];
    const dejar = cola.escuchar(() => vistos.push(cola.pendientes().length));
    cola.encolar('a', { entera: true, mandar: s.mandar('a'), alFallar: vi.fn() });
    cola.encolar('b', { entera: true, mandar: s.mandar('b'), alFallar: vi.fn() });
    s.llamadas[0].responder(BIEN);
    s.llamadas[1].responder(BIEN);
    await asentar();
    dejar();
    cola.encolar('a', { entera: true, mandar: s.mandar('a'), alFallar: vi.fn() });
    expect(vistos).toEqual([1, 2, 1, 0]);
  });

  it('terminar espera a que no quede nada por guardar', async () => {
    const cola = crearCola();
    const s = servidor();
    await cola.terminar();
    cola.encolar('a', { entera: true, mandar: s.mandar('a'), alFallar: vi.fn() });
    cola.encolar('b', { entera: true, mandar: s.mandar('b'), alFallar: vi.fn() });
    const listo = vi.fn();
    void cola.terminar().then(listo);
    s.llamadas[0].responder(BIEN);
    await asentar();
    expect(listo).not.toHaveBeenCalled();
    s.llamadas[1].responder(MAL);
    await asentar();
    expect(listo).toHaveBeenCalledTimes(1);
  });
});
