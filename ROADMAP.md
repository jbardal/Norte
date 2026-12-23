# Hoja de ruta
## 1.0
- Interfaz nueva, clara y oscura, con cinco pantallas y registro rápido.
- Entrenamientos: importación, carga semanal, ritmo, metas y estimación de marcas.
- Objetivos, hábitos y fechas editables; eliminación con opción de deshacer.
- Sin Python en el navegador: política de contenido más estricta y carga mucho más ligera.

## Pendiente
- Prueba completa en un iPhone real.
- Conexión automática con Strava (requiere suscripción y servidor).

## COROS (comprobado el 23 de diciembre de 2026)

- Conexión directa desde el navegador, sin servidor: los metadatos OAuth, el punto de tokens y el MCP de COROS devuelven respuestas legibles a esta web (200 y 401 sin sesión).
- El servidor anuncia clientes públicos con PKCE, así que no haría falta guardar ninguna clave secreta en el código.
- Sin comprobar: el registro del cliente, la respuesta con sesión iniciada y el nombre exacto de cada herramienta. Requiere que el titular inicie sesión en COROS.
- Los permisos obtenidos se guardarían dentro de la caja fuerte cifrada.
