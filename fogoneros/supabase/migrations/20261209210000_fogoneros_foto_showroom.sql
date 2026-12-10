-- Santi (09/12): que el bot muestre que somos fábrica con local. Foto de Claudia de la pared
-- "NOS ENCUENTRA" del showroom, como un producto más para que salga con mandar_fotos una vez por chat.

insert into public.fg_productos (clave, nombre, orden) values
  ('showroom', 'Nuestro showroom en Benavídez', 6)
on conflict (clave) do update set nombre = excluded.nombre, orden = excluded.orden, activo = true;

delete from public.fg_producto_medios where producto = 'showroom';

insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('showroom', 'imagen', 'catalogo/showroom-nos-encuentra.jpg', 'image/jpeg', 0);
