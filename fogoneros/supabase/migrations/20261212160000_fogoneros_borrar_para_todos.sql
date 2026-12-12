-- Eliminar para todos desde el panel: borrado_at lo marca (se puede deshacer unos segundos)
-- y borrado_wa_at confirma que WhatsApp lo revocó en el teléfono del cliente.
alter table public.fg_mensajes
  add column if not exists borrado_at timestamptz,
  add column if not exists borrado_wa_at timestamptz;

create index if not exists fg_mensajes_borrado_pendiente
  on public.fg_mensajes (borrado_at)
  where borrado_at is not null and borrado_wa_at is null;
