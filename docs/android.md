# App de Android

La app de Android abre la web publicada a pantalla completa con el motor de Chrome (*Trusted Web Activity*). El proyecto está en [`front/android/`](../front/android/).

**Por qué así:**
- Cada publicación en Vercel llega también a la app. Solo se sube una versión nueva a Google Play si cambia el ícono, el nombre o la dirección.
- Google bloquea su inicio de sesión dentro de apps con WebView, como las de Capacitor. Aquí funciona porque es Chrome.
- No hay código duplicado: la app no guarda claves ni datos.

## Probarla en un celular o emulador

1. Abre la carpeta `front/android` en Android Studio.
2. Elige un dispositivo y presiona **Run**.

**Ábrela siempre después de cambiar algo:** compilar no basta. La primera versión compilaba, pero se cerraba al abrir porque faltaba declarar una pantalla que la librería exige.

Mientras no exista el archivo `assetlinks.json` (paso 3 de abajo), la app muestra arriba la barra con la dirección. Es normal.

## Publicarla en Google Play

1. **Crear la firma.** En Android Studio: **Build → Generate Signed App Bundle → Create new**. Guarda el archivo `.jks` y sus contraseñas en un lugar seguro fuera del repositorio. Si se pierden, hay que pedir a Google que restablezca la clave.
2. **Subir el `.aab`** a Play Console en una app nueva llamada **Xokbil Studio**, en **Prueba interna**. El identificador `com.xokbilstudio.app` ya no se puede cambiar después de subirla.
3. **Ligar la web con la app.** En Play Console abre **Integridad de la app → Firma de apps** y copia la huella SHA-256 del **certificado de firma de la app** (no la de carga). Crea en el repositorio `public/.well-known/assetlinks.json` con esa huella y publícalo:

   ```json
   [{
     "relation": ["delegate_permission/common.handle_all_urls"],
     "target": {
       "namespace": "android_app",
       "package_name": "com.xokbilstudio.app",
       "sha256_cert_fingerprints": ["PEGA_AQUÍ_LA_HUELLA"]
     }
   }]
   ```

   La huella es pública, no es un secreto. Al reinstalar la app desaparece la barra de dirección.
4. **Completar la ficha:**
   - Política de privacidad: `https://xokbil-studio.vercel.app/privacidad/`
   - Eliminación de cuentas: `https://xokbil-studio.vercel.app/privacidad/#eliminar-cuenta`
   - Seguridad de los datos: nombre, correo, teléfono, fotos o archivos (comprobantes) e información de compra. Se cifran en tránsito y no se venden.
   - Una cuenta de prueba para que Google revise las secciones con acceso.
5. El correo de contacto ya está en el aviso de privacidad y en los términos. Si cambia, edita la línea `CONTACT_EMAIL` en las dos páginas.

Para firmar desde la terminal, crea `front/android/keystore.properties` (Git lo ignora) con `storeFile`, `storePassword`, `keyAlias` y `keyPassword`, y ejecuta `./gradlew bundleRelease`.

Para cada versión nueva, sube `versionCode` y `versionName` en `front/android/app/build.gradle`.

## iPhone

No hay versión para App Store: requiere una cuenta anual de Apple y una Mac. En iPhone se instala desde Safari con **Compartir → Agregar a inicio**.
