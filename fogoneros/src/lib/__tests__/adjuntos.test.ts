import { describe, expect, it } from 'vitest';
import { extensionDe, MAX_VIDEO_BYTES, nombreLimpio, rutaDelChat, tipoDeAdjunto, tipoParaSubir } from '../adjuntos';

const CHAT = '3f1c2a4e-1b2c-4d5e-8f90-1234567890ab';
const ARCHIVO = '9a8b7c6d-1111-4222-8333-444455556666';

describe('tipoDeAdjunto', () => {
  it('foto común va como imagen', () => expect(tipoDeAdjunto('image/jpeg', 1000)).toBe('imagen'));
  it('un video chico va como video', () => expect(tipoDeAdjunto('video/mp4', 5_000_000)).toBe('video'));
  it('un video de más de 16 MB va como documento', () => expect(tipoDeAdjunto('video/mp4', MAX_VIDEO_BYTES + 1)).toBe('documento'));
  it('un webm no lo reproduce WhatsApp: documento', () => expect(tipoDeAdjunto('video/webm', 1000)).toBe('documento'));
  it('un HEIC sin convertir va como documento', () => expect(tipoDeAdjunto('image/heic', 1000)).toBe('documento'));
  it('zip, pdf y lo demás van como documento', () => {
    expect(tipoDeAdjunto('application/zip', 1000)).toBe('documento');
    expect(tipoDeAdjunto('application/pdf', 1000)).toBe('documento');
    expect(tipoDeAdjunto('', 1000)).toBe('documento');
  });
});

describe('tipoParaSubir', () => {
  it('respeta los tipos que el bucket sirve', () => {
    expect(tipoParaSubir('image/png')).toBe('image/png');
    expect(tipoParaSubir('video/quicktime')).toBe('video/quicktime');
    expect(tipoParaSubir('application/pdf')).toBe('application/pdf');
  });
  it('un html o un zip se guardan como octet-stream', () => {
    expect(tipoParaSubir('text/html')).toBe('application/octet-stream');
    expect(tipoParaSubir('application/zip')).toBe('application/octet-stream');
  });
});

describe('rutas', () => {
  it('acepta sólo la carpeta del mismo chat', () => {
    expect(rutaDelChat(`salientes/${CHAT}/${ARCHIVO}.jpg`, CHAT)).toBe(true);
    expect(rutaDelChat(`salientes/${ARCHIVO}/${ARCHIVO}.jpg`, CHAT)).toBe(false);
    expect(rutaDelChat(`catalogo/${ARCHIVO}.jpg`, CHAT)).toBe(false);
    expect(rutaDelChat(`salientes/${CHAT}/../x.jpg`, CHAT)).toBe(false);
  });
  it('extensión y nombre seguros', () => {
    expect(extensionDe('Foto.JPEG')).toBe('jpeg');
    expect(extensionDe('sin-extension')).toBe('bin');
    expect(nombreLimpio('../../hola/presupuesto.pdf')).toBe('....holapresupuesto.pdf');
    expect(nombreLimpio('   ')).toBe('archivo');
  });
});
