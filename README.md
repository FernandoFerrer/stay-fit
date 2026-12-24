# Stay Fit

Dashboard de entrenamiento de Fernando y Maribel en español. GitHub Pages publica la rama `main`.

## Datos y acceso

Supabase es la fuente de datos desde el 24 de diciembre de 2026.
Proyecto `StayFit`, referencia `btsxkaltwpbntmeimbqd`. La conexión en `supabase.mjs` usa únicamente la clave publicable. Las cuentas aprobadas de Fer y Maribel pueden consultar ambos perfiles y guardar datos. RLS bloquea a usuarios anónimos o no asignados al proyecto.

Cada usuario debe activar su cuenta una sola vez con su código privado y elegir una contraseña. Después entra con su correo y contraseña. La función `stayfit-activate` crea la cuenta mediante Supabase Auth y consume el código; los códigos y las claves de administrador nunca se publican en el repositorio. La sesión se conserva en el navegador; Cerrar sesión permite cambiar de cuenta. El servicio SMTP de Supabase no está configurado; los cambios o recuperaciones de contraseña que requieran correo deben gestionarse de forma privada con el administrador del proyecto.

## Tablas

- `fer_strength`: fecha ISO, ejercicio, series, repeticiones, segundos, carga en kg, base de carga, RIR, músculos, observaciones. Las cargas en placas se conservan en `load_basis` y no se convierten a kg sin datos.
- `fer_sessions`: fecha, tipo, minutos, distancia km, RPE y observaciones.
- `fer_profile`: campo y valor JSON.
- `fer_nutrition`: fecha, comida, alimento, cantidad, unidad y observaciones.
- `maribel_movements`: nombre y orden.
- `maribel_blocks`: ID estable, fecha, movimiento, series, reps y peso kg.
- `sheet_archive`: copia original de las siete pestañas con valores y fórmulas, solo para administración.

El dashboard de Fer consulta Supabase y conserva el cálculo de las métricas y recomendaciones. Los registros dictados a ChatGPT deben escribirse en las tablas de Supabase, no en Google Sheets. Maribel escribe directamente desde Stay Fit; las operaciones sobre bloques y movimientos usan una transacción con control de concurrencia. No se guarda ningún dato personal en GitHub. Google Sheets se conserva como copia histórica, sin sincronización posterior.

## Desarrollo

Sirve los archivos estáticos de la raíz y ejecuta `node --test tests/*.test.mjs`. Los datos ficticios del modo ejemplo no se guardan. `connector.mjs` se conserva como adaptador histórico de lectura para las pruebas de migración, pero no se usa en producción.
