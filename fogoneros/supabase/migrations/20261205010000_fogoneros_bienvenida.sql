-- Primer contacto que pidió Santi el 04/12: saludo, su audio de 40 s, dos flyers y una pregunta.
-- Los flyers van como producto inactivo: no aparecen en la herramienta del modelo y se mandan una
-- sola vez por chat con el mismo reclamo que el resto del catálogo.

insert into public.fg_productos (clave, nombre, orden, activo) values
  ('bienvenida', 'Flyers de bienvenida (medidas con patas y modelos con ruedas)', -1, false)
on conflict (clave) do update set nombre = excluded.nombre, orden = excluded.orden, activo = false;

delete from public.fg_producto_medios where producto = 'bienvenida';

insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('bienvenida', 'imagen', 'catalogo/flyer-bienvenida-patas.jpg', 'image/jpeg', 0),
  ('bienvenida', 'imagen', 'catalogo/flyer-bienvenida-ruedas.jpg', 'image/jpeg', 1);
