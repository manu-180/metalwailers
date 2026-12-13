import type { Metadata } from 'next';
import { Campana } from '@/components/campana/vista';
import { hoyAR } from '@/lib/periodo';
import { leerPauta } from '@/lib/queries';
import { accesoActual } from '@/lib/sesion';

export const metadata: Metadata = {
  title: 'Campaña',
  description: 'Cuánta plata entró a la publicidad de Fogoneros MW y en qué anuncio se va cada día.',
  alternates: { canonical: '/campana' },
};

const HORAS_VIEJO = 6;

export default async function PaginaCampana() {
  const [{ filas, aportes, estado, horasSinActualizar: horas }, acceso] = await Promise.all([leerPauta(), accesoActual()]);
  return (
    <Campana
      filas={filas}
      aportes={aportes}
      estado={estado}
      hoy={hoyAR()}
      horasSinActualizar={horas}
      viejo={horas === null || horas > HORAS_VIEJO}
      puedeAnotar={acceso.estado === 'ok' && acceso.nombre === 'Manuel'}
    />
  );
}
