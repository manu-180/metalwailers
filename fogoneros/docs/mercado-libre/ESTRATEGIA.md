# Mercado Libre de Fogoneros MW: plan de campaña

Versión del 12/12/2026. Reemplaza a las anteriores. **Las decisiones ya están tomadas** (Manuel delegó
todo el criterio en Claude el 12/12; ni él ni Santi saben de Mercado Libre): quien ejecute no vuelve a
preguntar lo que acá figura como decidido. Sólo se le piden a Santi los tres datos de **Lo único que
falta de Santi**. Si sos la sesión que ejecuta: leé esto entero, después `fogoneros/CLAUDE.md`, y
arrancá por **Ejecución**.

"Verificar en pantalla" = no se pudo confirmar todavía; se mira en el panel al hacerlo y se corrige acá.

## Objetivo

Que Mercado Libre sea el segundo canal de ventas para Navidad, fin de año y verano, vendiendo sobre
todo **cerca de El Talar** (flete propio gratis, entrega rápida), sin perder plata en comisiones ni
en fletes largos, y sin tocar lo que ya funciona por WhatsApp.

- **Meta a 30 días (hasta ~12/01/2027):** 10 a 15 ventas, más de la mitad en zona norte, ninguna con
  un envío que le cueste a Santi más de lo que cobra, reputación verde intacta.
- **Regla de oro:** en cada venta Santi cobra neto lo mismo o más que en efectivo.

## Cómo está la cuenta (visto el 12/12 en el Edge de la notebook de Manuel)

| Dato | Valor |
|---|---|
| Usuario | FOGONEROSMW |
| Reputación | **Verde** propia: 15 ventas en 365 días, 0 reclamos, 0 canceladas. Programa de despegue activo (109 días, 45.000 en garantía; se pierde con 5 ventas afectadas) |
| Publicidad | **Habilitada**, 0 campañas, 3.000/día cargado sin usar |
| Comisión | **14%** Clásica + ~1,5% de retenciones: a Santi le queda **~84,5%** del precio (505.500 → recibe 427.147) |
| Categoría | Jardín y Aire Libre → Hornos, Parrillas y Accesorios → Parrillas → A Carbón → Fogonero |
| Publicaciones | 25: 7 activas, 11 inactivas "por incumplir políticas" (precio viejo, sin ventas, preguntas sin responder), 3 finalizadas por categoría incorrecta, 2 sin stock. **Ninguna con video.** Calidad 42-47 sobre 100 |
| Envío | "Envío por tu cuenta" o "Acordás la entrega" en casi todas: sin Flex, sin etiqueta de envío gratis |
| Rendimiento | Combo plancha 80 (#1844734452): 584 visitas en 7 días, 1 venta (0,2%). **Hay tráfico; falla la conversión** |
| Competencia | En la misma búsqueda, casi todos muestran "Envío gratis" y "+100 vendidos"; precios de 300.000 a 1.500.000 |
| Ventas sin cerrar | 2 ventas del combo 80 (14/11 y 08/12) esperan "Avisar entrega": Santi o Claudia tienen que marcarlas |
| Flex | No se pudo ver (la página dio error). Verificar en pantalla |

Conclusión: no hay que crear nada de cero ni esperar permisos. El problema no es que no lo vean:
lo ven y no compran. Por eso el orden es **primero arreglar las publicaciones y el envío, después
la publicidad**. Poner plata en clics hacia una publicación que convierte 0,2% es tirarla.

## Lo que sabemos del negocio

| Dato | Valor |
|---|---|
| Fábrica y showroom | Benavídez: Altos Mall, Av. Juan D. Perón 4175, local 17 |
| Horario showroom | mar a vie 16-19, sáb 11-16; dom y feriados con cita |
| Producto | chapa 3,2 mm, pintura hasta 650°, 3 años de garantía, parrilla con doble altura |
| Margen | ~20% neto |
| Zona de Meta | 25 km alrededor de El Talar (-34.4733, -58.6553), envío gratis |
| Quién atiende | Claudia (no es vendedora) |

## Decisiones

### 1. Precio: el de lista en 3 cuotas, publicación Clásica

Cada combo se publica al precio "3 cuotas" de la lista de Santi. Con el 84,5% que queda, en todos
cobra un poco más que en efectivo:

| Combo | Efectivo | **Precio en Mercado Libre** | Le queda (84,5%) |
|---|---|---|---|
| Clásico 60 | 295.000 | **355.500** | 300.400 |
| Clásico 80 | 436.000 | **525.250** | 443.800 |
| Clásico 100 | 565.000 | **680.500** | 575.000 |
| Clásico 120 | 760.000 | **915.600** | 773.700 |
| Full 60 | 397.000 | **480.000** | 405.600 |
| Full 80 | 517.000 | **622.800** | 526.300 |
| Full 100 | 650.000 | **783.100** | 661.700 |
| Full 120 | 795.000 | **957.700** | 809.300 |
| Fogón y Ranchada 80 | 390.000 | **470.000** | 397.200 |
| Campero 100 | 907.000 | **1.092.500** | 923.200 |
| Carretón 100 | 960.000 | **1.160.000** | 980.200 |
| Carretón 120 | 1.138.000 | **1.370.000** | 1.157.700 |
| Parrilla móvil 1,50 m | 1.300.000 | **1.565.000** | 1.322.400 |

- Antes de cambiar un precio, releer `fg_contexto` (base `ktmbtpuhqqofdkisqseq`): manda la base.
- Hoy el combo 100 con plancha está a 824.000 (20% arriba de la lista): por eso no vende. Baja a lista.
- **Clásica, sin cuotas pagadas por Santi.** El comprador igual ve "3x con Mercado Crédito". No se
  activa la promo "más cuotas por Navidad" ni Premium: con 20% de margen no dan.
- Nunca el precio de efectivo ni "por afuera sale menos": Mercado Libre sanciona.
- Sin descuentos ni ofertas el primer mes. Si a los 15 días un combo tiene más de 300 visitas y 0
  ventas, se prueba 5% de descuento **sólo en ese** (sigue dejando más que el efectivo menos 3%).

### 2. Publicaciones: se arreglan las que ya existen, no se hacen de cero

Las publicaciones con visitas y ventas tienen historia que Mercado Libre premia en el orden de
búsqueda. Se conservan y se mejoran.

- **Se conservan y se mejoran:** las 7 activas y las inactivas que correspondan a un combo de la
  lista (una publicación por combo y medida).
- **Se eliminan:** las 5 "Combo Fogonero Brasero Parrilla..." pausadas (precios de 225.000 a
  403.000, 6 cuotas y envío gratis pagado por Santi: en esas recibía 160.000 por un fogonero), las 3
  finalizadas por categoría incorrecta (son duplicados) y cualquier duplicado del mismo combo.
- **El pincho de 2.000** queda pausado: no paga ni el envío.
- **Cruce publicación ↔ combo de la lista:** se hace al ejecutar, comparando lo que trae cada combo
  en `fg_contexto` con el título (parrilla + brasero + plancha = Clásico; con estaca = Full o
  Ranchada; con ruedas = Campero o Carretón). Si una publicación no coincide con ningún combo de la
  lista, se pausa y se anota acá; no se inventa un precio.
- **Combo sin publicación:** se crea nueva con todo lo de abajo.

Qué se le hace a cada una (esto es lo que sube la conversión):

1. **Primera foto:** el fogonero solo, entero, fondo claro, sin texto ni logo. De 6 a 10 fotos de
   1200×1200 o más: con fuego, detalle de la chapa, parrilla en sus dos alturas, brasero, con gente
   para dar escala, el showroom. Salen de `fg_producto_medios` (bucket `fogoneros`, `catalogo/`).
   Ninguna con teléfono, Instagram ni web.
2. **Video (clip):** el del producto que ya está en `fg_producto_medios`. Hoy ninguna tiene y
   Mercado Libre lo marca como motivo de ventas perdidas.
3. **Título** (60 caracteres, sin "envío gratis", "oferta" ni signos): producto + medida + lo que
   trae + material. Ej.: `Fogonero 80 Cm Con Parrilla Brasero Y Plancha Chapa 3,2mm`. En una
   publicación con ventas el título sólo se cambia si Mercado Libre lo permite sin perder historia.
4. **Ficha técnica completa** (material, espesor 3,2 mm, diámetro, alto, personas, ruedas, marca
   Fogoneros MW, modelo). Completar los "objetivos de calidad" que pide cada una hasta pasar de 80.
5. **Garantía:** de fábrica, 3 años.
6. **Stock:** el real. Si no hay armados, "disponibilidad de stock" con los días de fabricación.
7. **Descripción** (texto plano, sin links, teléfono, dirección ni Instagram):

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


### 3. Envíos: gratis y rápido cerca de El Talar, sólo retiro para el resto

Mercado Libre no deja elegir en qué zona se muestra una publicación ni un anuncio. **La zona se
controla con la forma de entrega**: el que busca desde zona norte ve "Envío gratis" y "Llega
mañana"; el de lejos ve sólo "Retiro". Esa etiqueta es la que hoy les falta frente a la competencia.

| Zona | Cómo llega | Quién paga |
|---|---|---|
| **Hasta 25 km de El Talar** (Tigre, Benavídez, Pacheco, Don Torcuato, Escobar, Garín, Pilar, San Fernando, San Isidro, Vicente López, Malvinas, José C. Paz, San Miguel) | **Mercado Envíos Flex** con el flete de Santi | **Gratis** |
| **Resto del país** | **Retiro en el showroom** | — |

- **Sin Zona 2:** CABA y el resto del AMBA quedan con retiro. Se evalúa sumarlos a los 30 días con
  números, no antes: Flex castiga cada entrega tarde y el Programa de despegue se pierde con 5
  ventas afectadas.
- **Nunca envío a todo el país en los combos** (un flete al sur salió ~200.000).
- Flex se configura por partido o código postal, hasta 80 kg y 300 cm por lado. Horario de corte
  13 h, sin domingos ni feriados (se ajusta con lo que diga Santi del plazo).
- **Peso y medidas reales** del bulto: declarar de menos se cobra y se sanciona.
- Si alguien de lejos compra con retiro y pide envío: se le cotiza Andreani por la mensajería de la
  venta y lo paga aparte. Si no quiere, que cancele **él** (cancelar nosotros baja la reputación).
- **Plan B si Flex no está o no acepta el peso:** "Envío por tu cuenta" con costo 0 para los
  partidos de la zona (verificar en pantalla si deja cargar zonas) o, si no deja, retiro + la línea
  "Envío sin cargo en zona norte, lo coordinamos por la mensajería de la compra" arriba de todo en
  la descripción. Se pierde la etiqueta, no la promesa.
- **Navidad:** la fecha tope de compra con entrega antes del 24/12 sale del plazo que diga Santi.
  Pasada esa fecha, las publicaciones pasan a disponibilidad con los días reales.

### 4. Publicidad: 5.000 por día, recién con las publicaciones arregladas

- **No se prende hasta que** las 4 publicaciones principales tengan fotos nuevas, video, precio de
  lista y la entrega de zona norte configurada. **No espera a que Mercado Libre apruebe los videos**
  (Manuel, 12/12: quieren lanzar): la publicación sin video aprobado sale igual y lo suma cuando se aprueba.
- Product Ads, modo personalizado. Se paga por clic y **se cobra en la cuenta de Mercado Libre de
  Santi** (se descuenta de sus ventas o de su Mercado Pago), no en la tarjeta de Manuel.

| Campaña | Publicaciones | Por día | ACOS objetivo |
|---|---|---|---|
| **Fogoneros · principales** | Clásico 80, Clásico 100, Full 80, Full 100 | 3.500 | 10% (ROAS 10) |
| **Fogoneros · resto** | las demás medidas, Ranchada, Campero, Carretones, Parrilla móvil | 1.500 | 15% (ROAS 7) |

- **Total 5.000 por día (~150.000 al mes).** Del 18 al 23/12 sube a 8.000 sólo si la primera semana
  hubo ventas con ACOS menor al 15%. Tope del mes: 170.000; pasarlo requiere avisarle a Santi.
- Por qué no más: los clics llegan de todo el país y sólo la zona norte tiene envío. Meta ya pone
  50.000 por día en esa zona.
- Empate: a Santi le queda ~18% del precio publicado antes de publicidad. Con ACOS 10% gana; arriba
  de 18% pierde.

Reglas (las aplica Claude cada lunes):

1. 7 días sin tocar nada.
2. Publicación con más de 60 clics y 0 ventas: sale de la campaña y se revisa foto, precio y título.
3. ACOS menor al 8% y presupuesto agotado todos los días: +30% a esa campaña, dentro del tope.
4. ACOS mayor al 18% dos semanas seguidas: sale de la publicidad (sigue publicada).
5. Se mira de dónde son los compradores. Si la mayoría de los clics no compra y las ventas son
   todas de zona norte, se baja la campaña "resto" antes que la principal.

### 5. Preguntas y atención: Claudia, con respuestas armadas

Una pregunta sin responder pierde la venta y además inactiva la publicación (ya pasó en dos).

- **Claudia entra como Colaboradora** (*Configuración → Colaboradores*, verificar en pantalla), con
  un mail sin cuenta de Mercado Libre, y permisos de preguntas, ventas, mensajes y envíos. Sin
  publicaciones, facturación ni publicidad. Atiende desde la app en su celular.
- Meta: responder en menos de 1 hora de 9 a 21.
- **Prohibido en respuestas y mensajes:** teléfono, WhatsApp, mail, Instagram, links, dirección,
  "escribinos por afuera", precio de efectivo. Mercado Libre suspende por eso.
- Respuestas armadas para Claudia (copiar y adaptar):
  - Envío en la zona: "¡Hola! Sí, a {partido} llega sin cargo con nuestro flete. ¡Saludos!"
  - Envío lejos: "¡Hola! Por Mercado Libre lo entregamos en zona norte del GBA o se retira en
    nuestro showroom de Benavídez. Si comprás con retiro, por los mensajes de la compra te cotizamos
    el envío. ¡Saludos!"
  - Medida: 60 cm hasta 6 personas, 80 hasta 10, 100 hasta 15, 120 hasta 25.
  - Otro precio: "El precio es el publicado y podés pagarlo en cuotas con Mercado Pago."
  - Material: "Chapa de 3,2 mm, pintura para alta temperatura y 3 años de garantía de fábrica."
- Cada venta: Claudia coordina la entrega por los mensajes de la venta y toca "Avisar entrega"
  cuando se entregó.

### 6. Lo que no se hace ahora

- Accesorios sueltos (tanda 2, cuando haya precios y peso; son ideales para envío a todo el país).
- Premium, cuotas sin interés, promociones, Mercado Shops, Full.
- El bot que responde solo (ver **Upsell**).

## Publicación ↔ combo (cruzado el 12/12)

| Publicación | Combo de la lista | Estado | Precio antes | Precio ahora | Visitas / ventas totales |
|---|---|---|---|---|---|
| #1844734452 Parrilla + Plancha + Brasero 80 | Clásico 80 | Activa | 505.500 | **525.250** | 10.871 / 9 |
| #1844824918 Parrilla + Plancha + Brasero 100 | Clásico 100 | Activa | 824.000 | **680.500** | 8.441 / 7 |
| #1859727432 + Plancha + Brasero + Estaca 80 | Full 80 | Activa | 586.500 | **622.800** | 901 / 4 |
| #1437578311 Ruedas 100 (ficha: "Carretón 100cm") | Carretón 100 | Activa | 1.168.750 | **1.160.000** | — / 2 |
| #1437565429 Ruedas 120 + sartén | Carretón 120 | Activa | 1.548.250 | **1.370.000** | 5.996 / 0 |
| #1844812046 Parrilla + Plancha + Brasero 120 | Clásico 120 | Inactiva | 930.450 | **915.600** | 1.415 / 1 |
| #1859521736 + Plancha + Brasero + Estaca 120 | Full 120 | Inactiva (pregunta sin responder) | 1.015.000 | **957.700** | 966 / 0 |
| #1859484478 Estaca Cruz + brasero + plancha 60 | Full 60 | Inactiva | 404.250 | **480.000** | 140 / 0 |
| #1844760240 Parrilla + Plancha + Brasero 60 | Clásico 60 | Inactiva | 331.215 | **355.500** | 494 / 0 |
| #1859612762 Estaca Cruz + brasero + plancha 100 | Full 100 | Inactiva, sin stock | 851.000 | pendiente (783.100) | |
| #1437655369 Con Ruedas (sin medida en el título) | ¿Campero 100? mirar la ficha | Inactiva (pregunta sin responder) | 1.114.000 | pendiente (1.092.500 si es Campero) | |
| #1844735026 / #1844683460 / #1844430410 / #1844773996 Parrilla + Estaca Cruz + Brasero 80/60/100/120 (sin plancha) | **No está en la lista** | 2 activas, 2 inactivas | 600.000 / 465.000 / 666.150 / 829.250 | sin tocar | preguntarle a Santi si lo sigue vendiendo y a cuánto |
| Sin publicación | Fogón y Ranchada 80, Campero 100 (si la de arriba no lo es), Parrilla móvil | — | — | crear | |

Las 5 "Combo Fogonero Brasero Parrilla..." pausadas, las 3 finalizadas por categoría y el pincho
**no se eliminaron**: quedan pausadas o finalizadas, que es lo mismo para el comprador y se puede
deshacer. Borrar es irreversible y no suma nada.

Otros hallazgos al entrar a cada una: **garantía cargada "1 mes"** (hay que pasarla a 3 años), sólo
3 o 4 fotos por publicación, disponibilidad "1 día", y Mercado Libre pide en todas: video, quitar
el tiempo de disponibilidad, una promoción y cuotas (estas dos últimas no se hacen, decisión 1).

## Estado de la ejecución (dónde retomar)

Última actualización: 12/12/2026 ~03:15. Si sos otra sesión: arrancá acá.

### Hecho en la cuenta

| Publicación | Precio de lista | Envío sin "gratis a todo el país" | Descripción nueva | Garantía 3 años | Fotos/video |
|---|---|---|---|---|---|
| #1844734452 Clásico 80 | ✅ | ✅ | ✅ | ✅ | 5 fotos · video en revisión |
| #1844824918 Clásico 100 | ✅ | ✅ | ✅ | ✅ | 4 fotos · video en revisión |
| #1859727432 Full 80 | ✅ | ✅ | ✅ | ✅ | 7 fotos · video en revisión |
| #1437578311 Carretón 100 | ✅ | ✅ | ✅ | ✅ | 6 fotos · video en revisión |
| #1437565429 Carretón 120 | ✅ | ✅ | ✅ | ✅ | 9 fotos · video **publicado** (12/12 13:30) |
| #1844812046 Clásico 120 (inactiva) | ✅ | ✅ | ✅ | ✅ | sin fotos nuevas (el catálogo sólo tiene el flyer) · video en espera |
| #1859521736 Full 120 (inactiva) | ✅ | ✅ | ✅ | ✅ | 3 fotos · video en espera |
| #1859484478 Full 60 (inactiva) | ✅ | ✅ | ✅ | ✅ | 2 fotos · video en espera |
| #1844760240 Clásico 60 (inactiva) | ✅ | ✅ | ✅ | ✅ | 2 fotos · video en espera |

### Decisión nueva del 12/12: sacar el "envío gratis" a todo el país

Todas las publicaciones tenían *Acordar con el comprador → Ofrecer envío gratis*, sin límite de zona:
quien compra desde Ramallo o La Plata (ya preguntaron) tiene derecho a envío gratis. Se pasa a
**Acordar con el comprador → Ofrecer envío a cargo del comprador** (el retiro en persona sigue), y la
descripción dice que en zona norte es sin cargo. Se pierde la etiqueta "Envío gratis" en la búsqueda
hasta que se configure Flex con la zona de 25 km (necesita peso y medidas de Santi). Es mejor que un
flete de 200.000 a pérdida o cancelar una venta (baja la reputación y el Programa de despegue).

### Cómo se hace cada cambio (probado en el Clásico 80)

En `vendedores.mercadolibre.com.ar/publicaciones/MLA<id>/modificar` (redirige solo):

- **Precio y envío:** abrir *Condiciones de venta* → campo precio → bajar hasta *Forma de entrega*,
  abrir el desplegable de *Acordar con el comprador* → *Ofrecer envío a cargo del comprador* →
  *Confirmar*. Aparece "¡Listo! Guardamos los cambios".
- **Descripción:** abrir *Descripción*; el textarea es React: setear el valor con el setter nativo
  (`Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set`) y disparar `input`,
  después *Confirmar* de esa sección. Los textos salen de `descripciones.mjs` (esta carpeta):
  `node descripciones.mjs <id>`.
- **Garantía:** abrir *Garantía* → Garantía de fábrica → 3 → unidad *Años* → *Confirmar*.
- Verificar leyendo el resumen de cada sección ("Ofrecés garantía de fábrica por 3 años").
- **Garantía por JS:** el input es `input[aria-label="fábrica-warranty-input"]`; la unidad es el botón al lado (opción "Años"). *Confirmar* se habilita recién un rato después: si el primer clic no lo encuentra, un segundo clic suelto sí.
- **Varias a la vez:** guardar el script en `localStorage` del dominio `vendedores.mercadolibre.com.ar` y correrlo con `new AsyncFunction(localStorage.getItem(...))()` en cada página: no hay que volver a pegarlo. Las secciones son acordeón: abrir una cierra la otra.
- **Fotos:** sección *Fotos* → el `input[type=file][accept*=image]` (con la herramienta de subir archivo) → *Confirmar*.
- **Video:** `vendedores.mercadolibre.com.ar/video/creator/upload?item_syi=MLA<id>&item_id=MLA<id>&origin=syi` → subir al `input[type=file]` de la página. 10 a 60 s, vertical, **mínimo 480×854** (si no, "2 archivos no se subieron" y no avisa nada más). Las activas quedan "En revisión"; las pausadas "En espera" hasta reactivarlas.
- **Los videos del catálogo terminan con la vidriera del showroom, que tiene el Instagram @FOGONEROSMW:** Mercado Libre lo toma como dato de contacto. Se suben recortados antes de esa toma (`ffmpeg -t <segundos>`); las fotos con la vidriera se recortan arriba. Los flyers tienen precios y texto: no van.
- La extensión de Edge se cae a veces: si `list_connected_browsers` da vacío, Manuel tiene que
  abrir la extensión y reconectar.

### Preguntas (9 al 12/12; tiempo de respuesta: 4 días)

**El 12/12 ~03:00 se mandaron las 5 ✅** (Ayelén había preguntado en 3 publicaciones: las 3 respondidas).
Quedan 4 que esperan datos de Santi (⏳):

| Publicación | Quién | Pregunta | Respuesta |
|---|---|---|---|
| Clásico 80 | Miguel | ¿Cómo viene embalado? ¿Peso total? | ⏳ necesita el peso de Santi |
| Clásico 80 | Roxana | Valor con funda impermeable; ¿envían el sábado a Villa Santa Rita (CABA)? | ⏳ precio de la funda y si entrega en CABA |
| Parrilla + estaca 80 | Cecilia | Si ya tengo cruz, ¿lo puedo comprar sin la cruz? | ✅ enviada: "¡Hola Cecilia! Sí, tenemos el mismo fogonero de 80 con parrilla, brasero y plancha, sin la cruz, en otra publicación nuestra: buscá 'Fogonero Asador + Parrilla + Plancha + Brasero 80cm'. ¡Saludos!" |
| Parrilla + estaca 80 | Ayelén | ¿Cuándo llegaría a Villa Ramallo? / ¿Es envío gratis? | ✅ enviada: "¡Hola Ayelén! El envío sin cargo es en zona norte del GBA. A Villa Ramallo lo podés retirar por nuestro showroom en Benavídez o, si comprás, te cotizamos el envío por la mensajería de la compra. ¡Saludos!" |
| Full 80 | Ayelén | ¿Envían a Villa Ramallo? ¿Precio? | ✅ enviada, la misma de arriba |
| Carretón 120 | Martín | Necesito saber cuándo llega antes de comprar | ⏳ plazo de entrega de Santi |
| Carretón 100 | Leonel | Soy de Talar, ¿se puede ver el producto? | ✅ enviada: "¡Hola Leonel! Sí, tenemos showroom en Benavídez, muy cerca de El Talar: martes a viernes de 16 a 19 y sábados de 11 a 16. Y a El Talar el envío es sin cargo con nuestro flete. ¡Saludos!" |
| Carretón 100 | Leonardo | ¿Envío a La Plata gratis? ¿Cuándo despachan? | ⏳ plazo de Santi; envío: "lo cotizamos por la mensajería de la compra" |

### Lo que sigue, en orden

1. ~~Envío + descripción + garantía en las 9~~ (hecho 12/12).
2. ~~Respuestas ✅~~ (hecho 12/12). Con los datos de Santi, las 4 ⏳.
3. ~~Fotos y video~~ (hecho 12/12 con lo que hay en el catálogo). **Faltan fotos**: el catálogo tiene 1 a 3
   fotos limpias por combo y el plan pide 6 a 10 de 1200 px, con la primera sola y fondo claro. El
   Clásico 120 no tiene ninguna. Pedirle a Santi una tanda en el showroom (cada medida entera de frente,
   de costado, la parrilla en sus dos alturas, el brasero, con fuego), sin la vidriera de fondo.
4. Mirar el lunes si los 9 videos pasaron la revisión; si alguno fue rechazado, ver el motivo.
5. Con datos de Santi: Flex 25 km de El Talar, disponibilidad real, reactivar inactivas.
6. Publicidad (decisión 4): no espera la aprobación de los videos. Por qué 5.000 y no 10.000 por día, comparado con Meta: está explicado en el resumen para Santi (https://claude.ai/artifact/9H2s1MrGWw2s9LoCcqqYYU, pestaña Lo que sigue).

## Lo único que falta de Santi (tres datos, no decisiones)

1. **Peso y medidas del bulto** listo para entregar, de cada medida (60, 80, 100, 120) y de los de ruedas.
2. **En cuántos días entrega** desde la compra, cuántos tiene armados hoy y hasta qué día llega antes de Navidad.
3. ~~Cómo factura~~: es **Responsable Inscripto** (visto en la cuenta el 12/12). Falta que su contador
   configure el Facturador de Mercado Libre: guía en `FACTURACION.md`.

Y de Claudia: un mail sin cuenta de Mercado Libre. Mientras no llegan, se avanza con todo lo que no
depende de eso (limpieza, precios, fotos, video, ficha, descripción).

## Ejecución

Se hace desde la notebook de Manuel, en Edge, donde está la sesión de FOGONEROSMW con Claude in
Chrome. Claude nunca escribe contraseñas ni códigos. Cada cambio se anota en **Bitácora**.

1. **Limpieza** (no depende de Santi): eliminar las publicaciones de la decisión 2, cruzar cada una
   con su combo, anotar la tabla publicación ↔ combo acá.
2. **Precios** de lista en todas las que quedan.
3. **Calidad:** fotos, video, ficha, descripción y garantía, empezando por Clásico 80, Clásico 100,
   Full 80 y Full 100. Reactivar las inactivas ya corregidas. Responder las preguntas pendientes.
4. **Envíos** (con los datos de Santi): Flex en la zona o Plan B, retiro en showroom, peso y medidas.
   Mirar cada publicación desde el celular: tiene que decir envío gratis en zona norte.
5. **Claudia** como colaboradora, con las respuestas armadas. Marcar "Avisar entrega" en las 2
   ventas pendientes si ya se entregaron.
6. **Publicidad:** crear las dos campañas. Anotar los IDs.
7. **Lunes:** seguimiento.

## Seguimiento

- **Cada lunes:** visitas, preguntas, ventas, clics, gasto, ACOS y conversión por publicación; de
  qué partido es cada venta; se aplican las reglas. A Manuel le llega una línea: ventas, gasto, ACOS.
- **Señal de que va bien:** la conversión del combo 80 pasa de 0,2% a más de 0,5% en dos semanas.
- **A los 30 días (~12/01/2027):** ventas, ganancia neta después de comisión, flete y publicidad, y
  cuántas fueron de zona norte. Se decide seguir, agrandar (CABA, accesorios) o cortar.

## Upsell: el bot que responde solo las preguntas (no construir todavía)

Manuel se lo va a ofrecer a Santi como un adicional. **No se construye ni se menciona hasta que
Manuel avise que lo vendió.** El argumento sale del seguimiento: cuántas preguntas llegaron, cuánto
tardó la respuesta y cuántas quedaron sin contestar fuera de horario. Anotar esos tres números cada
lunes para tenerlos cuando lo ofrezca.

Diseño ya pensado, para cuando se haga:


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


## Bitácora

| Fecha | Qué se hizo |
|---|---|
| 10/12 | Primera estrategia (PR 58) |
| 11/12 | Preguntas para Santi y presupuesto de 5.000 (PR 59) |
| 12/12 | Se leyó la cuenta real. Manuel delegó las decisiones. Plan consolidado |
| 12/12 | **Precios de lista en 9 publicaciones** (5 activas y 4 inactivas, tabla Publicación ↔ combo). Las inactivas no se reactivaron: esperan el plazo de entrega de Santi. Falta: garantía 3 años, fotos, video, descripción, ficha, envíos y publicidad |
| 12/12 | Clásico 80 completo (envío a cargo del comprador, descripción nueva, garantía 3 años). Encontradas 9 preguntas sin responder. La extensión se desconectó; ver **Estado de la ejecución** |
| 12/12 | Las otras 8 con envío a cargo del comprador, descripción nueva y garantía 3 años (verificado releyendo cada una). Además se sacó el envío gratis a todo el país de las 4 "Parrilla + Estaca Cruz" fuera de lista, el Full 100 y la "Con Ruedas" (seguían con envío gratis sin límite). 5 preguntas respondidas. Fotos del catálogo en 8 y video en las 9 (recortados sin la vidriera con el Instagram). La calidad del Clásico 100 pasó de 47 a 58 con el video |
| 12/12 | Resumen para Santi publicado (artefacto de arriba) con dos imágenes de lo que falta. Video del Carretón 120 ya publicado; 4 en revisión y 4 en espera. Manuel: la publicidad no espera los videos. En la web, el precio de 3 cuotas de cada combo es igual al de Mercado Libre |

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
