-- Leads (02/12): aviso de contacto nuevo por WhatsApp, seguimiento al día siguiente y
-- etiquetas de la charla.
alter table public.fg_chats
  add column aviso_lead_at timestamptz,
  add column etiqueta text check (etiqueta in ('interesado', 'presupuesto', 'coordinando', 'vendido', 'no_responde', 'descartado')),
  add column seguimientos smallint not null default 0 check (seguimientos between 0 and 3);

comment on column public.fg_chats.aviso_lead_at is 'Cuándo salió el aviso de contacto nuevo a Santi y Manuel. Sirve también para contar los leads.';
comment on column public.fg_chats.seguimientos is 'Cuántos mensajes de seguimiento se mandaron sin respuesta. Vuelve a 0 cuando el cliente escribe.';

-- Los chats de antes de esto no se avisan: el primer cron mandaría todos juntos.
update public.fg_chats set aviso_lead_at = creado;

create index fg_chats_sin_aviso_idx on public.fg_chats (creado) where aviso_lead_at is null;
create index fg_chats_seguimiento_idx on public.fg_chats (ultimo_at)
  where origen is not null and not pendiente and not atencion;

create or replace function public.fg_mensaje_insertado() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.fg_chats set
    ultimo_at = new.creado,
    ultimo_autor = new.autor,
    ultimo_preview = left(coalesce(nullif(new.texto, ''), new.transcripcion, case new.tipo
      when 'audio' then 'Audio' when 'imagen' then 'Foto' when 'documento' then 'Documento'
      when 'video' then 'Video' when 'sticker' then 'Sticker' else 'Mensaje' end), 160),
    no_leidos = case when new.autor = 'cliente' then no_leidos + 1 else no_leidos end,
    pendiente = case when new.autor = 'cliente' then true else pendiente end,
    pendiente_desde = case when new.autor = 'cliente' then coalesce(pendiente_desde, new.creado)
      else pendiente_desde end,
    seguimientos = case when new.autor = 'cliente' then 0 else seguimientos end,
    etiqueta = case when new.autor = 'cliente' and etiqueta = 'no_responde' then null else etiqueta end
  where id = new.chat_id;
  return new;
end $$;
