# Stay Fit — GitHub Pages

Dashboard web responsive en español. No contiene datos personales, identificadores de hojas ni credenciales. Sin servidor, instalaciones ni compilación. El ejemplo usa datos ficticios. El modo real lee Google Sheets en modo lectura con la cuenta del visitante mediante Google Identity Services.

## Publicación

1. Crea un repositorio en GitHub (por ejemplo, `stay-fit`). Puedes usar un repositorio público porque estos archivos no contienen datos del usuario. No subas registros de entrenamiento, tokens ni exportaciones de tu hoja al repositorio.
2. Sube todos los archivos de este paquete **a la raíz** de la rama `main`, incluido `.nojekyll`.
3. En **Settings → Pages**, elige **Deploy from a branch**, `main`, `/(root)` y guarda. GitHub mostrará la URL publicada. La página puede ser pública, pero los datos de Google requieren OAuth.

## Conectar una hoja privada

1. En Google Cloud Console, crea o selecciona un proyecto. Habilita Google Sheets API.
2. Configura la pantalla de consentimiento OAuth de Google Auth Platform. Si la app está en modo pruebas, añade tu cuenta al listado de usuarios de prueba.
3. Crea un cliente OAuth de tipo aplicación web. En **Authorized JavaScript origins**, añade el origen de GitHub Pages (solo protocolo y dominio, por ejemplo `https://TU-USUARIO.github.io`, sin el path `/stay-fit/`). No hace falta incluir un secreto del cliente en la aplicación.
4. Abre tu URL de GitHub Pages. Pulsa **Actualizar → Configurar conexión**, pega la URL de tu Google Sheets privado y el ID de cliente OAuth terminado en `.apps.googleusercontent.com`.
5. Autoriza Google Sheets en modo lectura con tu cuenta. El token solo se mantiene en memoria de la página y caduca. Al volver a entrar, pulsa Actualizar para iniciar sesión. No es necesario publicar la hoja ni activar compartir con cualquiera que tenga el enlace.

El cliente OAuth y el ID de la hoja se guardan en la configuración local del navegador, no en GitHub. El token no se guarda en el navegador de manera persistente ni se envía al repositorio. Usa un cliente OAuth bajo tu control. Si necesitas modificar la configuración, pulsa **Configurar conexión** cuando se solicite o borra los datos locales de la página.

### Estructura Google Sheets compatible
- `Fuerza`: columnas B:M desde la fila 7, fecha, ejercicio, series, reps, segundos, carga, base, RIR, músculo principal, secundarios y observaciones.
- `Sesiones`: columnas B:G desde la fila 7, fecha, tipo, duración, distancia, RPE y observaciones.
- `Perfil`: columnas B:C, desde la fila 6, datos de perfil y valores. Se lee el peso inicial y altura existentes, no se inventan mediciones actuales.

La lectura está acotada al tamaño actual del registro: Fuerza hasta fila 2006, Sesiones hasta 1006 y Perfil hasta 25. Si se amplía la estructura, actualiza `tabs` en `connector.mjs`. La distribución muscular usa series principales y secundarias separadas. Un color más intenso representa más series dentro del período seleccionado, no una valoración de salud ni un objetivo recomendado.

Documentación: https://docs.github.com/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site · https://developers.google.com/identity/oauth2/web/guides/use-token-model
