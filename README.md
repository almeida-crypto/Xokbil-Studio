# Xokbil Studio

Aplicación web y app de Android para negocios de guayaberas de Yucatán y sus clientes. Los datos y los permisos viven en Supabase, y la web y la app usan la misma cuenta y la misma información.

- **Talleres que confeccionan**, como los de Tekit: Mostrador, Producción y Administración trabajan sobre el mismo folio desde que el cliente cotiza o aprueba una prenda hasta su entrega. También tienen punto de venta, inventario, compras, gastos, etiquetas y reportes.
- **Tiendas que revenden**, como las de Mérida: solo ven lo que necesitan para comprar, vender y publicar su catálogo.
- **Clientes:** consultan las tiendas publicadas, diseñan su guayabera, apartan una ya hecha o piden por mayoreo, y siguen su pedido.

- **Aplicación publicada:** https://xokbil-studio.vercel.app
- **App de Android:** versión 0.3, en pruebas. Todavía no está en Google Play ([cómo instalarla](docs/app-nativa.md#apk-para-probar-en-un-celular)).
- **Avance y pendientes:** [`docs/estado-del-proyecto.md`](docs/estado-del-proyecto.md)
- **Documentación técnica:** [`docs/`](docs/README.md)

## Estructura del repositorio

| Ruta | Contenido |
| --- | --- |
| `front/` | Interfaz React + TypeScript, reglas puras de dominio (`front/src/domain/`), estilos y pruebas unitarias (`front/tests/`). |
| `app/` | App nativa de Android con React Native y Expo. Comparte las consultas de `apis/` y las reglas puras de `front/src/`. |
| `apis/` | Capa de datos: único lugar que consulta a Supabase (`from`, `rpc`, `storage`, `auth`). |
| `back/` | Migraciones SQL (`back/supabase/migrations/`), seeds (`back/supabase/seeds/`), pruebas SQL de permisos (`back/tests/sql/`) y script de estructura (`back/scripts/check-structure.mjs`). |
| `docs/` | Requisitos (casos de uso), sistema de diseño, contrato API, diccionario de base de datos, estado del proyecto y decisiones de arquitectura (ADRs). |
| `public/` | Manifiesto PWA (`manifest.webmanifest`) e íconos estáticos. |

## Reglas de dependencia

Estas reglas se verifican automáticamente en `npm run check:estructura` y en cada compilación (`npm run build`):

1. `front/` importa `apis/`; **nunca** importa `back/`.
2. **Solo `apis/` crea consultas a Supabase.** Ningún archivo de `front/` usa `client.from`, `client.rpc`, `client.storage` ni `client.auth`.
3. `apis/` puede importar **solo tipos** (`import type`) desde `front/src/domain/`; nunca valores, componentes ni páginas.
4. `back/` no importa código de `front/` ni de `apis/`.
5. `app/` importa `apis/` y solo las reglas puras de `front/src/` (`domain/`, `lib/format.ts` y `ui/garmentShape.ts`). Nadie importa `app/`.

## Cómo arrancar

Requisitos: **Node.js 22.12 o posterior** y acceso al proyecto de Supabase del taller.

```bash
npm install
cp .env.example .env.local
# Completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY (clave sb_publishable_) en .env.local
npm run dev
```

Sin `.env.local`, la aplicación muestra la pantalla **Configuración incompleta**.

### Comandos principales

| Comando | Uso |
| --- | --- |
| `npm run dev` | Servidor local de desarrollo (Vite) |
| `npm test` | Pruebas unitarias de dominio, ilustración y validación de estructura (`front/tests/*.test.ts`) |
| `npm run check:estructura` | Verifica las reglas de dependencia entre `front/`, `apis/` y `back/` |
| `npm run build` | Corre `check:estructura`, revisión de tipos (`tsc --noEmit`) y compilación en `dist/` |
| `npm run preview` | Sirve la compilación local de `dist/` |

La app de Android tiene sus propios comandos dentro de `app/`: consulta [`docs/app-nativa.md`](docs/app-nativa.md#trabajar-en-ella).

## Roles del taller

| Rol | Valor | Alcance |
| --- | --- | --- |
| Administración | `admin` | Acceso completo: punto de venta, ventas, pedidos, cotizaciones, producción, catálogo editable, compras, proveedores, gastos, reportes y preferencias. |
| Mostrador | `counter` | Inicio, punto de venta, ventas de mostrador, pedidos, cotizaciones, clientes, cuentas por cobrar y consulta/movimientos de prendas terminadas. |
| Producción | `production` | Inicio, tablero de producción, fichas técnicas y consulta de productos/materiales (sin importes ni clientes). |

Una tienda que revende no ve pedidos a medida, producción ni materiales. Los clientes no tienen rol: solo ven las tiendas publicadas y sus propias solicitudes.

## Publicación y revisión automática

- **Vercel (`vercel.json`):** publica `dist/` desde `main` en https://xokbil-studio.vercel.app con encabezados de seguridad (`Permissions-Policy` habilita `camera=(self)` para el escáner de códigos en Nueva venta) y rutas `HashRouter`. Cada pull request genera una vista previa.
- **Netlify (`netlify.toml`):** publicación anterior en https://xokbil-studio.netlify.app; se conserva con la misma configuración, pero su plan gratuito pausa los despliegues al agotar los créditos del mes.
- **GitHub Actions (`.github/workflows/revision.yml`):** ejecuta `npm test` y `npm run build` (incluyendo `npm run check:estructura`) en cada pull request y cada cambio en `main`. Un segundo trabajo empaqueta la app nativa y revisa sus tipos.

Para el detalle completo de casos de uso, diseño, contrato de funciones SQL, base de datos y decisiones de arquitectura, consulta [`docs/README.md`](docs/README.md).
