export type FilaDia = { fecha: string; anuncio_id?: string | null; anuncio: string; campana: string; gasto: number; conversaciones: number };
export type Aporte = { id: string; fecha: string; monto: number; destino: 'meta' | 'mercadolibre' };
export type Estado = { recargo_pct: number | null; presupuesto_dia: number | null; actualizado_at: string | null };

const suma = <T>(lista: T[], de: (x: T) => number) => lista.reduce((s, x) => s + de(x), 0);

export function resumirPauta(filas: FilaDia[], aportes: Aporte[], estado: Estado) {
  // La base devuelve numeric como texto en algunos clientes: todo pasa por Number.
  const gasto = (f: FilaDia) => Number(f.gasto);
  // Null es "todavía sin medir", no cero: la pantalla no puede mostrarlo como si no hubiera interés.
  const pct = estado.recargo_pct === null ? null : Number(estado.recargo_pct);
  const conInteres = 1 + (pct ?? 0) / 100;
  const puso = suma(aportes, (a) => Number(a.monto));
  const pusoMeta = suma(aportes.filter((a) => a.destino === 'meta'), (a) => Number(a.monto));
  const pusoMercadoLibre = puso - pusoMeta;
  const gastado = suma(filas, gasto);
  const interes = pct === null ? null : Math.round((gastado * pct) / 100);
  const salio = gastado + (interes ?? 0);
  const queda = pusoMeta - salio;
  const porDiaPrevisto = Number(estado.presupuesto_dia ?? 0);

  // El color sigue al anuncio por orden de aparición: sumar uno nuevo no repinta los viejos.
  const primero = new Map<string, string>();
  for (const f of filas) {
    const antes = primero.get(f.anuncio);
    if (!antes || f.fecha < antes) primero.set(f.anuncio, f.fecha);
  }
  const anuncios = [...primero.keys()].sort((a, b) => primero.get(a)!.localeCompare(primero.get(b)!) || a.localeCompare(b));

  const agrupar = (lista: FilaDia[]) => ({
    gasto: suma(lista, gasto),
    charlas: suma(lista, (f) => f.conversaciones),
  });

  const dias = [...new Set(filas.map((f) => f.fecha))].sort().map((fecha) => {
    const delDia = filas.filter((f) => f.fecha === fecha);
    return {
      fecha,
      ...agrupar(delDia),
      partes: anuncios
        .map((anuncio) => ({ anuncio, ...agrupar(delDia.filter((f) => f.anuncio === anuncio)) }))
        .filter((p) => p.gasto > 0),
    };
  });

  const porAnuncio = anuncios
    .map((anuncio) => {
      const suyas = filas.filter((f) => f.anuncio === anuncio);
      const total = agrupar(suyas);
      const porDia = [...new Set(suyas.map((f) => f.fecha))]
        .sort()
        .reverse()
        .map((fecha) => ({ fecha, ...agrupar(suyas.filter((f) => f.fecha === fecha)) }))
        .filter((d) => d.gasto > 0);
      return { anuncio, campana: suyas[0].campana, ...total, costo: total.charlas ? total.gasto / total.charlas : null, porDia };
    })
    .sort((a, b) => b.gasto - a.gasto);

  const charlas = suma(filas, (f) => f.conversaciones);
  return {
    pct,
    interes,
    salio,
    queda,
    puso,
    pusoMeta,
    pusoMercadoLibre,
    gastado,
    diasQueAlcanza: porDiaPrevisto > 0 ? Math.max(0, Math.floor(queda / (porDiaPrevisto * conInteres))) : null,
    porDiaPrevisto,
    charlas,
    costoPorCharla: charlas ? gastado / charlas : null,
    anuncios,
    dias,
    porAnuncio,
  };
}

export type Resumen = ReturnType<typeof resumirPauta>;
