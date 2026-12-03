# Plan: el bot muestra y vende cada producto (2026-12-03, Manuel)

## Objetivo

Cuando en una charla se habla de un fogonero puntual, el bot:

1. Manda lo que haya de ese producto: fotos, video y flyer.
2. Pasa el link directo del producto en fogonerosmw.com.ar para que la persona lo compre ahí mismo.

## Qué falta y quién lo pone

- **Claudia** (Manuel le pide por audio el 03/12): de cada producto, la descripción, el precio, las características, una foto, el video si tiene y el flyer si tiene. Lo que haya; si hay todo, mejor.
- **Precios actualizados**: los pasa Manuel. Se cargan en la web por la API de WooCommerce (clave en envkit `fogoneros-mw`: `FOGONEROS_WC_KEY` / `FOGONEROS_WC_SECRET`). Los precios van por variante, no por producto. Hay 46 productos y 167 variantes.

## Estado de la web hoy (leído por API el 03/12)

- WooCommerce funciona. Cada producto tiene su `permalink`, que es el link que mandaría el bot.
- **Pago online apagado**: los dos medios de Mercado Pago (`woo-mercado-pago-basic` y `-custom`) están deshabilitados. Lo único activo es la transferencia al Banco Nación de Santi: alias Metalwailers, titular Santiago Nicolás Risaro.
- 0 pedidos históricos en la tienda.
- Para que "lo paguen ahí directamente" haga falta algo más que la transferencia, hay que prender Mercado Pago **conectado a la cuenta de Santi**. Antes de prenderlo hay que confirmar en WooCommerce → Mercado Pago a qué cuenta está vinculado.

## Qué hay que construir

1. **Catálogo propio del bot**: una tabla en Supabase con el producto, el id de WooCommerce, la descripción, el precio, las características, el link y los medios (fotos, video y flyer subidos a Storage). Se carga con el material de Claudia y los precios se sincronizan desde WooCommerce, que es la fuente.
2. **Salida con medios**: hoy el bot sólo manda texto. `parseo.ts` lee imagen y video entrantes, pero `salida.ts` no manda medios. Hay que sumar el envío de imagen y video por el wa-gateway.
3. **Prompt**: cuando la charla se centra en un producto, mandar sus medios una sola vez por charla y después el link. Hay que respetar lo ya acordado con Clau: el bot le pasa el chat a ella cuando la persona pide fotos o valores. Ese punto hay que revisarlo con este cambio.
4. Probarlo con charlas reales antes de prenderlo.

## Aviso a Clau (hecho el 03/12)

Cada vez que el bot le pasa la charla a Claudia, a ella le llega un WhatsApp del bot de Insights al +54 9 11 2192-1813. Pasa cuando el bot no sabe qué responder, cuando el cliente tiene un reclamo o cuando quiere pagar o comprar. El mensaje dice quién es, qué necesita y trae el link a la charla en el panel. Va al panel y no a un wa.me para que ella conteste desde el número de Fogoneros. Para cambiar a quién llega, se edita `AVISOS_CLAUDIA_A` en Vercel.

## Orden

Precios en la web → material de Claudia → Mercado Pago confirmado y prendido → catálogo, medios, prompt y prueba → producción.

## Hecho el 03/12 (tarde)

Clau mandó por WhatsApp los 13 combos con 44 fotos, 11 videos y las fichas de precios. Quedó:

- 14 productos en `fg_productos` (Clásico, Full y Fogón y Ranchada por medida, Campero 100, Carretón 100 y 120, parrilla rectangular móvil) con sus fotos y videos comprimidos en el bucket.
- El bot manda ficha, fotos y video con `mandar_fotos` y ya no pasa a Claudia por pedir fotos o precios: la pasa cuando quiere comprar, pagar o coordinar la entrega.
- `fg_contexto` "Modelos, medidas y precios" con los precios de las fichas, cuotas incluidas.
- Falta: el link de compra (cargar `fg_productos.link` cuando la web tenga precios al día) y confirmar con Clau lo que no cierra (Clásico 120 $760.000 vs $776.000 publicado, rodado de Campero y Carretón, el Clásico 100 con estaca, Fogón y Ranchada 100 sin ficha).
