# Estado del proyecto

Corte al 27 de diciembre de 2026. Este documento resume lo que ya funciona en Xokbil Studio, cómo se verificó y lo que falta.

- [Avance por actividad](#avance-por-actividad) y [ampliación de diciembre](#ampliación-de-diciembre)
- [Verificación](#verificación)
- [Historial](#historial)
- [Lo que falta](#lo-que-falta)

## Resumen

Xokbil Studio funciona en la web y en una app de Android que todavía está en pruebas. Las dos usan la misma base de datos en Supabase y la misma cuenta. Atiende a tres públicos:

- **Talleres que confeccionan**, con el flujo completo de pedidos, producción, inventario y venta.
- **Tiendas que revenden**, con un menú reducido a comprar, vender y publicar su catálogo.
- **Clientes**, que consultan tiendas, diseñan su guayabera, apartan o piden por mayoreo y siguen su pedido.

En un taller, Administración, Mostrador y Producción entran con su propia cuenta y trabajan sobre el mismo folio:
1. Mostrador registra al cliente y configura la prenda.
2. Al confirmar el pedido con su anticipo, se generan el folio y la ficha técnica.
3. Producción avanza el pedido por cada etapa.
4. La entrega se bloquea mientras quede saldo.

Todos los permisos se aplican en la base de datos.

La aplicación está publicada en **https://xokbil-studio.vercel.app** y también se puede ejecutar en local con `npm run dev`.

## Avance por actividad

| Actividad | Estado | Qué hay hoy | Qué falta |
| --- | --- | --- | --- |
| A1 · Base web | ✅ Hecho | Navegación por rol, diseño adaptable, barra inferior en celular e instalación como app web (`manifest.webmanifest`). | — |
| A2 · Base de datos | ✅ Hecho | 32 tablas públicas en 15 migraciones, llaves por taller, restricciones y RLS en todas. Ver [base-de-datos.md](base-de-datos.md). | — |
| A3 · Autenticación y roles | ✅ Hecho | Inicio de sesión con correo y contraseña o con Google, registro con código por correo, recuperación de contraseña e invitaciones para el equipo. Roles Administración, Mostrador y Producción con permisos en la base de datos. En **Mi cuenta**, cada persona ve su correo, rol y taller, y cambia su contraseña: primero confirma la actual y al guardar se cierran sus sesiones en otros equipos. Supabase Auth exige al menos 8 caracteres con letras y números, la misma regla que la web. | La protección contra contraseñas filtradas de Supabase requiere el plan Pro; el proyecto está en el plan gratuito. |
| A4 · Clientes e historial | ✅ Hecho | Alta, búsqueda por nombre o teléfono, ficha del cliente y su historial de pedidos con saldo, en la web y en la app. | — |
| A5 · Inventario | 🟡 Parcial | Telas, hilos y bordados. Administración da de alta y corrige nombre y existencia sin sobrescribir cambios de otra cuenta. Cada alta y cada corrección de existencia quedan en un registro con motivo, detalle, autor y fecha, visible al corregir. | Capturar el conteo real (hoy las existencias están en cero). Acordar con el taller en qué etapa se descuenta el material. |
| A6 · Catálogo de bordados | ✅ Hecho | Catálogo con clave y nombre. Administración carga la imagen de referencia (PNG, JPG o WebP) y el archivo Tajima `.DST` de cada diseño en un espacio privado de Supabase Storage. La imagen se ve en el inventario, en el paso Bordado del configurador y en la ficha técnica; todos los roles descargan el `.DST`. La web decodifica el `.DST`: dibuja el diseño, cuenta puntadas y bloques de color y mide su tamaño. Al hacer el pedido se elige un hilo por bloque y la vista se pinta con esos hilos. | Cargar los archivos reales de cada diseño, como las tiras Meridana y 301 y la estrella del taller de Tekit. |
| A7 · Configurador | ✅ Hecho | Cuatro pasos, plantilla Clásica Tekit, validación por paso y vista de referencia que dibuja prenda, cuello, manga, bolsas, alforzas, tela y bordado con animaciones. Si el bordado tiene `.DST`, la guayabera muestra el diseño real a su tamaño con los hilos elegidos: las tiras largas bajan junto a la botonadura y los diseños chicos van en el pecho o la espalda. Un botón acerca la vista al bordado. | Mover el bordado arrastrándolo y guardar su posición en centímetros para la ficha. |
| A8 · Consumo y costos | ⏳ Pendiente | La tabla de telas ya tiene costo por metro. | Calcular el metraje con el patronaje validado por el taller y el costo del pedido. |
| A9 · Pedidos y cuentas por cobrar | ✅ Hecho | Folio `TK-AAAA-NNN`, anticipo, abonos parciales, liquidación, filtro de pedidos con saldo y total por cobrar. Un reintento no duplica pedidos ni abonos. El ticket de cada abono se envía por WhatsApp. | — |
| A10 · Producción | ✅ Hecho | Lista y tablero de Pendiente a Entregado. Si otra cuenta cambió la etapa, avisa en lugar de sobrescribir. Entrega bloqueada con saldo. | — |
| A11 · Ficha técnica | ✅ Hecho | Ficha de corte y bordado con la especificación aprobada, imagen de referencia del bordado, descarga del `.DST`, clave del hilo, hilos por bloque de color en el orden de la máquina, puntadas y dibujo del bordado con los hilos aprobados. Se imprime o guarda como PDF desde el navegador. | Agregar metraje (A8). Las claves de los hilos iniciales (`blue`, `ivory`, `green`) son provisionales: hay que dar de alta los hilos con su código real del proveedor. |
| A12 · Pruebas | 🟡 Parcial | Pruebas automáticas que GitHub Actions corre en cada pull request, pruebas de permisos en Supabase y recorrido con las tres cuentas del equipo. | Pruebas de usabilidad con el taller, con lector de pantalla y en un celular real. |
| Publicación | ✅ Hecho | Publicada en Vercel en https://xokbil-studio.vercel.app (antes en Netlify, https://xokbil-studio.netlify.app) desde `main` del repositorio `almeida-crypto/Xokbil-Studio`. Cada cambio en `main` se publica solo y cada pull request genera una vista previa. | Probarla en distintos dispositivos, incluido un celular real (ver A12). |

## Ampliación de diciembre

Lo que se agregó después del plan original (A1–A12):

| Módulo | Estado | Qué hay hoy | Qué falta |
| --- | --- | --- | --- |
| Punto de venta | ✅ Hecho | Venta con buscador, lector USB o cámara, descuento, hasta dos formas de pago, cambio, ticket de 80 mm y ticket por WhatsApp. Historial y cancelación que regresa las piezas. | Enviar un ticket real por WhatsApp desde un celular. |
| Prendas terminadas y etiquetas | ✅ Hecho | Existencias, movimientos y etiquetas con código de barras Code 128 en rollo de 50 × 30 mm; la app también las imprime en hoja carta. | Subir las fotos de las prendas. Probar en una impresora. |
| Cotizaciones | ✅ Hecho en la web | Lista de precios, cotización imprimible y conversión a pedido. | Opcional: llevarlas a la app. |
| Compras, gastos y reportes | ✅ Hecho en la web | Proveedores, compras, gastos, ingresos, utilidad y corte del día. | Opcional: llevarlos a la app. |
| Tiendas que revenden | ✅ Hecho | Se elige al registrar el negocio. El menú y los permisos de la base se limitan a lo que una tienda necesita. | Probarlo con una tienda real. |
| Catálogo público | ✅ Hecho | Página de cada tienda con fotos, tallas y WhatsApp, que se consulta sin cuenta. Nunca muestra costos ni existencias exactas. | Publicar más tiendas y sus fotos. |
| Clientes | ✅ Hecho | Diseñar, apartar, mayoreo, aceptar precio, subir comprobante, seguir el pedido, calificar, guardar favoritas y medidas, y eliminar la cuenta. | Avisos cuando la tienda responde. |
| Presentación y diseño | ✅ Hecho | Intro del emblema en punto de cruz, tema claro y oscuro, estadísticas animadas y movimiento optimizado para celular. | — |
| App nativa de Android | 🟡 En pruebas | Versión 0.3 para clientes y negocios. Ver [app-nativa.md](app-nativa.md). | Probarla en un celular real y publicarla en Google Play. |
| Guayabera realista en 3D | ⏳ Pendiente | La vista actual es un dibujo plano. | Todo. Se retoma al regreso a clases: ver [Lo que falta](#lo-que-falta). |

## Verificación

Última revisión completa: 25 de diciembre de 2026, antes de fusionar el PR #33. Las filas con otra fecha conservan el resultado de ese día.

| Prueba | Resultado | Qué cubre |
| --- | --- | --- |
| `npm test` | 125 de 125 | Además de lo que sigue: cotizaciones, ventas, tiendas, solicitudes, tickets, etiquetas, tema de la app y estructura del repositorio. Pedidos: validación por paso, importes en centavos, conteos del panel, datos enviados a Supabase. Inventario: altas, límites, filtro de existencias y conflictos. Ilustración: mangas, siluetas, bolsas, colores, bordado y alforzas. Archivos de bordado: formatos, tamaño, encabezado Tajima, rutas y nombre de descarga. Contraseña: largo, letras y números, confirmación y mensajes de error de Supabase. |
| `npm run build` | Correcto | Reglas de estructura, revisión de tipos de TypeScript y compilación. |
| Pruebas SQL (12 archivos) | 12 de 12 | Todas las de `back/tests/sql/`, en una base local. [base-de-datos.md](base-de-datos.md#pruebas-de-la-base-de-datos) explica qué comprueba cada una; abajo están las primeras seis. |
| App nativa 0.3 en emulador (25 dic 2026) | Correcto | Alta de cliente, pedido con bordado, abono, venta con escáner, etiquetas en rollo y en carta, tema claro y oscuro, letra grande y cuenta de tienda que revende. La versión con conexión real abre y muestra la tienda publicada. |
| Ticket por WhatsApp en la web (25 dic 2026) | Correcto | A 375, 768 y 1280 px, sin desbordes y con el enlace correcto. No se envió un mensaje real. |
| Regreso de Google a la app (26 dic 2026) | Parcial | Supabase acepta `xokbil://google` y un inicio cancelado regresa a la app. Falta entrar con una cuenta en un celular. |
| `back/tests/sql/supabase-a2.sql` | Correcto | Esquema: importes, clientes y pagos de otro taller, duplicados, negativos y RLS. |
| `back/tests/sql/supabase-a3.sql` | Correcto | Acceso por rol: anónimo, sin membresía, Mostrador limitado a su taller y Producción sin datos de ventas. |
| `back/tests/sql/supabase-a12.sql` | Correcto | Inventario: alta y corrección solo por Administración, clave y costo protegidos. |
| `back/tests/sql/supabase-a6-bloques.sql` | Correcto | Bloques de color: datos del DST solo con archivo y por Administración. Un hilo del taller por cada bloque, en orden y con el primero igual al hilo del pedido. La ficha guarda nombre y clave de cada hilo. Los diseños sin DST siguen con un solo hilo. Producción solo consulta. |
| `back/tests/sql/supabase-a6.sql` | Correcto | Archivos de bordado: solo Administración sube la imagen y el `.DST` de un bordado de su taller y con nombres permitidos; Mostrador y Producción los consultan sin modificarlos; otro taller no los ve; las rutas guardadas pertenecen al mismo bordado; la ficha guarda el bordado y el hilo aprobados. |
| `back/tests/sql/supabase-pedidos.sql` | Correcto | Flujo completo con las funciones de la web: confirmación con anticipo y reintento, folio consecutivo, rechazos (anticipo mayor al total, alforzas de más de 16 cm, cliente de otro taller), abonos sin duplicar ni exceder el saldo, avance por etapas, entrega bloqueada con saldo, liquidación, entrega y aislamiento entre talleres. |
| Versión publicada | Correcto | En https://xokbil-studio.netlify.app: acceso público sin cuenta de Netlify, encabezados de seguridad activos y solo la clave publicable de Supabase en la página. Recorrido con las tres cuentas: Administración ve todo; Mostrador ve panel, pedidos con abonos y clientes, y no entra a Producción ni a Inventario; Producción ve panel, tablero, fichas e inventario de solo consulta, y no entra a Pedidos ni a Clientes. |
| Versión en Vercel (3 dic 2026) | Correcto | En https://xokbil-studio.vercel.app: mismos encabezados de seguridad que en Netlify (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` con cámara solo para el sitio), aviso de privacidad publicado e inicio con Google que regresa a la dirección de Vercel. |
| Celular y tablet (1 dic 2026) | Correcto | Revisión de las 9 pantallas a 320 y 375 px (celular), 768 × 1024 (tablet vertical), 1024 × 768 (tablet horizontal) y escritorio: nada se sale de la pantalla, botones y enlaces de al menos 44 px, texto de 12 px o más y campos de 16 px para que el iPhone y el iPad no hagan zoom al tocarlos. En tablet vertical la prenda queda junto al formulario y en celular arriba de él. Se probaron menú inferior, filtros de producción, saldo completo, corrección de inventario, validación del configurador y Mi cuenta, sin guardar datos. |
| Diseño y animaciones (3 dic 2026) | Correcto | Recorrido automático de los 23 apartados con la cuenta de Administración a 1280, 768 y 375 px: nada se sale de la pantalla, sin errores en consola y sin fallas de contraste en tema claro y oscuro. Se midió a mitad de animación que los indicadores cuentan hasta su valor y que las barras crecen. |
| Fluidez en celular (23 dic 2026) | Correcto | Compilación de producción en un navegador de 390 px con el procesador limitado a una sexta parte. Al recorrer la presentación pasa de 2 a 128 cuadros por segundo, el intro de 35 a 100 e Inicio de 34 a 62. Son mediciones simuladas en una computadora: sirven para comparar antes y después, no equivalen a un celular concreto. Vista revisada a 375, 768 y 1280 px, en claro, oscuro y con movimiento reducido, sin desbordes ni errores. |
| Revisión en el navegador | Correcto | Panel, pedidos con filtro de saldo, detalle del pedido, ficha técnica, producción, inventario, clientes y configurador con la cuenta de Administración. Los importes coinciden entre pantallas. Por ejemplo, TK-2026-001: $1,000.00 total, $550.00 pagado, $450.00 de saldo. |

Las pruebas SQL crean cuentas y talleres ficticios dentro de una transacción y terminan con `rollback`, así que no dejan datos en Supabase.

El 28 de noviembre también se recorrió el flujo completo en la web con las tres cuentas del equipo, sobre el pedido TK-2026-002:
1. Alta del cliente y pedido con anticipo.
2. Avance hasta Listo para entrega.
3. Bloqueo de la entrega por saldo.
4. Abonos, liquidación y entrega.

## Historial

| Fecha | Cambio |
| --- | --- |
| 21 nov 2026 | Base web: navegación, configurador y tablero de producción con datos de ejemplo. |
| 25 nov 2026 | PR #1: flujo de pedidos y producción de la demo. PR #2: rediseño y experiencia móvil. |
| 28 nov 2026 | PR #3: conexión a Supabase, cuentas por rol, inventario editable y retiro del modo de demostración. El código se reorganizó por funcionalidad (`src/features/`). |
| 28 nov 2026 | PR #4: mejoras de diseño (filas de pedidos, filtro por saldo, resumen de cuenta, navegación entre pasos del configurador, vista de producción recordada) y configuración de Netlify. |
| 30 nov 2026 | PR #5: ilustración paramétrica de la prenda en el configurador, documentación de la base de datos, prueba SQL del flujo de pedidos y este documento. |
| 30 nov 2026 | El repositorio pasa a `almeida-crypto/Xokbil-Studio` y la aplicación se publica en https://xokbil-studio.netlify.app. PR #7: filtro de existencias en el inventario. |
| 30 nov 2026 | PR #8: archivos de bordado (A6), imagen de referencia y `.DST` en Supabase Storage, visibles en inventario, configurador y ficha técnica. |
| 30 nov 2026 | PR #9: revisión automática con GitHub Actions, pruebas y compilación en cada pull request. |
| 30 nov 2026 | PR #10: Mi cuenta, con consulta del acceso y cambio de contraseña desde la web. |
| 30 nov 2026 | PR #11: la ficha técnica muestra la clave del hilo junto a su nombre. |
| 30 nov 2026 | PR #12: registro de correcciones de inventario con motivo, autor y fecha (A5). PR #13: logo oficial. |
| 1 dic 2026 | PR #14: lectura de archivos `.DST`: dibujo del bordado, bloques de color, hilo por bloque en configurador y ficha, y diseño real a tamaño sobre la guayabera con acercamiento. |
| 1 dic 2026 | PR #15 a #17: ajustes para celular y tableta, logo ligero, datos de demostración, tema oscuro, animaciones e íconos nuevos. |
| 1 dic 2026 | PR #18: bordado por zonas, prenda más realista, cotizaciones y prendas terminadas. |
| 2 dic 2026 | PR #19 a #22: punto de venta, compras, gastos, reportes, preferencias, etiquetas en celular y escáner con cámara. |
| 2 dic 2026 | PR #23: el repositorio se organiza en `front/`, `apis/`, `back/` y `docs/`. |
| 3 dic 2026 | PR #24 a #26: página de inicio pública, registro con código, recuperación de contraseña, invitaciones, inicio con Google y correo de contacto en el aviso de privacidad. |
| 3 dic 2026 | PR #27: intro animado del emblema en punto de cruz, sección «Puntada por puntada» y «Hecho para Tekit». La publicación pasa a Vercel (https://xokbil-studio.vercel.app) porque el plan gratuito de Netlify pausó los despliegues al agotar sus créditos del mes. |
| 3 dic 2026 | PR #28: publicación en Vercel con `vercel.json`. PR #29: emblema nuevo en la pestaña, la barra lateral y los impresos (se retira el logo en imagen), Inicio con cabecera de saludo y «Pedidos en el taller», indicadores que cuentan, gráficas de Reportes que crecen y movimiento suave en toda la app. |
| 23 dic 2026 | Se aprueba la ampliación del proyecto: negocios que revenden, catálogo público, cuentas de cliente, app Android y anticipos. Vite pasa a 6.4.6 por una alerta de seguridad que solo afectaba al servidor de desarrollo. |
| 23 dic 2026 | PR #30: tiendas que revenden, catálogo público, cuentas de cliente, diseñador, apartados, mayoreo, anticipo con comprobante, calificaciones, app instalable y proyecto Android. |
| 23 dic 2026 | PR #31, corrección: la app de Android se cerraba al abrir, y la web quedaba en blanco si una pestaña ya abierta pedía archivos de la versión anterior. Ahora se recarga sola y, si algo falla, muestra un mensaje con botón. |
| 23 dic 2026 | PR #32, rendimiento en celular: el emblema se dibuja en un lienzo, el scroll solo mueve lo que cambia, la presentación se arma por partes y las entradas son más cortas en pantallas chicas. |
| 25 dic 2026 | PR #33 (reúne esta fila y las tres siguientes): primera versión de la app nativa en `app/` (React Native y Expo): tiendas, catálogo de cada tienda, detalle de la prenda e inicio de sesión con correo. Comparte consultas y reglas con la web. |
| 25 dic 2026 | App nativa 0.2: cuenta completa (código por correo y Google), recorrido del cliente (diseñar, apartar, mayoreo, comprobante y opinión) y lo diario del negocio (inicio, venta con escáner, pedidos, producción, solicitudes, inventario y catálogo). El cobro y los pendientes de Inicio pasaron a reglas compartidas con la web. |
| 25 dic 2026 | Corrección aplicada en la base real: quien ya recibió un diseño a medida no podía eliminar su cuenta. Migración `20261226005945_client_account_deletion_delivered.sql`. |
| 25 dic 2026 | App nativa 0.3: Inicio con dibujos por sección, tema claro y oscuro, clientes, pedido a medida con cliente obligatorio y etiquetas con código de barras. En la app **y en la web**, el ticket de una venta o de un abono se envía por WhatsApp. |

## Lo que falta

| Prioridad | Pendiente | Quién |
| --- | --- | --- |
| Ahora | Probar la app 0.3 en un celular real: entrar con Google, enviar un ticket por WhatsApp e imprimir una etiqueta. | Equipo |
| Ahora | Inventario real, fotos de las prendas, archivos de bordado y pruebas con usuarios. | Equipo y taller |
| Regreso a clases | Guayabera realista en 3D. | Todo el equipo |
| Después | Publicar la app en Google Play. Pospuesto por ahora. | Desarrollo |
| Después | Avisos al celular, metraje y costo. | Desarrollo y taller |
| Opcional | Anticipo en línea; reportes, compras, gastos y cotizaciones en la app. | Desarrollo |

El detalle está en las secciones siguientes.

## Pendiente importante: guayabera realista en 3D

**Pospuesto al regreso a clases por decisión del equipo.** Es el atractivo principal del proyecto: que el cliente vea su guayabera de forma realista antes de pedirla. Hoy la vista es un dibujo plano, con sombras fijas y sin textura de tela.

**Qué se quiere lograr:**
- Un modelo 3D que se gira y se acerca, con cuellos, mangas y bolsas intercambiables.
- Textura de lino o algodón, alforzas con relieve y colores de las telas del taller.
- El bordado generado desde el archivo `.DST`, puntada por puntada y con los hilos elegidos.
- El dibujo actual se conserva para fichas técnicas, impresión y celulares lentos.

**Qué falta para empezar:**

| Necesidad | Quién | Detalle |
| --- | --- | --- |
| Fotos de una guayabera real | Integrante del equipo que vive en Tekit | Frente, espalda, cuello, puño, alforzas, bolsa y tela de cerca, con luz pareja. |
| Modelo base de camisa | Decisión de todo el equipo | Cuesta de 12 a 19 USD aproximadamente. Antes de comprarlo, confirmar que la licencia permita mostrarlo en una web. El repositorio es público, así que el archivo original no debe subirse si la licencia lo prohíbe. |
| Blender | Desarrollo | Gratuito; para separar piezas, preparar texturas y exportar a GLB. |

**Primer paso al retomarlo:** un prototipo local con una sola guayabera, cambio de tela y un bordado real, para que el equipo decida antes de construir el resto.

## Pendientes en orden propuesto

1. **Probar la app nativa en un celular real:** entrar con Google y regresar a la app, enviar un ticket por WhatsApp e imprimir una etiqueta. La app usa la base real: una venta de prueba se cancela desde la web en **Ventas** y las piezas regresan; un pedido no se puede cancelar desde la app.
2. **Capturar el inventario real** con el motivo «Conteo físico» y acordar con el taller en qué etapa se descuenta el material.
3. **Subir las fotos de las prendas** desde Inventario; sin foto, el catálogo muestra un dibujo.
4. **Pruebas con usuarios del taller:** usabilidad (formativa y sumativa), lector de pantalla y celular real en la versión publicada, siguiendo los protocolos del reporte de la Unidad 3.
5. **Cargar los archivos reales de bordado** (imagen y `.DST`) de cada diseño desde Inventario, por ejemplo las tiras Meridana y 301 y la estrella que compartió el taller de Tekit.
6. **Metraje y costo** a partir del patronaje validado.
7. **Contraseñas filtradas:** si el proyecto pasa al plan Pro de Supabase, activar **Prevent use of leaked passwords** en **Authentication → Sign In / Providers → Email**. El plan gratuito no lo permite.
8. **Publicar en Google Play** (pospuesto por ahora): firmar la [app nativa](app-nativa.md), llenar la ficha y hacer la prueba cerrada. La cuenta de Play Console ya existe. La app que abre la web ([android.md](android.md)) queda como respaldo.
9. **Avisos al cliente y al negocio** (correo o notificación en la app nativa) cuando cambia una solicitud. Hoy se consultan dentro de la app.
10. **Pago del anticipo en línea** (por ejemplo, Mercado Pago). Requiere un plan de hospedaje que permita uso comercial.
11. **Proteger `main`:** en GitHub, exigir que la revisión automática pase antes de fusionar un pull request.
12. **Opcional, más secciones en la app:** reportes, compras, gastos y cotizaciones, que hoy solo están en la web.

## Datos de prueba que se conservan

Los pedidos TK-2026-001, TK-2026-002 y TK-2026-003 y sus clientes son datos de prueba que se conservan a propósito para mostrar el recorrido. Antes de usar la aplicación con clientes reales, hay que decidir si se eliminan.
