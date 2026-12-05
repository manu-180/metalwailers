import { describe, expect, it } from 'vitest';
import { armarReporte, ventanaDelDia } from '../reporte-texto';

describe('ventanaDelDia', () => {
  it('a las 00:00 de Buenos Aires reporta el día que cerró', () => {
    expect(ventanaDelDia(new Date('2026-12-03T03:00:00Z'))).toEqual({
      fecha: 'Miércoles, 2 de diciembre',
      desde: '2026-12-02T03:00:00.000Z',
      hasta: '2026-12-03T03:00:00.000Z',
    });
  });

  it('un cron atrasado unos minutos sigue reportando el mismo día', () => {
    expect(ventanaDelDia(new Date('2026-12-03T03:20:00Z')).desde).toBe('2026-12-02T03:00:00.000Z');
  });
});

describe('armarReporte', () => {
  it('arma el resumen con un emoji por dato', () => {
    expect(armarReporte('Martes, 2 de diciembre', { contactosNuevos: 17, deLaCampana: 14, respuestasDelBot: 71, charlasDeClaudia: 9, charlasDeClaudiaDeAntes: 4, ventas: 0, ventasMonto: 0 })).toBe(
      '🔥 *Resumen del día de Fogoneros MW*\n📅 Martes, 2 de diciembre\n\n👤 17 contactos nuevos\n📣 14 vinieron de la campaña\n🤖 71 respuestas del bot\n🙋‍♀️ Claudia atendió 9 charlas (4 de días anteriores)\n\nhttps://app.metalwailers.com',
    );
  });

  it('las ventas del día van primero, con el monto si se cargó', () => {
    const base = { contactosNuevos: 3, deLaCampana: 2, respuestasDelBot: 9, charlasDeClaudia: 1, charlasDeClaudiaDeAntes: 0 };
    expect(armarReporte('Jueves', { ...base, ventas: 2, ventasMonto: 370000 })).toContain('\n\n💰 2 ventas por $ 370.000\n👤 3 contactos nuevos');
    expect(armarReporte('Jueves', { ...base, ventas: 1, ventasMonto: 0 })).toContain('💰 1 venta\n');
  });

  it('un día sin contactos no muestra la línea de la campaña', () => {
    const texto = armarReporte('Lunes, 1 de diciembre', { contactosNuevos: 0, deLaCampana: 0, respuestasDelBot: 1, charlasDeClaudia: 1, charlasDeClaudiaDeAntes: 1, ventas: 0, ventasMonto: 0 });
    expect(texto).toContain('👤 No entraron contactos nuevos');
    expect(texto).not.toContain('📣');
    expect(texto).toContain('🤖 1 respuesta del bot');
    expect(texto).toContain('Claudia atendió 1 charla (1 de un día anterior)\n');
  });

  it('sin charlas de Claudia lo dice claro', () => {
    const texto = armarReporte('Lunes', { contactosNuevos: 2, deLaCampana: 2, respuestasDelBot: 5, charlasDeClaudia: 0, charlasDeClaudiaDeAntes: 0, ventas: 0, ventasMonto: 0 });
    expect(texto).toContain('Claudia no atendió charlas');
  });
});
