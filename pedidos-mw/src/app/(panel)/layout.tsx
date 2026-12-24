import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { haySesion } from '@/lib/sesion';

// La página también lo revisa, pero para entonces el esqueleto del panel ya se mostró: sin sesión, acá se corta antes.
export default async function Adentro({ children }: { children: ReactNode }) {
  if (!(await haySesion())) redirect('/entrar');
  return children;
}
