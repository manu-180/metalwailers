# Fogoneros MW: panel y bot de WhatsApp

Bot de ventas para los fogoneros de Santi (tío de Manuel) y panel para él y Claudia. No es un
producto de Metal Wailers: sólo usa su dominio y vive en este repo, en `fogoneros/`, al lado del sitio Flutter.
Leé también `AGENTS.md` (Next 16 cambia APIs) y `docs/PROGRESS.md`.

## Mapa

| Cosa | Dónde |
|---|---|
| Producción | Vercel `fogoneros-app` (team de manu-180), Root Directory `fogoneros`, dominio app.metalwailers.com; el webhook usa `APP_URL` = fogoneros-app.vercel.app |
| Base | Supabase `ktmbtpuhqqofdkisqseq`, compartido: tablas `fg_*`, bucket privado `fogoneros` |
| WhatsApp | Instancia `fogoneros-mw` del Evolution compartido con los closers |
| Secretos | envkit `fogoneros-mw` (`.envkit` en esta carpeta). En local: `envkit run -- npx next dev` |
| Modelo | `claude-haiku-5-5`, effort medium; override con `BOT_MODELO`. Haiku sin fallback del servidor (`conRespaldoDelServidor`) |

## Invariantes

- **Solo escuchar**: `SOLO_ESCUCHAR` en `src/lib/bot/modo.ts` frena todo envío del bot en `registrarYEnviar`, el turno y el cron; sólo se guardan los mensajes. Está en `false` desde el 01/12 a la noche (Manuel prendió el bot con la campaña andando). Cambiarlo es un commit, nunca una variable ni un botón; el corte por chat es `bot_activo`.
- `/api/metricas/respuesta` (Bearer `METRICAS_TOKEN`) le da a APEX la medición de tiempos de respuesta: sin teléfonos ni nombres.

- El proyecto de Supabase lo comparten otras apps con signups abiertos: tener sesión no alcanza, todo pasa por `fg_es_equipo()`. Nunca un `using (true)` ni una tabla sin prefijo `fg_`.
- En el Evolution compartido sólo se toca `EVOLUTION_INSTANCE`. Única excepción: el aviso de lead nuevo sale de `insights-bot` (el 11 6117-5853) con `AVISOS_API_KEY`, una clave del gateway limitada a esa instancia; la de Fogoneros no puede tocar otra.
- Leads (`src/lib/bot/leads.ts`): aviso a `AVISOS_LEADS_A` (sólo Santi desde el 07/12, Manuel pidió no recibirlos; es la misma lista del reporte diario y de las ventas) una vez por chat (`aviso_lead_at`). Seguimiento sólo a leads (`origen`, `desde_web` o `interes`), también en chats que tomó Claudia: uno por día de 10 a 20, hasta 5, y 2 días después queda `no_responde`. Lo decide y escribe Sonnet (`bot/seguimiento-pedido.ts`, sin herramienta forzada, que no la admite): `no_quiere` (lo dijo claro) lo marca descartado, `ahora_no` saltea el día. Siempre sale una imagen `catalogo/seg-*.jpg` del bucket con el mensaje de pie; nunca un texto fijo: si el modelo falla se reintenta al otro día. Si el cliente escribe, `seguimientos` vuelve a 0 (trigger). Las `seg-cuotas-*` llevan precios: si cambia uno, se regeneran. Probarlo sin mandar: `scripts/eval-seguimiento.mts`.
- Perdido: el bot llama a `marcar_perdido` sólo cuando la persona dice claro que no; queda `etiqueta = descartado` (en pantalla "Perdido") con `perdido_motivo`, una tarjeta en el chat y el bot prendido. Dudar o no contestar no es perder.
- Si Haiku llama a `mandar_fotos` sin escribir, `bot/completar.ts` le devuelve el tool_result y usa el texto de esa segunda vuelta: nunca salen fotos mudas.
- Cuando el bot le pasa la charla a Claudia (`pasarAClaudia` en `turno.ts`), le llega un WhatsApp desde `insights-bot` a `AVISOS_CLAUDIA_A` con el motivo y el link al panel. Sale una sola vez por pase, nunca si ella ya tenía el chat y sólo de 9 a 18 (hora Argentina, `enHorarioDeClaudia`): fuera de horario no se manda, la charla queda marcada en el panel. No lleva wa.me: tiene que contestar desde el número de Fogoneros.
- Atención para Santi (`AVISOS_ATENCION_A`, su 11 6291-3437, a cualquier hora, sin horario): sale en cada pase a Claudia y cada vez que una charla pasa a `atencion` (falla de envío, error del asistente, 20 min sin respuesta, audio largo, seguimiento caído, mensaje atrasado), una sola vez por marca (`marcarAtencionYAvisar` en `leads.ts`). Es el aviso para arreglar la causa y que no se repita: sacarlo es vaciar esa variable.
- `after()` y el debounce de 7 s responden; el cron de 5 min levanta lo que quedó `pendiente`. Un turno por chat con `fg_tomar_turno`.
- Web: los botones de WhatsApp de fogonerosmw.com.ar (Joinchat y "Comprar por WhatsApp" del carrito) van al 7107-0390 y arrancan con "vengo de la web"; `esDeLaWeb` en `bot/chats.ts` marca `fg_chats.desde_web` y sale en el aviso de lead, el de venta y el panel. Si se cambia ese texto en la web, se cambia `MARCA_WEB`.
- Si Claudia escribe desde el teléfono o el panel, el bot se calla en ese chat hasta que lo reactiven.
- El bot nunca inventa precios, medidas, stock ni plazos: lo que no está en `fg_contexto` pasa a Claudia.
- Catálogo (`bot/catalogo.ts`, `fg_productos` + `fg_producto_medios`, archivos en `fogoneros/catalogo/` del bucket): la herramienta `mandar_fotos` manda flyer, fotos y video de un producto (más `guia-medidas`, la imagen y el video que comparan las medidas, `asados` con asados reales y los accesorios, que no tienen precio cargado) una sola vez por chat (`fg_reclamar_producto` sobre `productos_enviados`), por URL firmada al `sendMedia` del gateway. Cada envío tarda ~5 s: con dos productos se recorta a 3 archivos. Después de los medios manda `fg_productos.link` sólo si `LINKS_DE_COMPRA` (`bot/modo.ts`) está en `true`: apagado desde el 03/12 hasta que la web cobre con Mercado Pago. El link es el permalink de WooCommerce (cargado el 03/12 con la web al día). Si se cambia un precio en la web, ese link sigue sirviendo; si se oculta un producto, poner `link` en null.
- Flyers: `flyers/generar.mjs` los arma en HTML y los saca con Chrome headless (`node flyers/generar.mjs [clave]`). Tienen los precios escritos (también los de `bienvenida-patas`, grandes y sin "desde": son los del combo con parrilla, brasero y plancha, así los pidió Santi el 06/12, y los de `bienvenida-ruedas`): si cambia un precio, se cambia ahí, se regeneran y se suben como `catalogo/flyer-<clave>.jpg`.
- Primer contacto (lo pidió Santi el 04/12): saludo, audio de bienvenida (`fg_config.audio_path`, el de Santi de 40 s, `bienvenida/santi-diferencias.ogg`), dos flyers (producto inactivo `bienvenida`: `flyer-bienvenida-patas` y `-ruedas`, sin pie, una vez por chat) y la pregunta de personas y zona que escribe el modelo (`PREGUNTA_DE_BIENVENIDA` en `prompt.ts`). Lo que dicen el audio y los flyers está en `prompt.ts` § Primer contacto: si cambian, se cambia ese párrafo. El envío bonificado nunca se afirma: lo confirma Claudia. Probarlo sin mandar: `scripts/eval-bienvenida.mts`.
- Adjuntos del panel (`chats/adjuntos.tsx`, `lib/adjuntos.ts`): el archivo sube directo del navegador al bucket con `createSignedUploadUrl` (por Vercel no pasan más de 4,5 MB) en `salientes/<chat>/`, y `enviarArchivo` sólo recibe la ruta y la valida con `rutaDelChat`. Video de más de 16 MB y todo lo que no sea foto o mp4 sale como documento. El micrófono graba con un toque o manteniendo apretado (Android no dispara `click` en una pulsación larga).
- Webhook autenticado sólo por el header `x-fg-token`. `webhookByEvents`/`webhookBase64` no existen en 2.3.7: son `byEvents`/`base64`.
- Retomar (`bot/retomar.ts`, `chats/retomar.tsx`, pedido de Claudia 09/12): el calendario del chat guarda `retomar_el` y `retomar_nota`; ese día, de 10 a 20, el cron hace que Sonnet escriba un solo texto con la charla y la nota (aunque el bot esté apagado en ese chat). Con fecha puesta no salen seguimientos. Si el modelo dice `ahora_no`, el chat queda para Claudia; si falla, además se le avisa a Santi. Probarlo sin mandar: `scripts/eval-retomar.mts`.
- Perdido (`descartado`) y `no_responde` no reciben seguimientos; para volver a escribirles se usa Retomar.
- Venta (`chats/acciones.ts`, `bot/ventas.ts`): la marca quien atiende, con o sin monto, y se puede deshacer. `venta_el` es el día real: si es anterior a hoy, el aviso a Santi sale como "Venta anotada tarde". El aviso a `AVISOS_VENTAS_A` (si no existe, `AVISOS_LEADS_A`) sale una sola vez por venta (`venta_aviso_at`), 12 s después para que el Deshacer llegue antes; el cron levanta el que no salió. Deshacer una venta ya avisada manda la corrección.
- Cuotas (`lib/pagos/links-cuotas.ts`, herramienta `links_de_cuotas`): cuando preguntan por cuotas de un producto, el bot arma por WC REST un pedido pendiente por cada variante "N cuotas FIJAS MP" (con `fg_chat_id`) y manda un mensaje por link, una vez por producto (`cuotas-<clave>` en `productos_enviados`). Usa `FOGONEROS_WC_KEY`/`FOGONEROS_WC_SECRET` (Vercel y envkit `fogoneros-mw`). Si falla o no hay cuotas, pasa la charla a Claudia. Cada pedido sin pagar queda pendiente en WooCommerce.
- Pagos de la web (`lib/pagos/pedido.ts`, `/api/woocommerce`): el webhook "Pedido actualizado" de WooCommerce (firma HMAC con `WC_WEBHOOK_SECRET`) marca Vendido una charla cuando un pedido pagado con Mercado Pago (`payment_method` `woo-mercado-pago*`, processing/completed con `date_paid`) se acredita, y manda el aviso de venta. La charla sale de la meta `fg_chat_id` del pedido; sin ella, del teléfono de facturación, que en la web lo escribe el comprador. Todo link de cuotas armado a mano lleva `fg_chat_id`. Nunca pisa una venta ya marcada; transferencias las marca Claudia.
- Interés (`bot/interes.ts`): el cron relee las charlas quietas hace 20 min y anota `interesado` o `negociando`. Nunca baja: una señal ya mandada no se retira.
- Señales (`senales.ts`, `senales-etapa.ts`): cada chat sale una vez por etapa (`fg_senales`) hacia `APEX_SENALES_URL` con `APEX_SENALES_CLAVE`. El teléfono viaja sólo como SHA-256; nunca sumar nombre ni texto de la charla. La de compra espera 2 min por si la deshacen. Sin la clave se anotan y no salen.
- Autor de commits: `157671390+manu-180@users.noreply.github.com`.

## Comandos

`npx vitest run` · `npx tsc --noEmit` · `npx eslint src` · `envkit run -- npx next build`
Antes de publicar un cambio del prompt o del modelo: `envkit run -- npx -y tsx scripts/eval-bot.mts` (charlas reales de hoy contra el prompt nuevo, con juez; centavos con Haiku).
