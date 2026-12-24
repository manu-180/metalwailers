type Tarea = {
  // Lleva el pedido entero: si atrás espera otra entera, ésta ya no hace falta.
  entera: boolean;
  mandar: () => Promise<{ ok: boolean }>;
  alGuardar?: () => void;
  alFallar: (hayOtraEntera: boolean) => void;
};

export type Cola = ReturnType<typeof crearCola>;

// Los guardados de un mismo pedido salen en fila: si llegaran cruzados, ganaría el viejo.
export function crearCola() {
  const filas = new Map<string, Tarea[]>();
  const oyentes = new Set<() => void>();
  const contar = () => oyentes.forEach((f) => f());

  async function atender(id: string, fila: Tarea[]) {
    while (fila.length > 0) {
      const [tarea, ...resto] = fila;
      if (!tarea.entera || !resto.some((t) => t.entera)) {
        const ok = await tarea.mandar().then(
          (r) => r.ok,
          () => false,
        );
        const hayOtra = fila.slice(1).some((t) => t.entera);
        if (ok) tarea.alGuardar?.();
        else if (!tarea.entera || !hayOtra) tarea.alFallar(hayOtra);
      }
      fila.shift();
    }
    filas.delete(id);
    contar();
  }

  return {
    encolar(id: string, tarea: Tarea) {
      const fila = filas.get(id);
      if (fila) {
        fila.push(tarea);
        return;
      }
      const nueva = [tarea];
      filas.set(id, nueva);
      contar();
      void atender(id, nueva);
    },
    pendientes: () => [...filas.keys()],
    escuchar(f: () => void) {
      oyentes.add(f);
      return () => void oyentes.delete(f);
    },
    terminar: () =>
      new Promise<void>((listo) => {
        const mirar = () => {
          if (filas.size > 0) return;
          oyentes.delete(mirar);
          listo();
        };
        oyentes.add(mirar);
        mirar();
      }),
  };
}
