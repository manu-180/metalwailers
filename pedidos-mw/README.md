# Pedidos de Metalwailers

Panel de pedidos del taller (crm.metalwailers.com). Aparte de `fogoneros/`: no comparte pantallas ni tablas.
La definición completa está en `docs/DEFINICION.md`; esto es lo que ya existe.

| Cosa | Dónde |
|---|---|
| Producción | Vercel `pedidos-mw` (team de manu-180), Root Directory `pedidos-mw`, dominio crm.metalwailers.com |
| Base | Supabase `puupsvbfpugcuqpcfnam` ("Metalwailers", plan Free, la misma de Fogoneros; desde el 19/12/2026), tablas `mw_*`. En `ktmbtpuhqqofdkisqseq` quedan las viejas como respaldo: nadie las usa |
| Secretos | envkit `pedidos-mw`: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MW_PEDIDOS_CLAVE`, `MW_PEDIDOS_SECRETO`, `MW_WA_URL`, `MW_WA_KEY`, `MW_WA_INSTANCIA`, `MW_WA_WEBHOOK_TOKEN`, `ANTHROPIC_API_KEY` (la del viejito, la misma de Fogoneros: `ANTHROPIC_API_KEY_METALWAILERS_PERSONAL` quedó sin saldo) |
| Lógica | `src/lib/pedidos.ts` (estados, etapas, plata, grupos del Inicio), con tests |
| WhatsApp | `src/lib/whatsapp.ts` + `src/components/whatsapp.tsx`: instancia `metalwailers-santi` del wa-gateway |

## Lo que hay que saber antes de tocar

- **Acceso**: una sola clave que Manuel pasa a Santi (`MW_PEDIDOS_CLAVE`, la define Manuel; el valor no va en el repo) que deja una cookie firmada. El link que se comparte es
  `https://crm.metalwailers.com/entrar#<clave>`: va después del `#` para que no llegue al servidor ni a los logs.
  Los usuarios por persona de la definición todavía no están.
- **La clave no se puede probar sin fin** (`limites.ts`): 10 pruebas cada 15 minutos por conexión, contadas en `mw_wa_vistos`
  (`clave:ip:<código>`; la IP no se guarda) y borradas al entrar bien. Si la base no contesta queda el freno en memoria, así
  un corte no deja afuera al taller.
- **La cookie lleva su vencimiento firmado**: 30 días. Las de antes del 24/12/2026, que no lo tenían, valen hasta el
  26/01/2027; después de esa fecha se sacan `SIN_VENCIMIENTO_HASTA` y el renglón que la usa en `sesion.ts`.
- **La tabla no tiene policies**: sólo entra el servidor con la service role. El proyecto de Supabase lo comparte
  Fogoneros, que tiene usuarios propios, así que nunca un `using (true)` ni un grant a `anon` o `authenticated`.
- **Datos de prueba**: filas con `es_demo = true`. `envkit run -- node scripts/demo.mjs` las vuelve a sembrar y
  `--borrar` las saca; nunca toca lo cargado de verdad. Sus fechas se corren solas al día de hoy al abrir el panel
  (`demoAlDia` en `src/lib/base.ts`).
- **Etapas, pagos e historial viven en el pedido** (jsonb) y el navegador manda el pedido entero: gana el último
  que guardó. Alcanza para una o dos personas; con WhatsApp y más gente cargando hay que pasar a cambios por campo.
- **Tildar etapas mueve el estado**: la primera lo pasa a En proceso y la última a Terminado. Frenado nunca se
  destraba solo.
- **Inicio agrupa en ocho** (`gruposDe`): A confirmar, Atrasados, Para hoy, Para mañana, Más adelante (al final, lo que no
  tiene fecha), Frenados, Para entregar y Sin cobrar. Los nombres salen de ahí para todas las pantallas. Un pedido cae en un
  solo grupo y el título vale para todos los de adentro (antes "Para hoy" mezclaba lo de mañana y Manuel lo marcó). En
  pantalla `pendiente` se llama "Sin empezar" y `terminado` "Listo": los ids de la base no cambiaron.
- **La acción de un pedido es una sola** (`pasoDe` y `darPaso` en `pedidos.ts`): la tarjeta y el pie de la hoja leen de ahí, así
  nunca ofrecen cosas distintas.
- **La marca se escribe "Metalwailers"**, en una palabra como en el logo, en todo lo que ve la persona.
- **El diseño es el de www.metalwailers.com**: colores, chaflán y curvas están en `globals.css` con los mismos valores. Óxido
  sólo para la acción principal de cada pantalla, lo atrasado y lo nuevo. La paleta de Tailwind está apagada a propósito.
- **Los fondos** (`public/fondos/`): `portada-*` son de Entrar (vertical en celular, apaisada en compu) y `cierre-apaisada`, el de la
  placa de Inicio.
- **La miniatura de la tarjeta es la del proceso que sigue** (`fotoDe`), de `public/trabajos/<id>.webp`; la hoja usa
  `<id>-franja.webp`. Las dos salen de los renders de la web con `node scripts/miniaturas.mjs <carpeta>`. Un trabajo nuevo en
  `TRABAJOS` necesita las suyas (hay un test que lo mira).
- **WhatsApp sólo escucha**: `whatsapp.ts` no tiene función de envío y no se le agrega (`solo-escucha.test.ts` falla si
  algún archivo nombra una ruta de envío, de leído o de presencia). La clave `MW_WA_KEY` sólo tiene alcance sobre
  `metalwailers-santi`. Se vincula por QR o, desde el mismo celular, con el código de 8 letras.
- **Cómo entra un pedido** (`POST /api/webhook/whatsapp`, header `x-mw-token` = `MW_WA_WEBHOOK_TOKEN`; el gateway lo
  registra solo con `webhook/set` al conectar y `estadoWhatsApp` lo repone si falta): `procesar.ts` lee el mensaje
  (`entrada.ts`, puro), lo reclama por id en `mw_wa_vistos` (idempotente; si algo falla se suelta y el gateway reintenta),
  aplica el filtro barato (`prefiltro`: grupos, estados, stickers, reacciones, propios sin pedido, saludos y risas, audios
  sin pedido, excluidos) y recién ahí pregunta a Haiku (`clasificador.ts`, `claude-haiku-5-5`, sin razonamiento: si no, a
  veces no devuelve texto). Fotos y PDF se bajan con `getBase64FromMediaMessage` sólo si pasaron el filtro y van a la IA
  sin guardarse. Un `.dxf`/`.dwg`/`.step` es trabajo directo.
- **Agrupado**: un chat tiene un solo pedido abierto (`mw_pedidos.chat`, sin entregar ni archivado); el mensaje se suma a
  ese. Mientras está en A confirmar la IA reescribe la descripción y suma tipos; confirmado, nada se pisa y sólo se
  completan precio y fecha vacíos; el precio, sólo si lo escribe el taller (el que diga el cliente queda en el historial). Un comprobante queda en `pagos_por_confirmar` y no suma a lo cobrado hasta "Confirmar pago".
- **Consultas desde la web** (`POST /api/consultas`, abierta sólo a `metalwailers.com` y `www`; en desarrollo también a
  localhost): el formulario abre WhatsApp y en paralelo manda la consulta, que entra sola en A confirmar. `consulta.ts`
  (puro) valida, pasa los servicios de la web a trabajos y arma la descripción. `consulta-base.ts` reclama el envío en
  `mw_wa_vistos` (`web:<uuid>`; el pedido lleva ese mismo id, así un reintento nunca lo duplica) y aplica el límite: 6 por
  hora por conexión y 60 entre todos; las marcas llevan un hash, la IP no se guarda.
- **A confirmar se pide aparte, con su propio tope de 100** (`base.ts`): una tanda de consultas falsas no puede tapar los
  pedidos en curso.
- **El teléfono del formulario no está verificado** (cualquiera puede escribir el de otro): la consulta siempre crea un
  pedido nuevo, sin `chat`, y no toca nada de lo que ya estaba. Si hay otro abierto con ese número sólo lo avisa en la
  descripción ("Puso el mismo teléfono que el pedido abierto de … Fijate que sea la misma persona.").
- **El código lo vincula con su WhatsApp**: el mensaje que la web deja armado termina con `Pedido web 7F3A91C2`, los primeros
  8 del `id` del formulario, que es también el `id` del pedido. Cuando llega (`conCodigoWeb` en `procesar.ts`), el pedido se
  queda con el `chat` y el teléfono de quien escribe, y ese texto no se cuenta otra vez; una foto o un plano sí. No vincula si
  el chat está excluido o descartado, si ya tiene otro pedido abierto (queda anotado en el de la web) o si lo mandó el taller.
  Un código que no existe o de un pedido ya vinculado se pasa por alto y el mensaje sigue el camino de siempre. El resumen de
  la IA no reemplaza lo que la persona escribió en la web: va abajo, en un renglón "Por WhatsApp: …".
- **El origen "web" no existe en la base** (el check admite `manual` y `whatsapp`): se guarda `manual` y se reconoce por la
  primera línea del historial (`LLEGO.web`), que por eso nunca se recorta. `origenDe` y `origenEnBase` hacen la traducción.
- **El mail al taller** (`aviso-mail.ts`) sale después de responder, por la función que ya usaba la web, y sólo desde el
  panel publicado: nunca en local, en una vista previa ni en los tests.
- **Privacidad**: de un chat que no es trabajo no se guarda nada (ni el texto; de los mensajes de trabajo se guarda el
  texto, de fotos y audios sólo una nota). "No es un pedido" (`guardarPedido`) marca el chat como `descartado` para
  siempre y borra mensajes y descripción del pedido; Deshacer lo revierte. Si el pedido vino de la web se borra igual, pero el
  chat no se marca. Contactos que nunca se leen: lista en la hoja de WhatsApp (`mw_wa_chats`, motivo `excluido`). Las tablas
  `mw_wa_*` no tienen policies ni grants.
- **`chat` y `pagos_por_confirmar` son del servidor** (webhook y consultas): el navegador no los manda y `guardarPedido` no los toca; los
  comprobantes se resuelven por la acción `resolverComprobante`, en el servidor.
- **Audios**: con pedido abierto en ese chat se transcriben (`transcribir.ts`, Groq, con el modelo turbo de respaldo porque el
  tope diario es por modelo) y se clasifican como un texto; si no se pudo, queda "mandó un audio". De un chat sin pedido no se
  baja ni se transcribe nada: puede ser familia.
- **Todavía no**: fotos y planos sin guardar (queda la nota de la IA), el aviso a Santi de un pedido nuevo, y leer los
  comprobantes con Sonnet si Haiku no puede.
- **El panel se refresca solo**: `router.refresh()` cada 12 s con la pestaña visible (sin Realtime: las tablas no tienen
  policies) y el estado de WhatsApp cada 60 s. `mw_wa_conexion` existe sólo desde el primer `open`
  (`guardarConexion`: un QR vencido sin escanear también avisa `close`); con fila y sin conexión = "WhatsApp desconectado" (punto rojo y aviso en la hoja).
- **Un refresco no pisa lo recién tocado** (`mezclar` en `pedidos.ts`): la respuesta salió antes del cambio y lo borraría de la vista.
- **Lo que se toca se ve en el momento y se guarda atrás** (`cola.ts`): de cada pedido sale un guardado por vez, en orden, y si
  hay varios esperando sólo viaja el último. Si uno falla, el pedido vuelve a como estaba en la base y queda el aviso "No se
  guardó" con Reintentar, que no se va solo.
- **Sin conexión** el panel sigue andando y una franja lo dice: lo que se guarda espera y sale solo al volver. Lo hace
  `experimental.useOffline` de Next (`next.config.ts`): al subir de versión hay que volver a probarlo, sin eso un corte saca a la
  persona del panel.
- **Desconectar WhatsApp sale a los 6 segundos**, cuando ya no está el Deshacer: después sólo se vuelve atrás escaneando el QR.
- **La sesión se mira en `app/(panel)/layout.tsx`** además de en la página: si no, quien no entró ve primero el esqueleto del panel.
- **Una tarjeta que cambia de grupo viaja** (`useViaje` en `viaje.ts`): toda lista de pedidos cambia por `poner` o `volver`, que
  miden antes; un `setPedidos` suelto se queda sin animación.

## Comandos

`npx vitest run` · `npx tsc --noEmit` · `npx eslint src` · `envkit run -- npx next build`

En local: `npm run local`, en http://localhost:3210 y con la clave `local`. Arranca con pedidos, base y WhatsApp de mentira, sin ningún secreto.
`npm run local -- --compilado` hace lo mismo con la versión de producción, que es la que sirve para mirar animaciones y velocidad.
Contra la base de verdad: `envkit run --only NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY -- node scripts/dev-local.mjs`, con la misma clave.

## Cambiar la key de Claude

`ANTHROPIC_API_KEY` vive en Vercel (`pedidos-mw`). El `ignoreCommand` cancela el redeploy del mismo commit, asi que una key nueva recien se toma con un commit que toque algo dentro de `pedidos-mw/`.
