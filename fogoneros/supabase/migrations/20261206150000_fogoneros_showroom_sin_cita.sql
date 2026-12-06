update public.fg_contexto
set contenido = replace(
  contenido,
  'Horario: martes a viernes de 16 a 19, sábados de 11 a 16. Domingos y feriados, con cita previa que coordina Claudia.',
  'Horario: martes a sábados de 15 a 19, sin cita previa. Si alguien necesita ir en otro horario, que avise y se lo coordina Claudia.'
)
where titulo = 'Qué son nuestros fogoneros'
  and contenido like '%Horario: martes a viernes de 16 a 19, sábados de 11 a 16. Domingos y feriados, con cita previa que coordina Claudia.%';
