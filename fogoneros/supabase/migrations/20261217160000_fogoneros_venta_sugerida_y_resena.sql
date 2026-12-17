-- Venta sugerida (Manuel 13/12): la relectura de la charla anota cuando parece que se cerró una
-- venta, y el panel le pide a quien atiende que la marque. venta_sugerida_no_at: "todavía no".
-- Reseña (Manuel 14/12): una sola vez por chat, cuando la charla terminó bien.
alter table public.fg_chats add column if not exists venta_sugerida_at timestamptz;
alter table public.fg_chats add column if not exists venta_sugerida_motivo text;
alter table public.fg_chats add column if not exists venta_sugerida_no_at timestamptz;
alter table public.fg_chats add column if not exists resena_lista_at timestamptz;
alter table public.fg_chats add column if not exists resena_pedida_at timestamptz;

create index if not exists fg_chats_resena_lista_idx on public.fg_chats (resena_lista_at)
  where resena_lista_at is not null and resena_pedida_at is null;
