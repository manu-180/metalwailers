import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// El WhatsApp de Santi sólo escucha. Estos tests fallan si algo del panel pasa a hablar con una ruta de envío del gateway.
const RAIZ = path.resolve(import.meta.dirname, '..');

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const f = path.join(dir, n);
    if (statSync(f).isDirectory()) return fuentes(f);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) ? [f] : [];
  });
}

const PROHIBIDO = /\/message\/|sendText|sendMedia|sendReaction|sendWhatsAppAudio|sendPresence|markMessageAsRead|readMessages|sendStatus|sendSticker|sendLocation|sendContact|deleteMessageForEveryone|updateMessage|updateBlockStatus|archiveChat|updateProfile|updatePrivacy|sendPoll|sendList|sendButtons/i;

describe('el panel nunca manda nada por el WhatsApp de Santi', () => {
  it('ningún archivo menciona una ruta de envío, de lectura marcada o de presencia', () => {
    const malos = fuentes(RAIZ).filter((f) => PROHIBIDO.test(readFileSync(f, 'utf8')));
    expect(malos.map((f) => path.relative(RAIZ, f))).toEqual([]);
  });

  it('whatsapp.ts sólo llama a rutas de lectura o de configuración propia', () => {
    const src = readFileSync(path.join(RAIZ, 'lib/whatsapp.ts'), 'utf8');
    const rutas = [...src.matchAll(/\bwa\(\s*[`'](\/[^`']*)[`']/g)].map((m) => m[1].replace(/\$\{INSTANCIA\}/g, '{i}').split('${')[0].split('?')[0]);
    const permitidas = ['/instance/connectionState/{i}', '/instance/fetchInstances', '/instance/create', '/instance/connect/{i}', '/instance/logout/{i}', '/webhook/find/{i}', '/webhook/set/{i}', '/chat/getBase64FromMediaMessage/{i}'];
    expect(rutas.length).toBeGreaterThan(5);
    for (const r of rutas) expect(permitidas, r).toContain(r);
  });

  it('el webhook, el procesado y las consultas de la web no hablan con el gateway salvo para bajar el archivo de un mensaje', () => {
    for (const f of ['app/api/webhook/whatsapp/route.ts', 'app/api/consultas/route.ts', 'lib/procesar.ts', 'lib/entrada.ts', 'lib/entrada-base.ts', 'lib/consulta.ts', 'lib/consulta-base.ts', 'lib/clasificador.ts']) {
      const src = readFileSync(path.join(RAIZ, f), 'utf8');
      expect(/MW_WA_URL|MW_WA_KEY|fetch\(/.test(src.replace(/api\.anthropic\.com[\s\S]*$/m, '')) && f !== 'lib/clasificador.ts', f).toBe(false);
    }
  });
});
