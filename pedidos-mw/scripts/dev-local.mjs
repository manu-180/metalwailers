// Levanta el panel en local con una clave de prueba propia, para no leer la real de la bóveda. Se entra con "local".
//   npm run local    con una base y un WhatsApp de mentira, sin ningún secreto. La hoja de WhatsApp arranca conectada; con
//                    WA=caida, WA=sin-vincular o WA=sin-configurar adelante se ve en los otros estados.
//   envkit run --only NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY -- node scripts/dev-local.mjs    con la base de verdad
import { spawn } from 'node:child_process';
import path from 'node:path';
import { levantarBase } from './base-local.mjs';
import { datosLocales } from './pedidos-demo.mjs';
import { levantarWhatsApp } from './whatsapp-local.mjs';

const raiz = path.resolve(import.meta.dirname, '..');
const next = path.join(raiz, 'node_modules', 'next', 'dist', 'bin', 'next');
const puerto = process.env.PORT ?? '3210';

// Pisa todas las claves, también las que ya estén en el entorno: en este modo no se habla con nada de verdad.
async function deMentira() {
  const como = process.env.WA ?? 'conectado';
  const datos = datosLocales();
  if (como === 'sin-vincular') datos.mw_wa_conexion = [];
  const base = await levantarBase({ datos });
  const wa = await levantarWhatsApp({ conectado: como === 'conectado' });
  console.log(`Base local en ${base.url}/rest/v1/mw_pedidos`);
  return {
    NEXT_PUBLIC_SUPABASE_URL: base.url,
    SUPABASE_SERVICE_ROLE_KEY: 'local',
    MW_WA_URL: como === 'sin-configurar' ? '' : wa.url,
    MW_WA_KEY: 'local',
    MW_WA_INSTANCIA: 'metalwailers-local',
    MW_WA_WEBHOOK_TOKEN: 'solo-para-desarrollo-local-no-es-un-secreto',
    MW_WEBHOOK_URL: `http://localhost:${puerto}/api/webhook/whatsapp`,
    ANTHROPIC_API_KEY: '',
    GROQ_API_KEY: '',
  };
}

const hijo = spawn(process.execPath, [next, 'dev', '-p', puerto], {
  cwd: raiz,
  stdio: 'inherit',
  env: { ...process.env, ...(process.argv.includes('--base-local') ? await deMentira() : {}), MW_PEDIDOS_CLAVE: 'local', MW_PEDIDOS_SECRETO: 'solo-para-desarrollo-local' },
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => hijo.kill(s));
hijo.on('exit', (codigo) => process.exit(codigo ?? 0));
