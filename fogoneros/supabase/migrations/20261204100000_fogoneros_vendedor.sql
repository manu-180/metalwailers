-- Accesorios, asados reales y fotos nuevas del Drive de Santi, más el "perdido" que marca el bot.
-- Los accesorios no llevan precio: la web los vende "a consultar según medida" y la lista de Clau no los trae.

insert into public.fg_productos (clave, nombre, orden) values
  ('asados', 'Asados reales con nuestros fogoneros', 5),
  ('extensiones', 'Extensiones de patas', 60),
  ('discos', 'Disco de hierro', 61),
  ('sartenes', 'Sartenes de hierro', 62),
  ('fundas', 'Funda impermeable', 63),
  ('tapa-mesa', 'Tapa mesa', 64),
  ('estaca-libro', 'Estaca libro', 65),
  ('cuarto-parrilla', 'Cuarto de parrilla', 66)
on conflict (clave) do update set nombre = excluded.nombre, orden = excluded.orden, activo = true;

delete from public.fg_producto_medios
where producto in ('asados', 'extensiones', 'discos', 'sartenes', 'fundas', 'tapa-mesa', 'estaca-libro', 'cuarto-parrilla')
   or path in ('catalogo/vid-medidas.mp4', 'catalogo/foto-full-80-jardin.jpg', 'catalogo/foto-campero-showroom.jpg',
               'catalogo/foto-carreton-100-showroom.jpg', 'catalogo/foto-carreton-120-showroom.jpg');

insert into public.fg_producto_medios (producto, tipo, path, mime, orden) values
  ('guia-medidas', 'video', 'catalogo/vid-medidas.mp4', 'video/mp4', 9),
  ('full-80', 'imagen', 'catalogo/foto-full-80-jardin.jpg', 'image/jpeg', 3),
  ('campero-100', 'imagen', 'catalogo/foto-campero-showroom.jpg', 'image/jpeg', 4),
  ('carreton-100', 'imagen', 'catalogo/foto-carreton-100-showroom.jpg', 'image/jpeg', 3),
  ('carreton-120', 'imagen', 'catalogo/foto-carreton-120-showroom.jpg', 'image/jpeg', 3),
  ('asados', 'imagen', 'catalogo/asado-full-80.jpg', 'image/jpeg', 0),
  ('asados', 'video', 'catalogo/vid-asado-ranchada-80.mp4', 'video/mp4', 1),
  ('asados', 'video', 'catalogo/vid-asado-full-100.mp4', 'video/mp4', 2),
  ('extensiones', 'imagen', 'catalogo/flyer-extensiones.jpg', 'image/jpeg', 0),
  ('extensiones', 'imagen', 'catalogo/acc-extensiones-galeria.jpg', 'image/jpeg', 1),
  ('extensiones', 'video', 'catalogo/vid-extensiones.mp4', 'video/mp4', 9),
  ('discos', 'imagen', 'catalogo/flyer-discos.jpg', 'image/jpeg', 0),
  ('discos', 'imagen', 'catalogo/acc-discos-showroom.jpg', 'image/jpeg', 1),
  ('sartenes', 'imagen', 'catalogo/flyer-sartenes.jpg', 'image/jpeg', 0),
  ('sartenes', 'imagen', 'catalogo/acc-sarten.jpg', 'image/jpeg', 1),
  ('fundas', 'imagen', 'catalogo/flyer-fundas.jpg', 'image/jpeg', 0),
  ('fundas', 'imagen', 'catalogo/acc-funda-nieve.jpg', 'image/jpeg', 1),
  ('tapa-mesa', 'imagen', 'catalogo/flyer-tapa-mesa.jpg', 'image/jpeg', 0),
  ('estaca-libro', 'imagen', 'catalogo/acc-estaca-libro.jpg', 'image/jpeg', 0),
  ('estaca-libro', 'imagen', 'catalogo/acc-estaca-libro-grande.jpg', 'image/jpeg', 1),
  ('cuarto-parrilla', 'imagen', 'catalogo/acc-cuarto-parrilla.jpg', 'image/jpeg', 0),
  ('cuarto-parrilla', 'imagen', 'catalogo/acc-cuarto-parrilla-2.jpg', 'image/jpeg', 1);

update public.fg_contexto
set contenido = replace(
  replace(contenido,
    E'Extensiones para levantar la altura del fogonero: de 20 cm o de 40 cm (ayudan a no agacharse). Su precio lo confirma Claudia.\n', ''),
  'Accesorios sueltos (sartenes, planchas, braseros, fundas, tapa mesa): los precios los confirma Claudia.',
  'Accesorios sueltos: están en "Accesorios". Sus precios los confirma Claudia.')
where titulo = 'Modelos, medidas y precios';

insert into public.fg_contexto (titulo, contenido, orden)
select 'Accesorios', $txt$Se venden sueltos y se suman a cualquier combo. Ninguno tiene precio cargado: el precio depende de la medida y lo confirma Claudia. Todos son de fabricación propia en Benavídez.
- Extensiones de patas: de 20, 30 o 40 cm. Levantan la parrilla a 60, 70 u 80 cm de altura para cocinar sin agacharse. Se encastran en las patas del fogonero.
- Disco de hierro: de 32, 40, 50 o 55 cm, con patas desmontables y tapa opcional. Sirve con fuego directo, sobre brasas o en la hornalla. Ideal para discada, guisos y salteados.
- Sartenes de hierro: provoletera, sartén mediana y sartén grande; también el combo de las tres. Van directo sobre la parrilla o las brasas.
- Funda impermeable: hecha a medida para fogoneros de 60, 80, 100 y 120 cm. Doble capa impermeable con malla reforzada; protege de la lluvia y el sol cuando queda afuera.
- Tapa mesa: tapa que cubre el fogonero apagado y lo convierte en mesa. Para fogoneros de 60 a 120 cm.
- Estaca libro (estaca asador): para colgar carne al fuego, en dos tamaños, normal y grande. Ya viene incluida en los combos Full, Campero y Carretón.
- Cuarto de parrilla: parrilla chica que se suma al fogonero. Sus medidas y detalles los confirma Claudia.
Cuando alguien elige un combo, ofrecé un solo accesorio que le sume a lo que contó (la funda si lo deja afuera, las extensiones si no quiere agacharse, el disco o las sartenes si cocina para muchos).$txt$, 35
where not exists (select 1 from public.fg_contexto where titulo = 'Accesorios');

alter table public.fg_chats
  add column if not exists perdido_motivo text,
  add column if not exists perdido_at timestamptz;

comment on column public.fg_chats.perdido_motivo is 'Por qué se perdió la venta, en una línea: lo escribe el bot cuando la persona dice claramente que no le interesa. Va con etiqueta descartado.';
