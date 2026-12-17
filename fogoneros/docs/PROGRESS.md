# Progreso

## 2026-12-17: venta sugerida, reseña de Google y ventas en Campaña

El bot avisa en el chat del panel cuando una charla parece vendida y pide marcarla (en la eval con charlas reales encontró 5 ventas sin marcar). Al terminar bien una charla manda una vez el link para dejar una reseña en el perfil de Google, que ya existía (5,0, 47 reseñas). Campaña suma Ventas: costo de anuncios por venta, días que más se vendió contra el resto y de qué anuncio salió cada venta. Al 17/12: 19 ventas marcadas, 9 del anuncio "5 cosas antes de comprar" y ninguna de los sketches (chinos, Papá Noel).

## 2026-12-03: ventas, interés y señales para la campaña

Botón "Marcar venta" en el chat (monto opcional, Deshacer), banda de venta concretada, ventas en Inicio y en el reporte, y aviso a Santi por WhatsApp. El bot relee cada charla y anota qué tan cerca está de comprar. Todo sale como señal hacia APEX (`/api/agencia/senales`), que arma los públicos de compradores en la cuenta publicitaria. Se guarda el id del anuncio que abrió el chat (`anuncio_id`). Sin verificar: que el gateway entregue `externalAdReply.sourceId` en un chat real de anuncio.

## 2026-12-03: aviso a Clau y plan de catálogo

Cada vez que el bot le pasa una charla a Claudia (reclamo, quiere pagar, algo que no sabe), a ella le llega un WhatsApp desde `insights-bot` (`AVISOS_CLAUDIA_A` en Vercel). Plan siguiente: que el bot mande los medios y el link de compra de cada producto, en `docs/plan-catalogo-bot.md`. La tienda tiene clave REST de WooCommerce en envkit.

## 2026-12-02 noche: la API sale de la cuenta personal

El bot consume de la key `metalwailers_claude_personal` de la cuenta personal de Manuel (envkit `_global` `ANTHROPIC_API_KEY_METALWAILERS_PERSONAL`, copiada a `ANTHROPIC_API_KEY` de `fogoneros-mw` y de Vercel `fogoneros-app`). El respaldo sigue en la cuenta de trabajo. Cambiar sólo la variable no publica: el `ignoreCommand` de `vercel.json` cancela todo deploy que no toque esta carpeta.

## 2026-12-02 tarde: el bot pasa a Haiku 5.5

Manuel pidió bajar el gasto de la API: Opus 5.5 costaba ~US$ 0,009 por respuesta y Haiku 5.5 ~US$ 0,0003, unas 28 veces menos. Para que venda igual, el prompt suma "Lo clave para vender" (8 reglas al final de `REGLAS`) y el bot va con effort medium, sin fallback del servidor (Haiku no lo tiene; un rechazo pasa a Claudia como antes).
Medido con `scripts/eval-bot.mts` sobre 12 charlas reales del día: el juez puntuó la venta 3,7/5 con Haiku y el instructivo, contra 3,7/5 de Opus. Lo que el instructivo arregló: antes de pasar a Claudia contesta lo que sí está en el contexto (precio publicado de la medida, envíos) y no pasa la charla sólo porque preguntan por envío.
El instructivo mejora con las correcciones de Claudia (`fg_notas`, ya entran al prompt) y, cuando se toca el prompt, se vuelve a correr la eval antes de publicar. `BOT_MODELO` en Vercel vuelve a Opus sin cambiar código.

## 2026-12-02: aviso de leads, seguimiento y etiquetas

Cada contacto nuevo, el reporte diario y las ventas le llegan sólo a Santi (11 6291-3437) desde el bot de Insights (5853). Manuel salió el 07/12: es `AVISOS_LEADS_A` en Vercel.
El bot sigue a los leads de la campaña que no contestan (día siguiente, +2, +4 días) y después los marca "No responde". Etiquetas en el chat: Interesado, Presupuesto enviado, Coordinando entrega, Vendido, No responde, Descartado; las tres últimas y "Coordinando" cortan el seguimiento.

## 2026-12-01 noche: bot prendido

Manuel lo prendió con la campaña de WhatsApp andando (`SOLO_ESCUCHAR = false`). Chats nuevos arrancan con el bot; los viejos (Cris, el propio 7107) siguen en manos de Claudia.
Contexto cargado con lo publicado en Instagram: medidas 60/80/100/120, combos Clásico, Fogón y Ranchada y Full con precios de "noviembre 2026" (el bot aclara que Claudia confirma el vigente), cuotas 3/6/12 con Mercado Pago, extensiones 20/40 cm, showroom en Benavídez. Pendiente de Clau: precios vigentes de diciembre, dirección y horario del showroom.
Las claves de Anthropic de Vercel estaban vencidas (401): se cargaron las de envkit `fogoneros-mw` (la de respaldo es `ANTHROPIC_API_KEY_OTROS`).

## 2026-12-01: solo escuchar y medición

Manuel quiere mostrarle a Santi con números cuánto tarda Claudia en responder antes de venderle el bot.
El bot quedó apagado por código (`SOLO_ESCUCHAR`), la base con `bot_activo = false` y `fg_mensajes.wa_at`
(hora real de WhatsApp). APEX lee `/api/metricas/respuesta` y lo muestra en Estudio → Respuestas.

Pendiente de Claudia: escanear el QR del 11 7107-0390 desde el panel (WhatsApp). Recién ahí entran datos.

## 2026-11-03: primera versión

Pedido en el chat de Manuel con Santi del 1 al 3/11. Santi pagó la primera de 3 cuotas de $200.000.

Hecho: dashboard, chats con "enseñarle al bot", contexto (primer mensaje, audio de bienvenida, temas, notas), vincular por QR, bot con audio, transcripción de audios, imágenes y PDF, paso a Claudia.

Pendiente de Santi: modelos, medidas, precios y formas de pago en Contexto; grabar el audio de bienvenida. Sin esos datos el bot pasa a Claudia.

Pendiente de Claudia: escanear el QR.

Afuera a propósito (Santi lo nombró pero no entra todavía): cargar ventas, link de Mercado Pago, campañas a contactos guardados, tienda web.
