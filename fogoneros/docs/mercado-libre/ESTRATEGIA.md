# Mercado Libre de Fogoneros MW: estrategia y manual de ejecución

Escrito el 10/12/2026 para que una sesión de Claude en otra PC (la que tiene abierta la cuenta de
Mercado Libre de Santi) arme todo sin volver a preguntar lo que ya se sabe. Si sos esa sesión:
leé este archivo entero, después `fogoneros/CLAUDE.md`, y arrancá por **Cómo se ejecuta** al final.

Lo que dice "verificar en pantalla" no se pudo confirmar con una fuente oficial al escribir esto:
se mira en el panel de Mercado Libre al hacerlo y se corrige este archivo con lo que se vio.

---

## Objetivo

Sumar un segundo canal de ventas para la temporada (Navidad, fin de año, verano) sin romper lo que
ya funciona por WhatsApp, y sin perder plata en comisiones ni en fletes.

- **Meta de la prueba (30 días, hasta ~10/01/2027):** 8 a 15 ventas por Mercado Libre con
  publicidad, sin ningún envío que le cueste a Santi más de lo que cobra.
- **Presupuesto de publicidad (propuesta del 11/12):** 5.000 ARS por día (~150.000 en 30 días), con
  pico de 8.000 del 18 al 23/12 si el ACOS da. Arranca con los 100.000 que Santi pasó el 09/12 y se
  repone antes de que se terminen. Por qué no más: Mercado Ads no se puede segmentar por zona, así
  que parte de los clics viene de gente lejana que sólo puede retirar; la plata para la zona de El
  Talar ya la pone Meta (50.000 por día desde el 09/12). Mercado Libre se paga por clic: si no hay
  búsquedas, no gasta.
- **Regla de oro:** en Mercado Libre Santi tiene que cobrar neto, después de la comisión, lo mismo o
  más que en efectivo. La comisión la paga el precio, no su margen (que es ~20%).

## Lo que ya sabemos del negocio (no volver a preguntar)

| Dato | Valor | Fuente |
|---|---|---|
| Fábrica y showroom | Benavídez: Altos Mall, Av. Juan D. Perón 4175, local 17 (Tigre) | `fg_contexto` |
| Horario showroom | mar a vie 16-19, sáb 11-16; dom y feriados con cita (Claudia) | Claudia, 09/12 |
| Producto | chapa 3,2 mm, pintura hasta 650°, 3 años de garantía, doble altura de parrilla | `fg_contexto` |
| Margen | ~20% neto, a ojo | Santi, 01/12 |
| Ventas | 20 por mes en mes flojo, 40 en uno bueno; capacidad 500 por mes | Santi, 01/12 |
| Envíos hoy | entrega propia hasta 50 km; resto del país por Andreani, el costo lo coordina Claudia | `fg_contexto` |
| Envío caro de referencia | uno al sur salió ~200.000 ARS de flete | Manuel, 10/12 |
| Zona de la pauta de Meta | círculo de 25 km con centro en El Talar (-34.4733, -58.6553), envío gratis ahí | 09/12 |
| Quién atiende | Claudia (no es vendedora); el bot de WhatsApp contesta y le pasa los casos | |

Precios vigentes (efectivo o transferencia, y total en 3 cuotas con link de Mercado Pago):

| Producto | Efectivo | 3 cuotas (total) |
|---|---|---|
| Clásico 60 | 295.000 | 355.500 |
| Clásico 80 | 436.000 | 525.250 |
| Clásico 100 | 565.000 | 680.500 |
| Clásico 120 | 760.000 | 915.600 |
| Full 60 | 397.000 | 480.000 |
| Full 80 | 517.000 | 622.800 |
| Full 100 | 650.000 | 783.100 |
| Full 120 | 795.000 | 957.700 |
| Fogón y Ranchada 80 | 390.000 | 470.000 |
| Fogón y Ranchada 100 | 515.000 | a confirmar (Claudia) |
| Campero 100 | 907.000 | 1.092.500 |
| Carretón 100 | 960.000 | 1.160.000 |
| Carretón 120 | 1.138.000 | 1.370.000 |
| Parrilla rectangular móvil 1,50 m | 1.300.000 | 1.565.000 |

Antes de publicar, releer los precios de `fg_contexto` (base `ktmbtpuhqqofdkisqseq`): si cambiaron,
manda la base, no esta tabla.

---

## Decisiones de la estrategia (y por qué)

### Precio: el de 3 cuotas

**Propuesta:** en Mercado Libre cada combo se publica al precio total en 3 cuotas de la lista
(columna de la derecha). Es ~20% más que el efectivo.

Cuenta con el Clásico 80: se publica a 525.250. La comisión de Hogar, Muebles y Jardín en publicación
Clásica ronda el 13-14% (verificar en pantalla: Mercado Libre la muestra al publicar). Al 14% son
73.535, y a Santi le quedan ~451.700: un 3,6% más que los 436.000 en efectivo. O sea: **en Mercado
Libre cobra lo mismo que en efectivo y la comisión la paga el comprador**, que igual ya está
acostumbrado a que el precio de lista sea el de cuotas.

- Nunca publicar al precio de efectivo: la comisión se come 14 de los ~20 puntos de margen.
- Mercado Libre no deja anunciar un precio más bajo "por fuera" ni mandar al comprador a WhatsApp
  para pagar menos. No se menciona el precio de efectivo en ningún lado de la publicación.
- Esto es plata y lo decide Santi: el precio de 3 cuotas es la propuesta; si quiere otro, se recalcula
  con la misma cuenta (neto después de comisión ≥ precio en efectivo).

### Tipo de publicación: Clásica

- **Clásica** (comisión ~13-14%): el comprador igual puede pagar en cuotas, con el interés de su
  tarjeta. Es la que va.
- **Premium** (comisión ~16,5-19,5%, verificar en pantalla) agrega cuotas sin interés pagadas por
  Santi. Con 20% de margen no da. Se reconsidera sólo si en 30 días las Clásicas no venden y se sube
  el precio en la misma proporción.

### Envíos: cerca gratis, lejos nunca a pérdida

Mercado Libre **no deja elegir en qué zona se ve una publicación** ni a quién se le muestra un
anuncio de Product Ads (no hay segmentación geográfica como en Meta). La zona se controla con
**las formas de entrega que se ofrecen**. Ese es el centro de la estrategia.

Los combos pesan mucho (chapa de 3,2 mm). Mercado Envíos común (colecta o despacho en punto) tiene
tope de ~30 kg de peso real y 260 cm sumando los tres lados de la caja (tabla de noviembre de 2026,
verificar en pantalla). Casi seguro los combos no entran y los accesorios chicos sí. Por eso:

| Zona | Cómo llega | Quién paga |
|---|---|---|
| **Zona 1:** hasta 25 km de El Talar (la misma de Meta: zona norte, Tigre, Escobar, Pilar, San Isidro, San Fernando, Malvinas, José C. Paz, San Miguel) | **Mercado Envíos Flex** con el flete propio de Santi | **Gratis** para el comprador |
| **Zona 2:** de 25 a 50 km (CABA y resto del AMBA que Santi ya cubre) | Flex, sólo si Santi acepta llevarlo; si no, retiro | Gratis o costo a definir con Santi |
| **Resto del país** | **Retiro en el showroom** (lo único que se ofrece) | El comprador |
| Accesorios livianos (sartenes, fundas, discos chicos) | Mercado Envíos común a todo el país | Lo que marque Mercado Libre |

Datos de Flex (portal de vendedores de Mercado Libre): disponible en AMBA y Córdoba, el vendedor
elige las zonas por código postal o por mapa en *Ventas → Envíos → Mercado Envíos Flex → Zonas*, y
se puede configurar hasta 80 kg y 300 cm por lado para productos grandes. Pide reputación amarilla o
verde. Verificar en pantalla que la cuenta de Santi lo tenga habilitado; si no, ver **Plan B**.

**Cómo se apunta igual a El Talar (la palanca de zona):** quien busca desde zona norte ve "Llega
mañana" o "Envío gratis" (Flex) en la lista de resultados; quien busca desde otra provincia ve sólo
"Retiro en el local". Esa etiqueta pesa en el clic y en la compra, así que la publicidad termina
rindiendo sobre todo en la zona aunque se muestre en todo el país. Además:

- Descripción y primera línea de cada respuesta del bot: "Envío sin cargo en zona norte (Tigre,
  Escobar, Pilar, San Isidro...)" para que el de lejos no compre por error.
- En el seguimiento semanal se mira de qué partido viene cada venta y cada pregunta. Si más de la
  mitad de los clics viene de lejos sin comprar, se baja el presupuesto de la campaña "resto" antes
  que el de "más buscados".
- Navidad: Flex sólo sirve si se entrega a tiempo. Fecha tope de compra con entrega antes del 24/12
  la pone Santi; después de esa fecha se pasa a "disponibilidad de stock" con los días reales.

Reglas de envío que no se rompen:

1. **Medidas y peso reales del bulto armado para entregar** (pesarlo en una balanza). Mercado Libre
   re-mide en la colecta y si se declaró de menos cobra la diferencia y puede sancionar.
2. **Nunca ofrecer envío a todo el país en los combos.** Con eso se evita el flete de 200.000 al sur.
3. Si alguien de lejos compra con retiro y después pide envío: Claudia le cotiza Andreani por la
   mensajería de la venta y lo paga el comprador aparte (por la mensajería de Mercado Libre, nunca
   pasando a WhatsApp). Si no quiere, que cancele **él**: una cancelación del vendedor baja la reputación.
4. Flex obliga a entregar en el día o al siguiente según el horario de corte que se configure. Poner un
   corte que Santi pueda cumplir (ej. 13 h, sin domingos). Una entrega tarde baja la reputación más
   que cualquier otra cosa.

**Plan B** si Flex no está habilitado o no acepta el peso: publicar los combos con **retiro en
persona** como única forma de entrega y, en la descripción, "Envío sin cargo en zona norte: lo
coordinamos por la mensajería después de la compra" (sin teléfono ni dirección; ver reglas). La
entrega propia sigue siendo gratis en Zona 1, pero sin la etiqueta de "Llega mañana" que da Flex.

### Qué se publica

Una publicación por combo y medida, no una con variantes: cada medida aparece en su búsqueda
("fogonero 80 cm") y la publicidad se mide por publicación.

**Tanda 1 (ya, para Navidad):** los 13 combos con precio: Clásico 60/80/100/120, Full 60/80/100/120,
Fogón y Ranchada 80, Campero 100, Carretón 100 y 120, Parrilla rectangular móvil.

**Tanda 2 (cuando Claudia pase precios):** Fogón y Ranchada 100, accesorios sueltos (extensiones,
discos, sartenes, fundas, tapa mesa, estaca libro, cuarto de parrilla). Los accesorios son el
producto ideal para Mercado Envíos a todo el país: livianos y sin flete caro.

### Cómo se arma cada publicación

- **Título** (máximo 60 caracteres, sin mayúsculas sostenidas, sin "envío gratis", "oferta" ni
  signos): producto + medida + lo que trae + material. Ejemplos:
  - `Fogonero 80 Cm Con Parrilla Brasero Y Plancha Chapa 3,2mm`
  - `Fogonero 100 Cm Con Estaca Asador Parrilla Y Plancha`
  - `Fogonero Carreton 120 Cm Con Ruedas Parrilla Y Accesorios`
  - `Parrilla Movil 1,50 M Con Ruedas Para 50 Personas Brasero`
- **Categoría:** la que proponga Mercado Libre para "fogonero" (suele ser Hogar, Muebles y Jardín →
  Jardín y Aire Libre → Parrillas/Fogoneros). Verificar en pantalla.
- **Fotos:** entre 6 y 10. La primera, el fogonero solo sobre fondo claro, de frente y entero
  (Mercado Libre penaliza la primera foto con texto, logos o collage). Después: armado con fuego,
  detalle de la chapa, la parrilla en sus dos alturas, el brasero, una con gente para dar escala, el
  showroom. Mínimo 1200×1200. Salen de `fg_producto_medios` (bucket `fogoneros`, carpeta `catalogo/`)
  y de la tienda de fogonerosmw.com.ar. Ninguna foto puede tener teléfono, Instagram ni web.
- **Video:** el clip de cada producto que ya está en `fg_producto_medios` (vertical, corto), si la
  pantalla lo acepta; si no, el video del canal (clips de Mercado Libre).
- **Ficha técnica:** completar todos los atributos que pida (material: acero; espesor 3,2 mm; diámetro;
  altura; cantidad de personas; con ruedas sí/no; marca: Fogoneros MW; modelo). Las publicaciones con
  ficha completa rankean más arriba.
- **Garantía:** de fábrica, 3 años.
- **Stock y disponibilidad:** se fabrican. Poner stock 5 por publicación y, si se vende sin stock
  armado, usar "disponibilidad de stock" con los días reales de fabricación que diga Santi (verificar
  en pantalla cuántos días deja). Que nunca se venda algo que no se puede entregar a tiempo.
- **Descripción** (texto plano, sin links, sin teléfono, sin dirección, sin Instagram):

```
FOGONERO {MEDIDA} CM · COMBO {CLÁSICO|FULL|...}

Fabricamos fogoneros hace más de 20 años. Este combo trae:
- Fogonero de {MEDIDA} cm en chapa de 3,2 mm
- Parrilla semicircular con doble altura
- Brasero
- {Plancha | Estaca asador de X m (hasta Y kg) | Provoletera}
{- Sartén o provoletera de regalo, si corresponde}

Para cuántos: hasta {N} personas.

Por qué dura:
- Chapa de 3,2 mm, no se deforma con el fuego
- Pintura para alta temperatura, hasta 650 grados
- La parrilla va directo al fuego: no se dobla ni se desuelda
- 3 años de garantía de fábrica

Entrega:
- Zona norte del GBA: envío sin cargo con nuestro propio flete
- Podés retirarlo por nuestro showroom en Benavídez (la dirección te aparece al comprar)

¿Dudas con la medida? Preguntanos y te decimos cuál te conviene según cuántos son.
```

### Publicidad (Product Ads de Mercado Ads)

Requisitos (documentación de Mercado Libre): reputación amarilla o mejor, cuenta con más de 15 días,
alguna venta previa y sin facturas vencidas. Si la cuenta de Santi no los cumple, la publicidad
espera y se arranca sólo con las publicaciones (ver **Si no se puede pautar**).

Se paga por clic, el presupuesto es diario y se cobra a la cuenta de Mercado Libre de Santi (no a la
tarjeta de Manuel como Meta). Hay dos modos: automático (Mercado Libre elige qué publicaciones) y
personalizado. Va **personalizado**, dos campañas:

| Campaña | Publicaciones | Presupuesto diario | Objetivo |
|---|---|---|---|
| **Fogoneros · más buscados** | Clásico 80, Clásico 100, Full 80, Full 100 (ajustar con el que Santi diga que más vende) | 3.500 ARS | Rentabilidad / ROAS alto |
| **Fogoneros · resto** | Clásico 60 y 120, Full 60 y 120, Ranchada 80, Campero, Carretones, Parrilla móvil | 1.500 ARS | Crecimiento |

Total 5.000 ARS por día ≈ 150.000 en 30 días (el monto final lo aprueba Santi).

Cuánto se puede gastar por venta: con el precio de 3 cuotas, a Santi le queda ~20% del precio de
efectivo + ~3% extra ≈ **19% del precio publicado** antes de publicidad. Eso es el ACOS de empate.
El objetivo es la mitad:

- **ACOS objetivo 10%** (en la campaña de más buscados) y 15% en la de resto.
- Si el panel ya no tiene ACOS sino **ROAS objetivo** (en algunos países cambió en marzo de 2026;
  verificar en pantalla): ROAS 10 y ROAS 7, que es lo mismo dicho al revés.

Reglas de manejo (las aplica Claude cada semana; ver **Seguimiento**):

1. Los primeros 7 días no se toca nada: Mercado Ads aprende.
2. A los 7 días, una publicación con más de 60 clics y ninguna venta sale de la campaña y se revisa
   (precio, primera foto, título).
3. Una publicación con ACOS menor al 8% y presupuesto agotado todos los días: se sube 30% el
   presupuesto de su campaña, sin pasar el total del mes que aprobó Santi.
4. ACOS mayor al 19% dos semanas seguidas: se pausa esa publicación en la publicidad (sigue publicada).
5. Del 20 al 24/12 es el pico: si las campañas venden, se sube 50% esos días y se vuelve después.

### Si no se puede pautar

Publicar igual las 13 publicaciones, con Flex en zona norte: las primeras ventas sin publicidad dan
la reputación y la antigüedad que pide Product Ads. Los 100.000 quedan guardados hasta que se pueda
pautar; la campaña de Meta no se toca por esto.

---

## Atención: Claudia y el bot

### Acceso para Claudia: Colaboradores

Mercado Libre tiene **Colaboradores**: cada persona entra con su propio usuario a la cuenta de Santi,
con los permisos que él elige, sin compartir la contraseña.

- Se hace desde la cuenta de Santi: *Mi perfil → Configuración → Colaboradores* (verificar el camino
  en pantalla). Se elige el rol y los permisos.
- Claudia necesita **un mail que no tenga cuenta de Mercado Libre**. Si el suyo ya tiene cuenta,
  crearle uno nuevo (ej. un Gmail tipo `claudia.fogonerosmw@gmail.com`) y anotarlo en envkit
  `fogoneros-mw` como `ML_CLAUDIA_MAIL` (la contraseña la elige ella, no se guarda).
- Permisos para Claudia: preguntas, ventas, mensajes y envíos. **Sin** permiso para publicaciones,
  facturación, publicidad ni datos de la cuenta.
- Ella atiende desde la app de Mercado Libre en su celular con su usuario.

### El bot contesta las preguntas de Mercado Libre

Se puede: la API oficial de Mercado Libre avisa cada pregunta nueva por webhook (tópico `questions`)
y se contesta con `POST /answers`. Se construye en esta app (`fogoneros/`), con el mismo
conocimiento que usa el bot de WhatsApp (`fg_contexto`) y **reglas propias de Mercado Libre**:

- **Prohibido** en una respuesta: teléfono, WhatsApp, mail, Instagram, links, la dirección del
  showroom, "escribinos por afuera", o el precio de efectivo. Mercado Libre lo considera sacar la venta
  de la plataforma y sanciona la cuenta (hasta suspenderla). El filtro se hace en código, no sólo en
  el prompt: si la respuesta tiene un número de 8+ dígitos, una `@`, `www`, `http`, "whatsapp",
  "wsp", "instagram" o "Perón", no sale y queda para Claudia.
- Corta: 2 a 4 líneas, responde exactamente lo que preguntó, termina invitando a comprar o a
  preguntar otra cosa. Tono de vendedor de Mercado Libre: con tilde y signos, **no** el tono de
  WhatsApp como Manuel (eso es para WhatsApp).
- Ejemplos de preguntas que llegan y cómo se contestan:
  - "¿Hacen envío a Pilar?" → "¡Hola! Sí, a Pilar llega sin cargo con nuestro flete. Comprá con la
    opción de envío y lo coordinamos por la mensajería de la compra. ¡Saludos!"
  - "¿Envían a Neuquén?" → "¡Hola! Por ahora en Mercado Libre lo entregamos en zona norte del GBA o
    se retira por el showroom en Benavídez. Si comprás con retiro, por la mensajería de la compra te
    cotizamos el envío con Andreani. ¡Saludos!"
  - "¿Para cuántos alcanza?" → la tabla de personas por medida.
  - "¿Tienen otro precio en efectivo?" → "El precio es el publicado y podés pagarlo en cuotas con
    Mercado Pago." (nunca el de efectivo)
- **Arranque seguro:** las dos primeras semanas el bot escribe la respuesta y la deja como borrador
  en el panel; Claudia la aprueba con un toque (o la corrige, y la corrección se vuelve una nota que
  entrena al bot, como en WhatsApp). Cuando 20 respuestas seguidas salen sin corregir, pasa a
  automático en horario de 8 a 22, y fuera de horario igual contesta (una pregunta sin responder 12 h
  pierde la venta).
- Mensajes después de la venta (`/messages/packs/...`): el bot **no** los contesta solo; avisa a
  Claudia en el panel. Ahí se coordina la entrega.

Cómo se construye (para la sesión que lo haga; skill `supabase`, `claude-api`, TDD):

1. **App de Mercado Libre:** en developers.mercadolibre.com.ar, con la cuenta de Santi (dueña),
   "Crear aplicación": nombre "Fogoneros MW panel", redirect `https://app.metalwailers.com/api/ml/oauth`,
   notificaciones a `https://fogoneros-app.vercel.app/api/ml/notificaciones`, tópicos `questions`,
   `orders_v2`, `messages`, `items`. Sólo scopes de Mercado Libre (desde el 30/08/2026 la app de
   Mercado Libre va separada de la de Mercado Pago).
2. **OAuth:** Santi entra una vez al link de autorización; el código se cambia por tokens en
   `POST https://api.mercadolibre.com/oauth/token`. El access token dura 6 horas; el refresh token
   se usa **una sola vez** y cada renovación devuelve uno nuevo que hay que guardar. Se guardan en una
   tabla `fg_ml_cuenta` (con RLS sin acceso desde el cliente), no en envkit, porque cambia sola.
   `ML_CLIENT_ID` y `ML_CLIENT_SECRET` van a envkit `fogoneros-mw` y a Vercel.
3. **Webhook** `/api/ml/notificaciones`: responde 200 en menos de 500 ms y procesa después (la cola o
   `after()` de Next). Valida que el `user_id` sea el de Santi y vuelve a pedir el recurso a la API
   (nunca confiar en el cuerpo del aviso).
4. **Tablas:** `fg_ml_preguntas` (id de Mercado Libre, item, texto, borrador, respuesta, estado,
   quién respondió) y las preguntas se ven en el panel como una pestaña "Mercado Libre".
5. **Evaluación** antes de prender el modo automático: `scripts/eval-ml.mts` con 30 preguntas reales
   o típicas, que verifica cero datos de contacto y respuestas correctas de medida, envío y precio.

### Claude manejando la cuenta

Dos caminos, se usan los dos:

1. **Navegador (para publicar y armar la publicidad la primera vez):** en la PC donde está la sesión
   de Santi, Claude maneja el navegador. Lo más simple es el navegador integrado de la app de Claude
   (Santi o Manuel entran una vez a mercadolibre.com.ar ahí) o Claude in Chrome, si la sesión está en
   Chrome. Edge no lo maneja Claude in Chrome: si la sesión está en Edge, iniciar sesión también en
   Chrome o en el navegador integrado. Claude nunca escribe la contraseña ni los códigos: el login lo
   hace la persona.
2. **API (para todo lo que se repite):** con la app y el OAuth del punto anterior, Claude puede crear
   y editar publicaciones (`POST /items`, `PUT /items/{id}`), subir fotos, cambiar precio y stock,
   leer ventas y preguntas, y manejar Product Ads (`.../advertising/.../product_ads/campaigns`: crear,
   cambiar presupuesto y objetivo, leer métricas). Si la API de publicidad devuelve 404 "No permissions
   found", la cuenta todavía no tiene Product Ads: se hace desde el navegador.

---

## Cómo se ejecuta (checklist para la sesión en la otra PC)

Cada paso que hace una persona va de a uno, diciendo qué tocar y qué debería ver.

**Antes de publicar: las preguntas para Santi** (11/12, las manda Manuel por WhatsApp; las
respuestas se anotan acá con fecha):

1. (Respondida mirando la cuenta el 12/12: verde, 15 ventas, publicidad habilitada.) Nueva: ya
   tenés 25 publicaciones viejas; ¿las rehacemos de cero con fotos y video, o arreglamos esas?
2. ¿Publicamos al precio de 3 cuotas? Así, después de la comisión, te queda lo mismo que en efectivo.
3. ¿Hasta dónde llevás gratis con tu flete? ¿25 km de El Talar como en Meta, o también CABA?
4. Desde que alguien compra, ¿en cuántos días se lo entregás? ¿Qué días no entregás y hasta qué día
   podés entregar antes de Navidad?
5. Fuera de esa zona, ¿sólo retiro en el showroom, o envío a todo el país cobrándolo aparte?
6. ¿Cuánto pesa y cuánto mide embalado el de 80 y el de 100? ¿Cuál es el que más vendés?
7. ¿Facturás? ¿Monotributo o responsable inscripto? (Mercado Libre pide factura de cada venta)
8. ¿Te parece bien 5.000 por día de publicidad, con 8.000 del 18 al 23/12?

Y a Claudia: un mail sin cuenta de Mercado Libre para entrar como colaboradora.

**Día 1 (navegador, con Manuel al lado):**

1. Entrar a la cuenta de Santi y leer: reputación (color), antigüedad, ventas, si tiene facturas
   vencidas, si Flex aparece en *Ventas → Envíos*, si Mercado Ads está disponible. Anotar acá abajo en
   **Estado de la cuenta**.
2. Configurar Flex: zonas = los partidos dentro de 25 km de El Talar (y Zona 2 si Santi dice que sí),
   horario de corte, días sin entrega (domingos y feriados), peso y medidas máximas que acepta.
3. Configurar retiro en persona en el showroom con el horario real.
4. Publicar los 13 combos de la tanda 1 con todo lo de **Cómo se arma cada publicación**. Revisar
   cada una publicada en el celular: primera foto, precio, que diga envío gratis en zona norte.
5. Invitar a Claudia como colaboradora.
6. Si Mercado Ads está disponible: crear las dos campañas con presupuesto, objetivo y publicaciones
   de la tabla.
7. Crear la app de developers y hacer el OAuth (para el bot y para que Claude siga por API).

**Después (sesión de código, en un worktree):** el bot de preguntas, con su evaluación, y el
seguimiento semanal automático.

## Seguimiento

- **Cada lunes** Claude lee por API: visitas, preguntas, ventas, clics, gasto, ACOS por publicación,
  y aplica las reglas de manejo. Le manda a Manuel una línea con ventas, gasto y ACOS.
- **A los 30 días (~10/01/2027):** se decide con números si sigue, se agranda o se corta. Ventas
  totales, ganancia neta después de comisión, envío y publicidad, y cuántas vinieron de zona norte.
- Lo que se aprende se escribe en este archivo (sección de abajo), con fecha.

## Estado de la cuenta

*(Lo completa la sesión que entre a la cuenta de Santi.)*

| Dato | Valor | Fecha |
|---|---|---|
| Usuario | FOGONEROSMW (Santi ya vendía por acá) | 12/12 |
| Reputación | **Verde** por cuenta propia, 0 reclamos, 0 canceladas; Programa de despegue activo (109 días, 45.000 en garantía) | 12/12 |
| Ventas históricas | 15 en 365 días, 0 con Mercado Envíos | 12/12 |
| Flex habilitado | no se pudo ver (la página no cargó) | 12/12 |
| Mercado Ads habilitado | **Sí**: 0 campañas, presupuesto cargado 3.000/día sin usar | 12/12 |
| Comisión real Clásica de la categoría | **14%** (ej. 505.500 → paga 70.770) | 12/12 |
| Publicaciones existentes | 25: 7 activas, 11 inactivas "por incumplir políticas" (precio viejo, sin ventas, preguntas sin responder, 3 finalizadas por categoría incorrecta), 2 sin stock. Ninguna con video | 12/12 |
| Precios publicados hoy | Combo plancha 80: 505.500 · 100: 824.000 · 120: 930.450 · ruedas 100: 1.168.750 · ruedas 120: 1.548.250. No coinciden con la lista: el 100 está ~20% arriba del de 3 cuotas | 12/12 |
| Envío | "Envío por tu cuenta" en casi todas (sin Mercado Envíos ni Flex) | 12/12 |
| Rendimiento | Combo plancha 80 #1844734452: 584 visitas en 7 días, 1 venta (0,2%). Tráfico hay; falta convertir | 12/12 |
| Campañas creadas (IDs) | | |

## Fuentes

- Flex, medidas hasta 80 kg y 300 cm: https://vendedores.mercadolibre.com.ar/nota/como-aumentar-el-peso-y-las-medidas-de-mis-envios-flex
- Flex, cobertura y API: https://developers.mercadolibre.com.ar/envios-flex
- Límites de Mercado Envíos (noviembre 2026, no oficial): https://app.spomsolutions.com/herramientas/calculadora-envio-mercadolibre
- Comisiones 2026 Hogar, Muebles y Jardín (no oficiales, se confirman al publicar): https://melium10.com/herramientas/calculadora-comisiones-mercadolibre/argentina/hogar-muebles-y-jardin
- Product Ads, requisitos y API: https://developers.mercadolibre.com.ar/pads-read · https://developers.mercadolibre.com.ar/devsite/new-product-ads
- Colaboradores: https://www.mercadolibre.com.ar/l/viscurso-colaboradores
- Notificaciones y preguntas por API: https://developers.mercadolibre.com.ar/productos-recibe-notificaciones
- OAuth y tokens: https://developers.mercadolibre.com.ar/gestion-de-identidades-y-accesos-oauth-y-tokens
- Datos de contacto prohibidos en publicaciones y preguntas: https://www.mercadolibre.com.mx/seguro_publicacion.html
