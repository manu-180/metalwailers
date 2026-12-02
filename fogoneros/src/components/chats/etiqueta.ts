import type { Etiqueta } from '@/lib/tipos';

export const COLOR_ETIQUETA: Record<Etiqueta, string> = {
  interesado: 'bg-alta text-tinta',
  presupuesto: 'bg-alta text-tinta',
  coordinando: 'bg-brasa-fondo text-brasa-texto',
  vendido: 'bg-exito text-fondo',
  no_responde: 'bg-peligro-fondo text-tinta-2',
  descartado: 'bg-peligro-fondo text-tinta-2',
};
