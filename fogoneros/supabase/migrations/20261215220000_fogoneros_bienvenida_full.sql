-- Santi (15/12): el flyer de patas muestra la estaca libro y los precios del Combo Full van en una imagen aparte.
update public.fg_productos set nombre = 'Flyers de bienvenida (medidas con patas, Combo Full y modelos con ruedas)' where clave = 'bienvenida';

delete from public.fg_producto_medios where producto = 'bienvenida';

insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('bienvenida', 'imagen', 'catalogo/flyer-bienvenida-patas.jpg', 'image/jpeg', 0),
  ('bienvenida', 'imagen', 'catalogo/flyer-bienvenida-full.jpg', 'image/jpeg', 1),
  ('bienvenida', 'imagen', 'catalogo/flyer-bienvenida-ruedas.jpg', 'image/jpeg', 2);
