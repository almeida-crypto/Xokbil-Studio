# App nativa

Vive en [`app/`](../app/) y está hecha con React Native y Expo. El motivo está en la [ADR 0004](decisiones/0004-app-nativa.md).

## Qué hace hoy

| Pantalla | Archivo | Contenido |
| --- | --- | --- |
| Tiendas | [`(tabs)/index.tsx`](../app/src/app/(tabs)/index.tsx) | Tiendas publicadas, búsqueda por nombre o ciudad y deslizar para actualizar. |
| Tienda | [`tienda/[slug]/index.tsx`](../app/src/app/tienda/%5Bslug%5D/index.tsx) | Datos del negocio, WhatsApp y prendas con filtro por talla disponible. |
| Prenda | [`tienda/[slug]/prenda.tsx`](../app/src/app/tienda/%5Bslug%5D/prenda.tsx) | Foto o dibujo, tallas, precio, detalles y pregunta por WhatsApp. |
| Entrar | [`entrar.tsx`](../app/src/app/entrar.tsx) | Correo y contraseña de la web. |
| Mi cuenta | [`(tabs)/cuenta.tsx`](../app/src/app/(tabs)/cuenta.tsx) | Correo de la sesión y cerrar sesión. |

## Etapas

1. **Clientes:** falta diseñar una guayabera, apartar, seguir pedidos, crear cuenta, recuperar contraseña y entrar con Google.
2. **Negocio, lo de diario:** inicio, nueva venta con escáner, pedidos, producción e inventario.
3. **Extras:** notificaciones y publicación en Google Play.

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
