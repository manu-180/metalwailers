import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { levantarBase } from './base-local.mjs';

let base: Awaited<ReturnType<typeof levantarBase>>;
let db: SupabaseClient;

beforeEach(async () => {
  base = await levantarBase({
    datos: {
      mw_pedidos: [
        { cliente: 'Viejo', chat: '549111', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-10-01T10:00:00Z', estado: 'entregado' },
        { cliente: 'Medio', chat: '549111', created_at: '2026-12-02T10:00:00Z' },
        { cliente: 'Nuevo', created_at: '2026-12-03T10:00:00Z', archivado: true },
      ],
    },
  });
  db = createClient(base.url, 'local', { auth: { persistSession: false } });
});

afterEach(() => base.cerrar());

const clientes = (filas: { cliente: string }[] | null) => filas?.map((f) => f.cliente);

describe('la base local contesta como PostgREST', () => {
  it('filtra, ordena y limita', async () => {
    expect(clientes((await db.from('mw_pedidos').select('cliente').eq('archivado', false).order('created_at', { ascending: false })).data)).toEqual(['Medio', 'Viejo']);
    expect(clientes((await db.from('mw_pedidos').select('cliente').eq('chat', '549111').neq('estado', 'entregado').order('created_at').order('id').limit(5)).data)).toEqual(['Medio']);
    expect(clientes((await db.from('mw_pedidos').select('cliente').or('estado.neq.entregado,updated_at.gte.2026-09-01').order('created_at').limit(2)).data)).toEqual(['Viejo', 'Medio']);
    expect(clientes((await db.from('mw_pedidos').select('cliente').or('estado.neq.entregado,updated_at.gte.2026-11-01').order('created_at')).data)).toEqual(['Medio', 'Nuevo']);
  });

  it('busca lo que está vacío y por rango de id', async () => {
    expect(clientes((await db.from('mw_pedidos').select('cliente').is('chat', null)).data)).toEqual(['Nuevo']);
    await db.from('mw_pedidos').insert({ id: '7F3A91C2-7c1e-4b7a-9d53-0c2b8f6e4a11', cliente: 'De la web' });
    const conCodigo = (c: string) => db.from('mw_pedidos').select('cliente').gte('id', `${c}-0000-0000-0000-000000000000`).lte('id', `${c}-ffff-ffff-ffff-ffffffffffff`);
    expect(clientes((await conCodigo('7f3a91c2')).data)).toEqual(['De la web']);
    expect((await conCodigo('7f3a91c3')).data).toEqual([]);
  });

  it('devuelve sólo las columnas pedidas y avisa si una no existe', async () => {
    expect((await db.from('mw_pedidos').select('cliente,chat').eq('cliente', 'Nuevo')).data).toEqual([{ cliente: 'Nuevo', chat: null }]);
    expect((await db.from('mw_pedidos').select('inventada')).error?.message).toContain('inventada');
    expect((await db.from('mw_pedidos').update({ inventada: 1 }).eq('cliente', 'Nuevo')).error?.message).toContain('inventada');
  });

  it('crea con los valores por defecto de la tabla y devuelve una sola fila', async () => {
    const { data, error } = await db.from('mw_pedidos').insert({ cliente: 'Recién' }).select('id,numero,estado,origen,tipos,archivado,created_at').single();
    expect(error).toBeNull();
    expect(data).toMatchObject({ numero: 4, estado: 'pendiente', origen: 'manual', tipos: [], archivado: false });
    expect(data!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(data!.created_at).toMatch(/\+00:00$/);
    expect((await db.from('mw_pedidos').select('id').eq('id', data!.id).maybeSingle()).data).toEqual({ id: data!.id });
    expect((await db.from('mw_pedidos').select('id').eq('cliente', 'Nadie').maybeSingle()).data).toBeNull();
    expect((await db.from('mw_pedidos').select('id').eq('chat', '549111').single()).error?.code).toBe('PGRST116');
  });

  it('un upsert pisa lo que viene, o ignora lo repetido y no devuelve nada', async () => {
    const { data: fila } = await db.from('mw_pedidos').select('id').eq('cliente', 'Medio').single();
    expect((await db.from('mw_pedidos').upsert({ id: fila!.id, cliente: 'Otro' }, { onConflict: 'id' })).error).toBeNull();
    expect((await db.from('mw_pedidos').select('cliente,chat').eq('id', fila!.id).single()).data).toEqual({ cliente: 'Otro', chat: '549111' });

    const reclamar = () => db.from('mw_wa_vistos').upsert({ id: 'A1' }, { onConflict: 'id', ignoreDuplicates: true }).select('id');
    expect((await reclamar()).data).toEqual([{ id: 'A1' }]);
    expect((await reclamar()).data).toEqual([]);
    expect((await db.from('mw_wa_vistos').insert({ id: 'A1' })).error?.code).toBe('23505');
  });

  it('busca por prefijo y por hora', async () => {
    await db.from('mw_wa_vistos').insert([{ id: 'web:ip:a:1', at: '2026-12-01T10:00:00Z' }, { id: 'web:ip:a:2', at: '2026-12-01T12:00:00Z' }, { id: 'web:1', at: '2026-12-01T12:00:00Z' }]);
    expect((await db.from('mw_wa_vistos').select('id').like('id', 'web:ip:%').gte('at', '2026-12-01T11:00:00.000Z')).data).toEqual([{ id: 'web:ip:a:2' }]);
    await db.from('mw_wa_vistos').delete().lt('at', '2026-12-01T11:00:00Z');
    expect(base.tablas.mw_wa_vistos.map((v) => v.id)).toEqual(['web:ip:a:2', 'web:1']);
  });

  it('rechaza lo mismo que rechazan los checks de la base real', async () => {
    const mal = async (fila: object) => (await db.from('mw_pedidos').insert(fila)).error?.message;
    expect(await mal({ cliente: 'X', origen: 'web' })).toContain('mw_pedidos_origen_check');
    expect(await mal({ cliente: 'X', estado: 'cualquiera' })).toContain('mw_pedidos_estado_check');
    expect(await mal({ cliente: '' })).toContain('mw_pedidos_cliente_check');
    expect(await mal({ cliente: 'X'.repeat(121) })).toContain('mw_pedidos_cliente_check');
    expect(await mal({ cliente: 'X', estado: 'frenado' })).toContain('mw_pedidos_frenado_con_motivo');
    expect(await mal({})).toContain('"cliente"');
    expect(await mal({ cliente: 'X', numero: 9 })).toContain('"numero"');
    expect(await mal({ cliente: 'nulo \u0000' })).toContain('Unicode');
    expect(await mal({ cliente: 'emoji partido \ud83d' })).toContain('Unicode');
    expect(await mal({ id: 'no-es-un-uuid', cliente: 'X' })).toContain('uuid');
    expect(await mal([{ cliente: 'X', chat: '1' }, { cliente: 'Y', telefono: '2' }])).toContain('"telefono"');
    expect((await db.from('mw_pedidos').update({ origen: 'web' }).eq('cliente', 'Medio')).error?.message).toContain('mw_pedidos_origen_check');
    expect((await db.from('mw_wa_chats').insert({ chat: '1', motivo: 'otro' })).error?.message).toContain('mw_wa_chats_motivo_check');
    expect(base.tablas.mw_pedidos).toHaveLength(3);
  });

  it('un mensaje necesita su pedido y se va con él', async () => {
    const suelto = { id: 'm1', chat: '549111', pedido_id: crypto.randomUUID() };
    expect((await db.from('mw_wa_mensajes').insert(suelto)).error?.code).toBe('23503');
    const { data } = await db.from('mw_pedidos').select('id').eq('cliente', 'Medio').single();
    expect((await db.from('mw_wa_mensajes').insert({ ...suelto, pedido_id: data!.id })).error).toBeNull();
    await db.from('mw_pedidos').delete().eq('id', data!.id);
    expect(base.tablas.mw_wa_mensajes).toEqual([]);
  });

  it('no deja borrar ni cambiar una tabla entera sin filtro, como Supabase', async () => {
    expect((await db.from('mw_pedidos').delete()).error?.message).toContain('WHERE');
    expect(base.tablas.mw_pedidos).toHaveLength(3);
  });
});
