-- Catálogo del bot (03/12): fotos, videos y fichas de cada combo, que el bot manda
-- cuando la charla se centra en un producto. Los archivos viven en el bucket privado
-- `fogoneros`, carpeta catalogo/, y salen por URL firmada hacia el gateway.

create table public.fg_productos (
  clave text primary key check (clave ~ '^[a-z0-9-]{2,40}$'),
  nombre text not null check (char_length(nombre) between 1 and 120),
  link text check (link is null or (link ~ '^https://' and char_length(link) <= 500)),
  orden int not null default 0,
  activo boolean not null default true,
  creado timestamptz not null default now()
);

create table public.fg_producto_medios (
  id uuid primary key default gen_random_uuid(),
  producto text not null references public.fg_productos (clave) on delete cascade on update cascade,
  tipo text not null check (tipo in ('imagen', 'video')),
  path text not null check (path ~ '^catalogo/[A-Za-z0-9._-]+$'),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'video/mp4')),
  orden int not null default 0,
  unique (producto, path)
);

create index fg_producto_medios_producto_idx on public.fg_producto_medios (producto, orden);

alter table public.fg_chats
  add column productos_enviados text[] not null default '{}';

comment on column public.fg_chats.productos_enviados is 'Claves de fg_productos cuyas fotos ya salieron en este chat: cada producto se manda una sola vez.';

alter table public.fg_productos enable row level security;
alter table public.fg_productos force row level security;
alter table public.fg_producto_medios enable row level security;
alter table public.fg_producto_medios force row level security;
revoke all on public.fg_productos, public.fg_producto_medios from anon;
grant select, insert, update, delete on public.fg_productos, public.fg_producto_medios to authenticated, service_role;

create policy fg_productos_todo on public.fg_productos for all to authenticated
  using ((select public.fg_es_equipo())) with check ((select public.fg_es_equipo()));
create policy fg_producto_medios_todo on public.fg_producto_medios for all to authenticated
  using ((select public.fg_es_equipo())) with check ((select public.fg_es_equipo()));

-- Reclama el producto para el chat: true sólo la primera vez. Dos turnos a la vez no
-- pueden mandar las mismas fotos dos veces.
create or replace function public.fg_reclamar_producto(p_chat uuid, p_clave text) returns boolean
language sql set search_path = ''
as $$
  update public.fg_chats
     set productos_enviados = array_append(productos_enviados, p_clave)
   where id = p_chat and not (p_clave = any (productos_enviados))
  returning true;
$$;

revoke all on function public.fg_reclamar_producto(uuid, text) from public, anon, authenticated;
grant execute on function public.fg_reclamar_producto(uuid, text) to service_role;

insert into public.fg_productos (clave, nombre, orden) values
  ('clasico-60', 'Combo Clásico 60', 10),
  ('clasico-80', 'Combo Clásico 80', 11),
  ('clasico-100', 'Combo Clásico 100', 12),
  ('clasico-120', 'Combo Clásico 120', 13),
  ('full-60', 'Combo Full 60', 20),
  ('full-80', 'Combo Full 80', 21),
  ('full-100', 'Combo Full 100', 22),
  ('full-120', 'Combo Full 120', 23),
  ('ranchada-80', 'Combo Fogón y Ranchada 80', 30),
  ('ranchada-100', 'Combo Fogón y Ranchada 100', 31),
  ('campero-100', 'Campero 100 (con ruedas)', 40),
  ('carreton-100', 'Carretón 100 (con ruedas)', 41),
  ('carreton-120', 'Carretón 120 (con ruedas)', 42),
  ('parrilla-movil', 'Parrilla rectangular móvil 1,50 m', 50);

-- Primero la ficha o el flyer con precios, después fotos reales y al final el video.
insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('clasico-60', 'imagen', 'catalogo/img-10.jpg', 'image/jpeg', 1),
  ('clasico-60', 'imagen', 'catalogo/img-9.jpg', 'image/jpeg', 2),
  ('clasico-60', 'video', 'catalogo/vid-12.mp4', 'video/mp4', 9),
  ('full-60', 'imagen', 'catalogo/img-10.jpg', 'image/jpeg', 1),
  ('full-60', 'imagen', 'catalogo/img-11.jpg', 'image/jpeg', 2),
  ('full-60', 'video', 'catalogo/vid-12.mp4', 'video/mp4', 9),
  ('clasico-80', 'imagen', 'catalogo/img-16.jpg', 'image/jpeg', 1),
  ('clasico-80', 'imagen', 'catalogo/img-14.jpg', 'image/jpeg', 2),
  ('clasico-80', 'imagen', 'catalogo/img-15.jpg', 'image/jpeg', 3),
  ('clasico-80', 'imagen', 'catalogo/img-17.jpg', 'image/jpeg', 4),
  ('clasico-80', 'video', 'catalogo/vid-24.mp4', 'video/mp4', 9),
  ('full-80', 'imagen', 'catalogo/img-19.jpg', 'image/jpeg', 1),
  ('full-80', 'imagen', 'catalogo/img-18.jpg', 'image/jpeg', 2),
  ('full-80', 'imagen', 'catalogo/img-20.jpg', 'image/jpeg', 3),
  ('full-80', 'imagen', 'catalogo/img-22.jpg', 'image/jpeg', 4),
  ('full-80', 'video', 'catalogo/vid-24.mp4', 'video/mp4', 9),
  ('ranchada-80', 'imagen', 'catalogo/img-35.jpg', 'image/jpeg', 1),
  ('ranchada-80', 'imagen', 'catalogo/img-31.jpg', 'image/jpeg', 2),
  ('ranchada-80', 'video', 'catalogo/vid-37.mp4', 'video/mp4', 9),
  ('ranchada-100', 'imagen', 'catalogo/img-39.jpg', 'image/jpeg', 1),
  ('ranchada-100', 'video', 'catalogo/vid-38.mp4', 'video/mp4', 9),
  ('clasico-100', 'imagen', 'catalogo/img-44.jpg', 'image/jpeg', 1),
  ('clasico-100', 'imagen', 'catalogo/img-40.jpg', 'image/jpeg', 2),
  ('clasico-100', 'video', 'catalogo/vid-51.mp4', 'video/mp4', 9),
  ('full-100', 'imagen', 'catalogo/img-48.jpg', 'image/jpeg', 1),
  ('full-100', 'imagen', 'catalogo/img-44.jpg', 'image/jpeg', 2),
  ('full-100', 'imagen', 'catalogo/img-42.jpg', 'image/jpeg', 3),
  ('full-100', 'imagen', 'catalogo/img-47.jpg', 'image/jpeg', 4),
  ('full-100', 'video', 'catalogo/vid-51.mp4', 'video/mp4', 9),
  ('clasico-120', 'imagen', 'catalogo/img-52.jpg', 'image/jpeg', 1),
  ('clasico-120', 'video', 'catalogo/vid-56.mp4', 'video/mp4', 9),
  ('full-120', 'imagen', 'catalogo/img-53.jpg', 'image/jpeg', 1),
  ('full-120', 'imagen', 'catalogo/img-52.jpg', 'image/jpeg', 2),
  ('full-120', 'imagen', 'catalogo/img-54.jpg', 'image/jpeg', 3),
  ('full-120', 'video', 'catalogo/vid-56.mp4', 'video/mp4', 9),
  ('campero-100', 'imagen', 'catalogo/img-62.jpg', 'image/jpeg', 1),
  ('campero-100', 'imagen', 'catalogo/img-57.jpg', 'image/jpeg', 2),
  ('campero-100', 'imagen', 'catalogo/img-59.jpg', 'image/jpeg', 3),
  ('campero-100', 'imagen', 'catalogo/img-60.jpg', 'image/jpeg', 4),
  ('campero-100', 'video', 'catalogo/vid-63.mp4', 'video/mp4', 9),
  ('carreton-100', 'imagen', 'catalogo/img-67.jpg', 'image/jpeg', 1),
  ('carreton-100', 'imagen', 'catalogo/img-64.jpg', 'image/jpeg', 2),
  ('carreton-100', 'imagen', 'catalogo/img-66.jpg', 'image/jpeg', 3),
  ('carreton-100', 'imagen', 'catalogo/img-68.jpg', 'image/jpeg', 4),
  ('carreton-100', 'video', 'catalogo/vid-70.mp4', 'video/mp4', 9),
  ('carreton-120', 'imagen', 'catalogo/img-74.jpg', 'image/jpeg', 1),
  ('carreton-120', 'imagen', 'catalogo/img-71.jpg', 'image/jpeg', 2),
  ('carreton-120', 'imagen', 'catalogo/img-72.jpg', 'image/jpeg', 3),
  ('carreton-120', 'imagen', 'catalogo/img-75.jpg', 'image/jpeg', 4),
  ('carreton-120', 'video', 'catalogo/vid-73.mp4', 'video/mp4', 9),
  ('parrilla-movil', 'imagen', 'catalogo/img-76.jpg', 'image/jpeg', 1),
  ('parrilla-movil', 'imagen', 'catalogo/img-78.jpg', 'image/jpeg', 2),
  ('parrilla-movil', 'video', 'catalogo/vid-77.mp4', 'video/mp4', 9);
