# ADR 0003 · App de Android como Trusted Web Activity

- **Estado:** Aceptada, en reemplazo gradual por la [ADR 0004](0004-app-nativa.md)
- **Fecha:** 2026-12-23

## Contexto

El proyecto necesita web y app. La interfaz ya funciona en celular y todo el acceso a datos vive en `apis/`.

## Decisión

Hacer la web instalable (manifiesto y trabajador de servicio) y publicar en Google Play un proyecto mínimo que la abre con Chrome (`front/android/`).

## Alternativas descartadas

- **Capacitor:** Google bloquea su inicio de sesión dentro de WebView. Habría que integrar el acceso nativo y publicar una versión por cada cambio.
- **React Native o Kotlin:** duplican todas las pantallas para un equipo pequeño.

## Consecuencias

- La app necesita Chrome u otro navegador compatible, e internet para consultar y guardar.
- `front/android/` no contiene lógica: solo ícono, nombre y dirección.
- La firma y sus contraseñas nunca entran al repositorio.
- El trabajador de servicio (`public/sw.js`) solo guarda archivos de la interfaz, nunca respuestas de Supabase.
