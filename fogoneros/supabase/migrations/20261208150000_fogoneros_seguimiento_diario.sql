-- Seguimiento diario (08/12): hasta cinco, uno por día.
alter table public.fg_chats add column if not exists seguimiento_at timestamptz;
alter table public.fg_chats drop constraint if exists fg_chats_seguimientos_check;
alter table public.fg_chats add constraint fg_chats_seguimientos_check check (seguimientos between 0 and 5);
