# Panel de pedidos de Metal Wailers: definición (borrador, 17/12/2026)

Estado: **en definición, sin construir**. Falta el audio largo de Santi contando qué hace Metal Wailers
(pedido por Manuel el 16/12 21:20). Lo marcado *a confirmar* espera eso o las preguntas del final.

Vive en `pedidos-mw/` y no en `docs/` de la raíz: esa carpeta es el build de Flutter que publica
www.metalwailers.com, y un `.md` ahí quedaría servido en el sitio.

## El problema (Santi, audio del 16/12 14:47)

- Los pedidos de Metal Wailers le llegan al **WhatsApp personal** de Santi (11 6291-3437, el que figura
  en la web), mezclados con amigos, familia y clientes de confianza.
- Clientes le **transfieren plata por trabajos chicos**, él se olvida, a los días le reclaman ("¿ya
  tenés lo que te pedí?") y tiene que buscar el mensaje para saber qué era y pasárselo a los chicos del
  taller corriendo.
- Quiere que **un tercero (Clau u otra persona)** tenga el registro y vea el avance sin depender de su
  celular ni de su memoria.

## La idea (Manuel, audio del 16/12 21:20)

Un panel **aparte del de Fogoneros** (no se mezclan datos ni pantallas), conectado al celular personal
de Santi porque Metal Wailers no tiene número propio. Cada pedido que entra aparece con su estado y,
si está frenado, con el motivo, para resolverlo. Separado por tipo de trabajo. Lo pueden ver Clau u
otra persona.

## Para quién

| Quién | Qué hace en el panel |
|---|---|
| Santi | Confirma los pedidos detectados, ve todo de un vistazo, recibe el aviso de lo que se está por vencer |
| Clau (u otra persona de oficina) | Carga y actualiza estados, anota pagos, ve qué está frenado y por qué, responde "¿ya está?" sin preguntarle a Santi |
| Los chicos del taller (*a confirmar*) | Ven qué tienen que hacer hoy y lo marcan terminado. Si no usan celular, Clau lo hace por ellos |

## Qué es un pedido

Lo mínimo para que deje de perderse:

- **Cliente**: nombre y teléfono (sale del chat), empresa si la hay.
- **Qué pidió**: texto corto escrito por la IA a partir del chat ("corte láser de 20 chapas 3 mm según
  plano"), con las fotos, planos y audios del chat adjuntos.
- **Tipo de trabajo**: uno o más de la lista de abajo.
- **Plata**: presupuesto (si se pasó), lo pagado y cuándo, con el comprobante adjunto. Saldo a cobrar.
- **Fecha comprometida**: la que se le dijo al cliente, si se dijo.
- **Estado** y, si está frenado, el **motivo**.
- **Link al chat** de WhatsApp del cliente para abrirlo de un toque.

## Estados

| Estado | Qué significa | Quién lo mueve |
|---|---|---|
| Por confirmar | La IA cree que en este chat hay un pedido nuevo. Nadie lo aprobó todavía | Solo (detección) |
| Pendiente | Confirmado, todavía no se empezó | Santi o Clau al confirmar |
| En proceso | El taller lo está haciendo | Quien lo arranca |
| Frenado | No puede avanzar. **El motivo es obligatorio** (falta material, falta plano o medida, falta seña, espera al cliente, máquina rota, otro) | Quien lo frena |
| Terminado | Listo para retirar o entregar | Taller o Clau |
| Entregado | El cliente se lo llevó y está todo cobrado | Clau |

"Entregado" se suma a los cuatro de Manuel porque "terminado" y "cobrado y retirado" no son lo mismo: un
trabajo terminado que nadie retiró ni pagó es justo el que después se pierde.

Todo cambio de estado tiene Deshacer y queda en el historial del pedido (quién y cuándo).

## Tipos de trabajo

Primera lista, sacada de la web (servicios de metalwailers.com). *A confirmar con el audio de Santi*,
sobre todo cuáles son los que más le piden por WhatsApp:

- Corte láser CNC
- Corte plasma CNC
- Plegado de chapa
- Curvado de tubos y perfiles / cilindrado (rolado)
- Corte con guillotina
- Punzonado y balancín (series)
- Soldadura (MIG, TIG, por punto)
- Pintura a horno (electrostática)
- Fabricación a medida (el trabajo completo, de diseño a entrega)

El panel filtra por tipo; un pedido puede tener varios (corte + plegado + pintura).

## Cómo entra un pedido

1. **Conexión**: el WhatsApp personal de Santi se vincula como dispositivo (igual que WhatsApp Web) a una
   instancia nueva del gateway (`metalwailers-santi`, aparte de `fogoneros-mw`). Santi sigue usando su
   celular igual que hoy.
2. **Detección**: cada mensaje entrante pasa por un clasificador barato (Haiku) que contesta una sola
   cosa: ¿esto es trabajo de Metal Wailers? Señales: pide presupuesto, manda plano o foto de una pieza,
   habla de medidas, materiales o espesores, manda un comprobante de transferencia, pregunta "¿ya está?".
3. **Agrupado**: si el chat ya tiene un pedido abierto, el mensaje se suma a ese pedido (no duplica). Si
   no, nace uno en **Por confirmar** con el resumen escrito por la IA.
4. **Comprobantes**: una foto de transferencia se lee (monto, fecha, banco) y queda como pago a confirmar
   en el pedido de ese chat. Este es el caso exacto del audio de Santi.
5. **Confirmar**: Santi o Clau tocan "Es un pedido" (pasa a Pendiente) o "No es trabajo" (se descarta y
   el chat se puede marcar como personal para siempre).
6. **Recordatorio**: un pedido pagado que sigue en Pendiente o Frenado más de X días (*a definir*) le
   llega a Santi y a Clau como aviso, antes de que lo reclame el cliente.

## Lo personal de Santi no se guarda

Es su teléfono personal: ahí están su familia, sus amigos y Fogoneros. Regla de diseño:

- Sólo se guarda el contenido de los chats que el clasificador marcó como trabajo o que alguien confirmó.
  Del resto no queda nada: ni texto, ni audio, ni foto.
- **Lista de excluidos**: contactos y grupos que nunca se leen (familia, amigos, grupos). Santi la arma
  una vez desde el panel; también se suma un chat ahí al tocar "No es trabajo / es personal".
- Clau ve sólo pedidos y los mensajes de esos pedidos, nunca la lista de chats del teléfono.
- Fogoneros ya tiene su número (7107-0390): si un cliente de fogoneros le escribe al personal de Santi,
  el panel lo marca como Fogoneros y no lo mezcla (*a confirmar si conviene derivarlo al panel de
  Fogoneros*).

## El panel no habla por Santi

- **Nada sale del número de Santi sin que él lo apruebe.** No hay bot que conteste ahí.
- La única salida posible (fase 2, si Santi la quiere): un botón "Avisar al cliente que está listo" que
  arma el mensaje y lo deja para que Santi o Clau lo manden con un toque, mirándolo antes.
- Leer sin delatar: la instancia no marca como leído, no muestra "escribiendo" ni cambia su presencia.
  Si Santi todavía no abrió un mensaje, para el cliente sigue sin leer.
- La regla de "sólo escuchar" del número personal de Manuel (`closer-manuel`) no aplica a Santi, pero la
  práctica es la misma hasta que Santi diga lo contrario.

## Decisiones técnicas

| Tema | Decisión | Por qué |
|---|---|---|
| Base | Supabase `ktmbtpuhqqofdkisqseq` (la de Fogoneros), tablas con prefijo `mw_`, acceso por `mw_es_equipo()` | No hay cupo de proyectos gratis (ver memoria de Fogoneros). Prefijo y función propios = cero cruce con `fg_*` |
| Panel | Next.js aparte en `pedidos-mw/`, proyecto Vercel propio, dominio `pedidos.metalwailers.com` (*a confirmar*) | "No mezclarlo" con Fogoneros. Se reusan piezas (captura, adjuntos, login) copiando, no compartiendo pantallas |
| WhatsApp | Instancia nueva en el `wa-gateway`, mismo webhook con token propio | Ya probado con Fogoneros (QR y pairing code) |
| IA | Haiku para clasificar y resumir; Sonnet sólo para leer comprobantes si Haiku falla | Cientos de mensajes personales por día: tiene que ser barato |
| Login | Usuarios por persona (Santi, Clau, taller) con rol | Saber quién movió qué |
| Velocidad | Lista server-rendered, cambios de estado optimistas con Deshacer, Realtime para lo nuevo | Regla de velocidad percibida |

### Riesgos a resolver antes de construir

- **Volumen y costo**: un teléfono personal recibe mucho. Filtrar antes del modelo (excluidos, grupos,
  stickers, mensajes propios cortos) para que el clasificador vea poco. Medir una semana en sólo-captura
  antes de prender la IA.
- **Historial**: al vincular, WhatsApp no trae todo el pasado. Pedidos viejos (lo ya transferido) se
  cargan a mano o con un barrido único de los chats que Santi marque.
- **Privacidad de terceros**: lo de familia y amigos no se guarda (regla de arriba). Que Santi lo sepa y
  lo apruebe antes de vincular.
- **Sesión del dispositivo**: si Santi cierra sesión en "Dispositivos vinculados" se corta la captura. El
  panel muestra si está conectado y avisa si se cae.

## Qué ve Clau

1. **Hoy**: lo por confirmar, lo frenado (con motivo, primero) y lo que vence esta semana.
2. **Tablero por estado** (columnas) con filtro por tipo de trabajo y por cliente.
3. **Pedido**: resumen, adjuntos, pagos con comprobante, historial de estados y el chat del cliente
   (sólo lo de ese pedido).
4. **Cobros**: pagado vs. a cobrar, por pedido.

## Lo que falta para cerrar la definición

1. El audio de Santi: qué hace, qué le piden más, cómo es hoy el circuito de un trabajo.
2. Las preguntas del mensaje a Santi (abajo).
3. Decidir si los chicos del taller usan el panel o sólo Clau.

## Mensaje para Santi (lo manda Manuel)

Ver el chat de la sesión del 17/12; las preguntas son: cuántos pedidos por semana, qué tipos de trabajo
le piden más, quién usaría el panel además de Clau, cómo se cobra hoy (seña, total, a la entrega), qué
número es el 11 4194-1235 que figura en la web, y que acepta conectar su WhatsApp con la regla de que
lo personal no se guarda y nada sale sin su OK.
