alter table public.fg_chats add column if not exists etiquetas text[] not null default '{}';

comment on column public.fg_chats.etiquetas is 'Todas las etiquetas de la charla. etiqueta queda como la principal (la que leen el bot y las señales); un cambio en etiqueta solo reemplaza este arreglo.';

update public.fg_chats set etiquetas = array[etiqueta] where etiqueta is not null and etiquetas = '{}';

create or replace function public.fg_chat_etiquetas_sync() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.etiqueta is distinct from old.etiqueta and new.etiquetas is not distinct from old.etiquetas then
    new.etiquetas := case when new.etiqueta is null then '{}'::text[] else array[new.etiqueta] end;
  end if;
  return new;
end $$;

create trigger fg_chat_etiquetas_sync before update of etiqueta, etiquetas on public.fg_chats
  for each row execute function public.fg_chat_etiquetas_sync();
