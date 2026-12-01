-- Solo escuchar (01/12): el bot no está vendido. El código ya no puede mandar nada
-- (SOLO_ESCUCHAR); esto deja la base diciendo lo mismo por si alguien la mira.
alter table public.fg_mensajes add column wa_at timestamptz;
comment on column public.fg_mensajes.wa_at is 'Cuándo se mandó según WhatsApp. creado es cuándo llegó el webhook: mide los tiempos de respuesta con coalesce(wa_at, creado).';

alter table public.fg_chats alter column bot_activo set default false;
alter table public.fg_config alter column bot_activo set default false;
update public.fg_config set bot_activo = false where id = 1;
update public.fg_chats set bot_activo = false where bot_activo;
