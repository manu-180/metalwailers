-- Flyers propios en lugar de las fichas de Clau, fotos retocadas (foto-N) sin repetidas y la guía de medidas.
-- Los archivos viejos (img-N) siguen en el bucket; sólo dejan de mandarse.

insert into public.fg_productos (clave, nombre, orden) values
  ('guia-medidas', 'Guía de medidas', 0)
on conflict (clave) do update set nombre = excluded.nombre, orden = excluded.orden, activo = true;

delete from public.fg_producto_medios;

insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('guia-medidas', 'imagen', 'catalogo/flyer-guia-medidas.jpg', 'image/jpeg', 0),
  ('clasico-60', 'imagen', 'catalogo/flyer-clasico-60.jpg', 'image/jpeg', 0),
  ('clasico-60', 'imagen', 'catalogo/foto-9.jpg', 'image/jpeg', 1),
  ('clasico-60', 'video', 'catalogo/vid-12.mp4', 'video/mp4', 9),
  ('full-60', 'imagen', 'catalogo/flyer-full-60.jpg', 'image/jpeg', 0),
  ('full-60', 'imagen', 'catalogo/foto-11.jpg', 'image/jpeg', 1),
  ('full-60', 'video', 'catalogo/vid-12.mp4', 'video/mp4', 9),
  ('clasico-80', 'imagen', 'catalogo/flyer-clasico-80.jpg', 'image/jpeg', 0),
  ('clasico-80', 'imagen', 'catalogo/foto-14.jpg', 'image/jpeg', 1),
  ('clasico-80', 'imagen', 'catalogo/foto-15.jpg', 'image/jpeg', 2),
  ('clasico-80', 'video', 'catalogo/vid-24.mp4', 'video/mp4', 9),
  ('full-80', 'imagen', 'catalogo/flyer-full-80.jpg', 'image/jpeg', 0),
  ('full-80', 'imagen', 'catalogo/foto-20.jpg', 'image/jpeg', 1),
  ('full-80', 'imagen', 'catalogo/foto-22.jpg', 'image/jpeg', 2),
  ('full-80', 'video', 'catalogo/vid-24.mp4', 'video/mp4', 9),
  ('ranchada-80', 'imagen', 'catalogo/flyer-ranchada-80.jpg', 'image/jpeg', 0),
  ('ranchada-80', 'imagen', 'catalogo/foto-31.jpg', 'image/jpeg', 1),
  ('ranchada-80', 'video', 'catalogo/vid-37.mp4', 'video/mp4', 9),
  ('ranchada-100', 'imagen', 'catalogo/flyer-ranchada-100.jpg', 'image/jpeg', 0),
  ('ranchada-100', 'imagen', 'catalogo/foto-39.jpg', 'image/jpeg', 1),
  ('ranchada-100', 'video', 'catalogo/vid-38.mp4', 'video/mp4', 9),
  ('clasico-100', 'imagen', 'catalogo/flyer-clasico-100.jpg', 'image/jpeg', 0),
  ('clasico-100', 'imagen', 'catalogo/foto-40.jpg', 'image/jpeg', 1),
  ('clasico-100', 'video', 'catalogo/vid-51.mp4', 'video/mp4', 9),
  ('full-100', 'imagen', 'catalogo/flyer-full-100.jpg', 'image/jpeg', 0),
  ('full-100', 'imagen', 'catalogo/foto-42.jpg', 'image/jpeg', 1),
  ('full-100', 'imagen', 'catalogo/foto-47.jpg', 'image/jpeg', 2),
  ('full-100', 'video', 'catalogo/vid-51.mp4', 'video/mp4', 9),
  ('clasico-120', 'imagen', 'catalogo/flyer-clasico-120.jpg', 'image/jpeg', 0),
  ('clasico-120', 'video', 'catalogo/vid-56.mp4', 'video/mp4', 9),
  ('full-120', 'imagen', 'catalogo/flyer-full-120.jpg', 'image/jpeg', 0),
  ('full-120', 'imagen', 'catalogo/foto-54.jpg', 'image/jpeg', 1),
  ('full-120', 'video', 'catalogo/vid-56.mp4', 'video/mp4', 9),
  ('campero-100', 'imagen', 'catalogo/flyer-campero-100.jpg', 'image/jpeg', 0),
  ('campero-100', 'imagen', 'catalogo/foto-57.jpg', 'image/jpeg', 1),
  ('campero-100', 'imagen', 'catalogo/foto-59.jpg', 'image/jpeg', 2),
  ('campero-100', 'imagen', 'catalogo/foto-60.jpg', 'image/jpeg', 3),
  ('campero-100', 'video', 'catalogo/vid-63.mp4', 'video/mp4', 9),
  ('carreton-100', 'imagen', 'catalogo/flyer-carreton-100.jpg', 'image/jpeg', 0),
  ('carreton-100', 'imagen', 'catalogo/foto-64.jpg', 'image/jpeg', 1),
  ('carreton-100', 'imagen', 'catalogo/foto-68.jpg', 'image/jpeg', 2),
  ('carreton-100', 'video', 'catalogo/vid-70.mp4', 'video/mp4', 9),
  ('carreton-120', 'imagen', 'catalogo/flyer-carreton-120.jpg', 'image/jpeg', 0),
  ('carreton-120', 'imagen', 'catalogo/foto-71.jpg', 'image/jpeg', 1),
  ('carreton-120', 'imagen', 'catalogo/foto-72.jpg', 'image/jpeg', 2),
  ('carreton-120', 'video', 'catalogo/vid-73.mp4', 'video/mp4', 9),
  ('parrilla-movil', 'imagen', 'catalogo/flyer-parrilla-movil.jpg', 'image/jpeg', 0),
  ('parrilla-movil', 'imagen', 'catalogo/foto-78.jpg', 'image/jpeg', 1),
  ('parrilla-movil', 'video', 'catalogo/vid-77.mp4', 'video/mp4', 9);
