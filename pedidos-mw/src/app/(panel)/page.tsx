import { redirect } from 'next/navigation';
import { Panel } from '@/components/panel';
import { traerPedidos } from '@/lib/base';
import { haySesion } from '@/lib/sesion';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  if (!(await haySesion())) redirect('/entrar');
  const { pedidos, hoy, demo } = await traerPedidos();
  return <Panel inicial={pedidos} hoy={hoy} demo={demo} />;
}
