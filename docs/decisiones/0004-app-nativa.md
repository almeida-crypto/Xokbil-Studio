# ADR 0004 · App nativa con React Native y Expo

- **Estado:** Aceptada. Reemplaza a la [ADR 0003](0003-app-android.md) cuando la app cubra lo que hoy hace la web instalable.
- **Fecha:** 2026-12-25

## Contexto

La app de la ADR 0003 abre la web a pantalla completa. Funciona, pero al usarla se nota que es una página web. Se pidió una app con pantallas, navegación y animaciones propias de Android.

## Decisión

Construirla con React Native y Expo en `app/`, dentro de este mismo repositorio.

- **Se comparte con la web:** las consultas (`apis/`), las reglas puras (`front/src/domain/`), los formatos (`front/src/lib/format.ts`) y la geometría de la prenda (`front/src/ui/garmentShape.ts`).
- **Es propio de la app:** pantallas, navegación, animaciones y componentes.
- `app/` tiene su propio `package.json` y su `package-lock.json`. La web y Vercel no instalan nada de la app.
- `npm run check:estructura` revisa que `app/` solo importe lo compartido y nunca consulte Supabase directo.
- Las carpetas `app/android/` y `app/ios/` las genera Expo a partir de `app/app.json`; no se guardan en Git ni se editan a mano.

## Alternativas descartadas

- **Flutter:** obliga a reescribir en Dart las reglas y las consultas, y a mantenerlas dos veces.
- **Otro repositorio:** duplica el código compartido y separa cambios que deben entrar juntos.
- **Seguir solo con la web instalable:** no se siente como app.

## Consecuencias

- Cada pantalla se construye dos veces, una en la web y otra en la app. Por eso avanza por etapas: primero clientes, después lo diario del negocio. Reportes, compras y preferencias se quedan en la web.
- Los cambios en la app necesitan una versión nueva en Google Play; ya no llegan con cada publicación en Vercel.
- `front/android/` se conserva hasta que la app nativa la sustituya. Usan el mismo identificador (`com.xokbilstudio.app`), así que en un celular solo cabe una.
