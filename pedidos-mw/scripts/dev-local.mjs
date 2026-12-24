// Levanta el panel en local con una clave de prueba propia, para no leer la real de la bóveda. Se entra con "local".
//   npm run local    con una base y un WhatsApp de mentira, sin ningún secreto. La hoja de WhatsApp arranca conectada; con
//                    WA=caida, WA=sin-vincular o WA=sin-configurar adelante se ve en los otros estados.
//   npm run local -- --compilado    lo mismo, compilado como en producción: tarda en arrancar y después vuela.
//                    Con --ya-compilado arranca con lo último que se compiló.
//   envkit run --only NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY -- node scripts/dev-local.mjs    con la base de verdad
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { levantarBase } from './base-local.mjs';
import { datosLocales } from './pedidos-demo.mjs';
import { levantarWhatsApp } from './whatsapp-local.mjs';

const raiz = path.resolve(import.meta.dirname, '..');
const next = path.join(raiz, 'node_modules', 'next', 'dist', 'bin', 'next');
const puerto = process.env.PORT ?? '3210';
const yaCompilado = process.argv.includes('--ya-compilado');
const compilado = yaCompilado || process.argv.includes('--compilado');

// Pisa todas las claves, también las que ya estén en el entorno: en este modo no se habla con nada de verdad.
async function deMentira() {
  const como = process.env.WA ?? 'conectado';
  const datos = datosLocales();
  if (como === 'sin-vincular') datos.mw_wa_conexion = [];
  // NEXT_PUBLIC_SUPABASE_URL queda escrita en lo compilado: con un puerto al azar, el próximo arranque no encontraría la base.
  const base = await levantarBase({ datos, puerto: compilado ? 3211 : 0 });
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

const conBaseLocal = process.argv.includes('--base-local');
const env = { ...process.env, ...(conBaseLocal ? await deMentira() : {}), MW_PEDIDOS_CLAVE: 'local', MW_PEDIDOS_SECRETO: 'solo-para-desarrollo-local' };
const opciones = { cwd: raiz, stdio: 'inherit', env };
if (compilado && !yaCompilado && spawnSync(process.execPath, [next, 'build'], opciones).status !== 0) process.exit(1);

// Con la base de verdad sólo se atiende a esta máquina: la clave es "local" y cualquiera de la misma red podría entrar.
const hijo = spawn(process.execPath, [next, compilado ? 'start' : 'dev', '-p', puerto, ...(conBaseLocal ? [] : ['-H', '127.0.0.1'])], opciones);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => hijo.kill(s));
hijo.on('exit', (codigo) => process.exit(codigo ?? 0));
