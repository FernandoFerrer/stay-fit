# Stay Fit

Dashboard responsive de entrenamiento en español, publicado en GitHub Pages. Lee la hoja de Google Sheets vinculada en modo lectura con la API de visualización de Google. No usa OAuth, contraseñas, servidores intermediarios ni API keys. Los datos no se almacenan en GitHub; se consultan directamente a Google al abrir o actualizar la web.

## Conexión

En la hoja Stay Fit, selecciona **Compartir → Acceso general → Cualquier persona con el enlace → Lector**. La aplicación carga sus datos automáticamente. Esta configuración permite que cualquiera con el enlace consulte la hoja completa, incluidos sus datos personales; no añadas información que necesites mantener privada. Para revocar ese acceso, cambia el acceso general a **Restringido**. El modo de ejemplo utiliza únicamente datos ficticios.

## Datos

- `Fuerza`: columnas B:M, encabezados en fila 6, hasta fila 2006.
- `Sesiones`: columnas B:G, encabezados en fila 6, hasta fila 1006.
- `Perfil`: altura, peso inicial y fecha del perfil en filas 7–9.

Si cambia la estructura de la hoja, actualiza `connector.mjs`. Las series directas y secundarias se mantienen separadas. Un color más intenso representa más series dentro del período, no una valoración de salud. La aplicación no escribe ni modifica registros.

## Desarrollo

Sirve los archivos estáticos de la raíz. Ejecuta `node --test tests/*.test.mjs` para validar las métricas y la conversión de datos de Google. La rama `main` es la fuente de publicación de GitHub Pages.
