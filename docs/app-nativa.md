# App nativa

Vive en [`app/`](../app/) y está hecha con React Native y Expo. El motivo está en la [ADR 0004](decisiones/0004-app-nativa.md).

## Qué hace hoy

Las rutas son archivos de [`app/src/app/`](../app/src/app/).

**Para clientes**

| Pantalla | Archivo | Contenido |
| --- | --- | --- |
| Tiendas | `(tabs)/index.tsx` | Tiendas publicadas, búsqueda y favoritas primero. |
| Tienda | `tienda/[slug]/index.tsx` | Datos, WhatsApp, favorita y prendas por talla. |
| Prenda | `tienda/[slug]/prenda.tsx` | Foto o dibujo, tallas, precio y apartar. |
| Diseñar | `tienda/[slug]/disenar.tsx` | Prenda, tela, corte y bordado con vista de frente y espalda. |
| Mayoreo | `tienda/[slug]/mayoreo.tsx` | Piezas por modelo y talla. |
| Enviar | `enviar.tsx` | Pide cuenta y datos solo al final; conserva lo elegido. |
| Compras | `(tabs)/compras.tsx`, `compra/[id].tsx` | Solicitudes y diseños guardados: aceptar precio, subir comprobante, etapa y opinión. |
| Cuenta | `entrar`, `crear-cuenta`, `verificar`, `recuperar`, `perfil`, `eliminar-cuenta` | Correo o Google, código de 6 dígitos, datos y medidas. |

**Para el negocio.** Si la cuenta pertenece a un negocio, la barra de abajo cambia a **Inicio**, **Pedidos** (o **Producción** / **Inventario**, según el rol), **Vender**, **Clientes** y **Mi cuenta**. Las tiendas quedan en **Mi cuenta → Comprar como cliente**.

| Pantalla | Archivo | Quién la ve |
| --- | --- | --- |
| Inicio | `(tabs)/negocio.tsx` | Todo el equipo: dos acciones principales, un dibujo por sección, etapas del taller, indicadores y pendientes, con las mismas reglas que la web. |
| Nueva venta | `negocio/venta.tsx` | Administración y mostrador: búsqueda, escáner, descuento, uno o dos pagos, cambio y envío del ticket. |
| Ventas | `negocio/ventas.tsx` | Administración y mostrador: detalle y reenvío del ticket. |
| Clientes | `negocio/clientes.tsx`, `negocio/cliente/[id].tsx` | Administración y mostrador: alta, saldo, pedidos, compras, WhatsApp y llamada. |
| Pedido a medida | `negocio/nuevo-pedido.tsx` | Administración y mostrador del taller: cliente (obligatorio), prenda, corte, bordado y cuenta. |
| Etiquetas | `negocio/etiquetas.tsx` | Todo el equipo: código de barras Code 128 en rollo de 50 × 30 mm o en hoja carta. |
| Pedidos | `negocio/pedidos.tsx`, `negocio/pedido/[folio].tsx` | Administración y mostrador: saldos, abonos y envío del ticket. Producción abre la ficha sin importes. |
| Producción | `negocio/produccion.tsx` | Administración y producción. |
| Solicitudes | `negocio/solicitudes.tsx`, `negocio/solicitud/[id].tsx` | Administración y mostrador: cotizar, confirmar anticipo, entregar o rechazar. |
| Inventario | `negocio/inventario.tsx`, `negocio/prenda.tsx` | Todo el equipo consulta; Administración corrige existencias y edita prendas con foto. |
| Mi catálogo | `negocio/catalogo.tsx` | Administración: publicar la tienda, sus prendas y qué solicitudes recibe. |

Una tienda que solo revende no ve pedidos, producción ni materiales. Ocultar una pantalla es solo comodidad: el permiso lo decide Supabase.

**Sigue en la web:** cotizaciones, compras, gastos, reportes, altas de materiales, bordados distintos en una misma prenda, equipo, preferencias, cancelar ventas y ticket impreso.

**Tema:** claro, oscuro o automático en **Mi cuenta → Apariencia**, y con el botón de sol o luna de Inicio. Se guarda en el celular.

**Falta:** notificaciones y publicación en Google Play.

## Entrar con Google

La app regresa a `xokbil://google`. Esa dirección debe estar en Supabase, en **Authentication → URL Configuration → Redirect URLs**; si falta, Google abre la web en vez de volver a la app.

## Dibujos y movimiento

- Los dibujos de referencia están en [`pictures.ts`](../app/src/ui/pictures.ts), en una cuadrícula de 48 × 48, y se usan con `Picture` o `PictureTile`. Cada sección o etapa usa siempre el mismo y va con su nombre escrito.
- [`motion.tsx`](../app/src/ui/motion.tsx) reúne las animaciones: entrada de listas, números que cuentan, avance y palomita al terminar.

## Trabajar en ella

Necesitas Node 22 o superior y Android Studio.

1. En `app/`, ejecuta `npm install`.
2. Copia `app/.env.example` a `app/.env.local` con los mismos valores públicos de la web.
3. Con un celular conectado o un emulador abierto, ejecuta `npm run android`. Después basta `npm start`.
4. Antes de subir cambios, ejecuta `npm run check` en `app/`, y `npm test` y `npm run build` en la raíz.

Los colores salen de `front/src/styles.css`; si cambian ahí, cambia también `app/src/ui/theme.ts`. Una prueba avisa si no coinciden.

En Windows hace falta CMake 3.31.6 (Android Studio → **SDK Manager** → **SDK Tools** → **CMake**, con **Show Package Details**). La versión que Android usa por defecto falla con rutas largas; lo resuelve [`rutas-largas-windows.js`](../app/plugins/rutas-largas-windows.js).

## APK para probar en un celular

1. En `app/`, ejecuta `npx expo prebuild --platform android`.
2. En `app/android/`, ejecuta `./gradlew assembleRelease`.
3. El archivo queda en `app/android/app/build/outputs/apk/release/app-release.apk`.

Ese APK va firmado con una clave de prueba: sirve para instalarlo a mano, no para Google Play. Ábrelo siempre en un emulador o celular antes de entregarlo, y borra antes cualquier versión anterior de la app, porque la firma es distinta.
