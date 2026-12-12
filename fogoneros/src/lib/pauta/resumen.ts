export type FilaDia = { fecha: string; anuncio: string; campana: string; gasto: number; conversaciones: number };
export type Aporte = { id: string; fecha: string; monto: number; destino: 'meta' | 'mercadolibre' };
export type Estado = { recargo_pct: number | null; presupuesto_dia: number | null; actualizado_at: string | null };

const suma = <T>(lista: T[], de: (x: T) => number) => lista.reduce((s, x) => s + de(x), 0);

export function resumirPauta(filas: FilaDia[], aportes: Aporte[], estado: Estado) {
  // La base devuelve numeric como texto en algunos clientes: todo pasa por Number.
  const gasto = (f: FilaDia) => Number(f.gasto);
  const recargo = Number(estado.recargo_pct ?? 0);
  const puso = suma(aportes, (a) => Number(a.monto));
  const pusoMeta = suma(aportes.filter((a) => a.destino === 'meta'), (a) => Number(a.monto));
  const pusoMercadoLibre = puso - pusoMeta;
  const llegaMeta = Math.round(pusoMeta / (1 + recargo / 100));
  const gastado = suma(filas, gasto);
  const quedaMeta = llegaMeta - gastado;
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
      return { anuncio, campana: suyas[0].campana, ...total, costo: total.charlas ? total.gasto / total.charlas : null };
    })
    .sort((a, b) => b.gasto - a.gasto);

  const charlas = suma(filas, (f) => f.conversaciones);
  return {
    recargo,
    puso,
    pusoMeta,
    pusoMercadoLibre,
    llegaMeta,
    gastado,
    quedaMeta,
    diasQueAlcanza: porDiaPrevisto > 0 ? Math.max(0, Math.floor(quedaMeta / porDiaPrevisto)) : null,
    porDiaPrevisto,
    charlas,
    costoPorCharla: charlas ? gastado / charlas : null,
    anuncios,
    dias,
    porAnuncio,
  };
}

export type Resumen = ReturnType<typeof resumirPauta>;
