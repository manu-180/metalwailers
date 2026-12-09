-- Retomar (09/12, pedido de Claudia): una fecha por chat para que el bot vuelva a escribir ese
-- día, con lo que ella quiera que le diga. venta_el: el día real de una venta que se anota tarde.
alter table public.fg_chats add column if not exists retomar_el date;
alter table public.fg_chats add column if not exists retomar_nota text;
alter table public.fg_chats add column if not exists venta_el date;
alter table public.fg_chats drop constraint if exists fg_chats_retomar_nota_check;
alter table public.fg_chats add constraint fg_chats_retomar_nota_check check (char_length(retomar_nota) <= 500);

create index if not exists fg_chats_retomar_el_idx on public.fg_chats (retomar_el) where retomar_el is not null;

-- Horario que pasó Claudia el 09/12 (corrige el del 06/12).
update public.fg_contexto
set contenido = replace(
  contenido,
  'Horario: martes a sábados de 15 a 19, sin cita previa. Si alguien necesita ir en otro horario, que avise y se lo coordina Claudia.',
  'Horario: martes a viernes de 16 a 19 y sábados de 11 a 16, sin cita previa. Domingos y feriados, con cita previa que coordina Claudia.'
)
where titulo = 'Qué son nuestros fogoneros'
  and contenido like '%Horario: martes a sábados de 15 a 19, sin cita previa.%';
