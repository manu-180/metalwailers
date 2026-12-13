-- Sección Campaña: lo que puso Santi y lo que Meta gastó, día por día.
create table if not exists public.fg_pauta_dia (
  fecha date not null,
  anuncio_id text not null,
  anuncio text not null,
  campana text not null,
  gasto numeric(14,2) not null default 0,
  impresiones integer not null default 0,
  clics integer not null default 0,
  conversaciones integer not null default 0,
  primary key (fecha, anuncio_id)
);

create table if not exists public.fg_pauta_aportes (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  monto numeric(14,2) not null check (monto > 0),
  destino text not null default 'meta' check (destino in ('meta', 'mercadolibre')),
  creado timestamptz not null default now()
);

-- recargo_pct: lo que la tarjeta cobra de más sobre el gasto de Meta. Null = todavía sin medir, no se muestra.
create table if not exists public.fg_pauta_estado (
  id smallint primary key default 1 check (id = 1),
  recargo_pct numeric(6,2) check (recargo_pct >= 0),
  presupuesto_dia numeric(14,2),
  tope numeric(14,2),
  gastado_tope numeric(14,2),
  actualizado_at timestamptz,
  intento_at timestamptz
);

insert into public.fg_pauta_estado (id) values (1) on conflict do nothing;
insert into public.fg_pauta_aportes (fecha, monto, destino)
select * from (values (date '2026-12-01', 500000::numeric, 'meta'), (date '2026-12-09', 100000::numeric, 'mercadolibre')) v
where not exists (select 1 from public.fg_pauta_aportes);

alter table public.fg_pauta_dia enable row level security;
alter table public.fg_pauta_aportes enable row level security;
alter table public.fg_pauta_estado enable row level security;

create policy fg_pauta_dia_equipo on public.fg_pauta_dia for select to authenticated using ((select public.fg_es_equipo()));
create policy fg_pauta_aportes_equipo on public.fg_pauta_aportes for select to authenticated using ((select public.fg_es_equipo()));
create policy fg_pauta_estado_equipo on public.fg_pauta_estado for select to authenticated using ((select public.fg_es_equipo()));

revoke all on public.fg_pauta_dia, public.fg_pauta_aportes, public.fg_pauta_estado from anon, authenticated;
grant select on public.fg_pauta_dia, public.fg_pauta_aportes, public.fg_pauta_estado to authenticated;
grant all on public.fg_pauta_dia, public.fg_pauta_aportes, public.fg_pauta_estado to service_role;
