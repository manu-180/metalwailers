// Siembra (o borra) los pedidos de prueba. Sólo toca filas con es_demo = true.
//   envkit run -- node scripts/demo.mjs          vuelve a sembrar
//   envkit run -- node scripts/demo.mjs --borrar  los saca todos
import { createClient } from '@supabase/supabase-js';
import { PEDIDOS, hoy } from './pedidos-demo.mjs';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function conReintento(nombre, hacer) {
  for (let i = 1; ; i++) {
    const { error } = await hacer();
    if (!error) return;
    if (i === 5) throw new Error(`${nombre}: ${error.message}`);
    await new Promise((r) => setTimeout(r, 1500));
  }
}

await conReintento('borrar', () => db.from('mw_pedidos').delete().eq('es_demo', true));
if (process.argv.includes('--borrar')) {
  console.log('Pedidos de prueba borrados');
} else {
  await conReintento('sembrar', () => db.from('mw_pedidos').insert(PEDIDOS));
  console.log(`${PEDIDOS.length} pedidos de prueba sembrados para el ${hoy}`);
}
