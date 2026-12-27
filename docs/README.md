# Documentación de Xokbil Studio

Índice de documentos técnicos, funcionales y de arquitectura del proyecto.

| Documento | Contenido |
| --- | --- |
| [requisitos.md](requisitos.md) | Casos de uso (`CU-01` a `CU-27`) con actor, rol, flujo principal y reglas de negocio. |
| [diseno.md](diseno.md) | Sistema visual: paleta clara y oscura (grafito y jade), tipografía, componentes `front/src/ui/`, navegación por dispositivo e impresión. |
| [contrato-api.md](contrato-api.md) | Referencia de todas las funciones públicas RPC de Supabase, parámetros, roles permitidos, retorno y errores. |
| [base-de-datos.md](base-de-datos.md) | Diagrama entidad-relación, diccionario de datos y políticas de acceso por rol. |
| [estado-del-proyecto.md](estado-del-proyecto.md) | Avance por actividad, ampliación de diciembre, pruebas ejecutadas, historial y **lo que falta**. |
| [decisiones/0001-arquitectura.md](decisiones/0001-arquitectura.md) | ADR 0001: arquitectura `front → apis → Supabase`, sin servidor propio, RLS, `security definer`, folios e idempotencia. |
| [decisiones/0002-estructura.md](decisiones/0002-estructura.md) | ADR 0002: reorganización del repositorio en `front/`, `apis/`, `back/` y `docs/`, y reglas de dependencia. |
| [android.md](android.md) | App de Android: cómo probarla, firmarla y publicarla en Google Play. |
| [decisiones/0003-app-android.md](decisiones/0003-app-android.md) | ADR 0003: app de Android como Trusted Web Activity sobre la web publicada. |
| [app-nativa.md](app-nativa.md) | App nativa: pantallas, etapas y cómo trabajar en ella. |
| [decisiones/0004-app-nativa.md](decisiones/0004-app-nativa.md) | ADR 0004: app nativa con React Native y Expo en `app/`, y qué comparte con la web. |
