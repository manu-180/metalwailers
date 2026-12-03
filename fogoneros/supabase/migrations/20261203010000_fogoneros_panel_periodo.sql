-- Panel por período (03/12): leads nuevos, charlas, de la campaña y atendidas por Claudia en una
-- ventana [desde, hasta), contra la ventana anterior del mismo largo, más la serie de leads.
-- La anterior arranca en p_ant_desde si viene ("hoy" se compara con ayer hasta la misma hora);
-- si no, termina justo donde empieza la actual.
-- Lead = chat que nació en la ventana y donde el cliente escribió, sin contar el número propio
-- (la misma cuenta que el resumen diario de src/lib/reporte.ts).

create index if not exists fg_chats_creado_idx on public.fg_chats (creado);

create function public.fg_panel(p_desde timestamptz, p_hasta timestamptz, p_por_hora boolean default false,
  p_ant_desde timestamptz default null)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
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
             where m.autor = 'humano' and m.creado >= v.desde and m.creado < v.hasta) as claudia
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
    'actual', (select jsonb_build_object('leads', leads, 'campana', campana, 'charlas', charlas, 'claudia', claudia)
                 from totales where v = 'actual'),
    'anterior', (select jsonb_build_object('leads', leads, 'campana', campana, 'charlas', charlas, 'claudia', claudia)
                   from totales where v = 'anterior'),
    'serie', (select coalesce(jsonb_agg(jsonb_build_object(
                 'inicio', to_char(inicio, case when p_por_hora then 'YYYY-MM-DD"T"HH24' else 'YYYY-MM-DD' end),
                 'leads', leads) order by inicio), '[]'::jsonb) from serie)
  );
$$;

revoke all on function public.fg_panel(timestamptz, timestamptz, boolean, timestamptz) from public, anon;
grant execute on function public.fg_panel(timestamptz, timestamptz, boolean, timestamptz) to authenticated, service_role;
