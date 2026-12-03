-- Ventas, interés y señales para la campaña (03/12).
-- Claudia marca la venta, el bot lee qué tan cerca está cada charla de comprar, y las dos
-- cosas salen como señales hacia APEX, que las usa para decirle a Meta qué gente buscar.

alter table public.fg_chats
  add column anuncio_id text check (anuncio_id ~ '^[0-9]{5,25}$'),
  add column ctwa_clid text check (char_length(ctwa_clid) <= 512),
  add column etiqueta_at timestamptz,
  add column interes text check (interes in ('interesado', 'negociando')),
  add column interes_motivo text check (char_length(interes_motivo) <= 300),
  add column interes_at timestamptz,
  add column interes_hasta timestamptz,
  add column venta_at timestamptz,
  add column venta_monto numeric(14, 2) check (venta_monto is null or (venta_monto > 0 and venta_monto <= 100000000000)),
  add column venta_por text check (char_length(venta_por) <= 80),
  add column venta_aviso_at timestamptz;

comment on column public.fg_chats.anuncio_id is 'Id del anuncio de Meta que abrió el chat (externalAdReply.sourceId).';
comment on column public.fg_chats.interes is 'Lo que leyó el bot de la charla. Nunca baja: una señal ya mandada no se retira.';
comment on column public.fg_chats.interes_hasta is 'El ultimo_at que cubrió la última lectura: si la charla siguió, se vuelve a leer.';
comment on column public.fg_chats.venta_aviso_at is 'Cuándo salió el aviso de venta a Santi. Null con venta_at puesto = falta avisar.';

create index fg_chats_venta_idx on public.fg_chats (venta_at) where venta_at is not null;
create index fg_chats_venta_sin_aviso_idx on public.fg_chats (venta_at) where venta_at is not null and venta_aviso_at is null;

create or replace function public.fg_chat_etiquetado() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.etiqueta is distinct from old.etiqueta then
    new.etiqueta_at := now();
  end if;
  return new;
end $$;

create trigger fg_chat_etiquetado before update of etiqueta on public.fg_chats
  for each row execute function public.fg_chat_etiquetado();

-- Una fila por chat y etapa: lo que ya salió no vuelve a salir.
create table public.fg_senales (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.fg_chats (id) on delete cascade,
  etapa text not null check (etapa in ('interesado', 'negociando', 'compro')),
  valor numeric(14, 2),
  ocurrido_en timestamptz not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviada', 'error')),
  intentos smallint not null default 0,
  error text,
  enviada_at timestamptz,
  creado timestamptz not null default now(),
  unique (chat_id, etapa)
);

create index fg_senales_pendientes_idx on public.fg_senales (creado) where estado = 'pendiente';

alter table public.fg_senales enable row level security;
create policy fg_senales_lee on public.fg_senales for select to authenticated
  using ((select public.fg_es_equipo()));
revoke all on public.fg_senales from anon;
grant select on public.fg_senales to authenticated;
grant all on public.fg_senales to service_role;

-- fg_panel suma las ventas del período (cantidad y monto).
create or replace function public.fg_panel(p_desde timestamptz, p_hasta timestamptz, p_por_hora boolean default false,
  p_ant_desde timestamptz default null)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not (select public.fg_es_equipo()) then
    raise exception 'sin acceso' using errcode = '42501';
  end if;
  if p_hasta <= p_desde or p_hasta - p_desde > interval '401 days'
     or (p_por_hora and p_hasta - p_desde > interval '25 hours')
     or (p_ant_desde is not null and abs(extract(epoch from (p_desde - p_ant_desde))) > 401 * 86400) then
    raise exception 'período inválido' using errcode = '22023';
  end if;
  return (
  with propio as (
    select nullif(regexp_replace(coalesce(wa_numero, ''), '\D', '', 'g'), '') as n
      from public.fg_config where id = 1
  ), ventanas as (
    select 'actual' as v, p_desde as desde, p_hasta as hasta
    union all
    select 'anterior', coalesce(p_ant_desde, p_desde - (p_hasta - p_desde)),
           coalesce(p_ant_desde, p_desde - (p_hasta - p_desde)) + (p_hasta - p_desde)
  ), leads as (
    select c.id, c.creado, c.origen
      from public.fg_chats c
     where c.creado >= (select min(desde) from ventanas) and c.creado < p_hasta
       and exists (select 1 from public.fg_mensajes m where m.chat_id = c.id and m.autor = 'cliente')
       and regexp_replace(coalesce(c.telefono, ''), '\D', '', 'g') is distinct from (select n from propio)
  ), totales as (
    select v.v,
           (select count(*) from leads l where l.creado >= v.desde and l.creado < v.hasta) as leads,
           (select count(*) from leads l where l.creado >= v.desde and l.creado < v.hasta and l.origen is not null) as campana,
           (select count(distinct m.chat_id) from public.fg_mensajes m
             where m.autor = 'cliente' and m.creado >= v.desde and m.creado < v.hasta) as charlas,
           (select count(distinct m.chat_id) from public.fg_mensajes m
             where m.autor = 'humano' and m.creado >= v.desde and m.creado < v.hasta) as claudia,
           (select count(*) from public.fg_chats c where c.venta_at >= v.desde and c.venta_at < v.hasta) as ventas,
           (select coalesce(sum(c.venta_monto), 0) from public.fg_chats c
             where c.venta_at >= v.desde and c.venta_at < v.hasta) as ventas_monto
      from ventanas v
  ), cubetas as (
    select g as inicio
      from generate_series(
        date_trunc(case when p_por_hora then 'hour' else 'day' end, p_desde at time zone 'America/Argentina/Buenos_Aires'),
        (p_hasta - interval '1 second') at time zone 'America/Argentina/Buenos_Aires',
        case when p_por_hora then interval '1 hour' else interval '1 day' end
      ) g
  ), serie as (
    select cu.inicio,
           (select count(*) from leads l
             where l.creado >= p_desde
               and date_trunc(case when p_por_hora then 'hour' else 'day' end,
                              l.creado at time zone 'America/Argentina/Buenos_Aires') = cu.inicio) as leads
      from cubetas cu
  )
  select jsonb_build_object(
    'actual', (select jsonb_build_object('leads', leads, 'campana', campana, 'charlas', charlas, 'claudia', claudia,
                 'ventas', ventas, 'ventas_monto', ventas_monto)
                 from totales where v = 'actual'),
    'anterior', (select jsonb_build_object('leads', leads, 'campana', campana, 'charlas', charlas, 'claudia', claudia,
                   'ventas', ventas, 'ventas_monto', ventas_monto)
                   from totales where v = 'anterior'),
    'serie', (select coalesce(jsonb_agg(jsonb_build_object(
                 'inicio', to_char(inicio, case when p_por_hora then 'YYYY-MM-DD"T"HH24' else 'YYYY-MM-DD' end),
                 'leads', leads) order by inicio), '[]'::jsonb) from serie)
  )
  );
end
$$;
