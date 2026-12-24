# Stay Fit

Dashboard de entrenamiento de Fernando y Maribel en español. GitHub Pages publica la rama `main`.

## Datos y acceso

Supabase es la fuente de datos desde el 24 de diciembre de 2026.
Proyecto `StayFit`, referencia `btsxkaltwpbntmeimbqd`. La conexión en `supabase.mjs` usa únicamente la clave publicable. Las cuentas aprobadas de Fer y Maribel pueden consultar ambos perfiles y guardar datos. RLS bloquea a usuarios anónimos o no asignados al proyecto.

Cada usuario debe activar su cuenta una sola vez con su código privado y elegir una contraseña. Después entra con su correo y contraseña. La función `stayfit-activate` crea la cuenta mediante Supabase Auth y consume el código; los códigos y las claves de administrador nunca se publican en el repositorio. La sesión se conserva en el navegador; Cerrar sesión permite cambiar de cuenta. El servicio SMTP de Supabase no está configurado; los cambios o recuperaciones de contraseña que requieran correo deben gestionarse de forma privada con el administrador del proyecto.

## Tablas

- `fer_strength`: fecha ISO, ejercicio, series, repeticiones, segundos, carga en kg, base de carga, RIR, músculos, observaciones. Las cargas en placas se conservan en `load_basis`; la aplicación calcula una resistencia estimada de la Smith S8000 sin modificar el dato original.
- `fer_sessions`: fecha, tipo, minutos, distancia km, RPE y observaciones.
- `fer_profile`: campo y valor JSON.
- `fer_nutrition`: fecha, comida, alimento, cantidad, unidad y observaciones.
- `maribel_movements`: nombre y orden.
- `maribel_blocks`: ID estable, fecha, movimiento, series, reps y peso kg.
- `sheet_archive`: copia original de las siete pestañas con valores y fórmulas, solo para administración.

El dashboard de Fer consulta Supabase y conserva el cálculo de las métricas y recomendaciones. Los registros dictados a ChatGPT deben escribirse en las tablas de Supabase, no en Google Sheets. Maribel escribe directamente desde Stay Fit; las operaciones sobre bloques y movimientos usan una transacción con control de concurrencia. No se guarda ningún dato personal en GitHub. Google Sheets se conserva como copia histórica, sin sincronización posterior.

## Desarrollo

Sirve los archivos estáticos de la raíz y ejecuta `node --test tests/*.test.mjs`. Los datos ficticios del modo ejemplo no se guardan. `connector.mjs` se conserva como adaptador histórico de lectura para las pruebas de migración, pero no se usa en producción.

## Uso del panel

- El período afecta a los totales, la evolución y las mediciones de ambos perfiles. La recomendación de Fer usa siempre la semana actual. El 1RM y el historial de Maribel incluyen todas las fechas del movimiento elegido.
- Fer registra la duración una vez por sesión. Para añadir un ejercicio, selecciona **Registrar → Series de fuerza**. Los registros de series no suman minutos. Cada fila puede contener varias series con la misma carga y las mismas repeticiones o segundos. El volumen de Fer suma series × repeticiones × carga registrada en kg del período, incluido el lastre. Las placas de la Smith S8000 se convierten a resistencia nominal por cable: (masa del bloque fijo estimada + placas seleccionadas × 5,6 kg) / 2. La configuración actual supone 75 kg por torre, con 12 placas seleccionables y 7,8 kg restantes en el bloque fijo. Verifica la versión y masa real del bloque para afinar la estimación. No incluye el peso corporal, las series medidas en segundos ni las cargas sin información. Si la nota indica «por brazo», «por pierna» o «por lado», cuenta ambos lados. La gráfica de evolución permite seleccionar el volumen.
- Maribel puede repetir y modificar los bloques de la última fecha antes de guardarlos. Los porcentajes de la calculadora se pueden seleccionar con un toque. El volumen suma series × repeticiones × kg de todos los movimientos del período.
- **Estado físico → Anotar** guarda peso, sueño o energía. Ambos usuarios autorizados pueden consultar, editar y eliminar estas mediciones. La tabla `stayfit_daily` tiene una fila por perfil y día. La revisión evita sobrescribir una edición concurrente. El peso es el último disponible del período. La variación lo compara con el primero. Las medias excluyen los campos sin registrar.
- El modo ejemplo de Fer no admite escrituras. Los retratos de los recursos públicos son imágenes genéricas. La fuente Inter se distribuye con su licencia en `assets/OFL.txt`.

El esquema completo para una instalación nueva está en `supabase/schema.sql`. Los retratos privados se leen desde `stayfit_portraits` después de comprobar el acceso. Solo los miembros autorizados pueden consultarlos. El botón de la esquina de la imagen abre el encuadre completo. Si falta un retrato se mantiene la portada genérica. Las imágenes personales quedan fuera del repositorio.
