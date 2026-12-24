# NORTE
Aplicación web personal de objetivos, hábitos, registros y diario. Funciona sin cuenta ni servidor.

**Uso:** https://jbardal.github.io/Norte/ (en iPhone: Safari → Compartir → Añadir a pantalla de inicio).

## Privacidad y seguridad
- Los datos se guardan solo en el navegador, cifrados con AES-256-GCM. La clave se deriva de la contraseña con PBKDF2-SHA-256 (600 000 iteraciones).
- La contraseña no se guarda ni se puede recuperar. Exporta copias cifradas con regularidad.
- NORTE se bloquea tras 5 minutos sin actividad.
- El cifrado no protege frente a un dispositivo comprometido, extensiones maliciosas o cambios maliciosos en el código publicado.
- Todas las páginas de `jbardal.github.io` comparten el almacenamiento del navegador. No publiques ahí código que no controles.

## Nunca subas a este repositorio
Copias, hojas de ruta, diarios, cifras, contraseñas o claves. Los datos personales se importan desde Ajustes. `test_privacy.py` detecta los descuidos más comunes, pero no todos.

## Entrenamientos
Lee archivos FIT, TCX, GPX y el `activities.csv` de la exportación de Strava, siempre en el dispositivo. No hay conexión automática con Strava: su API exige una suscripción y un servidor que custodie la clave secreta.

## Desarrollo
- `node --test test_training.js`: cálculos y lectores de archivos.
- `python -m unittest test_privacy`: datos personales y claves.
- `python browser_test.py`: aplicación completa en Chromium y WebKit, con `NORTE_URL` o un servidor local en el puerto 8765.

Cada cambio en `main` se publica si todas las pruebas pasan.

## Foto y cita del día

`daily.js` elige una foto y una cita de una sola frase según la fecha local, y las muestra en la entrada, junto a la contraseña, y en Hoy. Las 65 citas de `quotes.js` llevan autor, obra y lugar, y se han localizado en el texto original (Perseus y Proyecto Gutenberg); las que no están en español se han traducido para NORTE. Las fotos son de dominio público o CC0: [photos/CREDITOS.md](photos/CREDITOS.md). La letra Alegreya, de Huerta Tipográfica, se sirve desde `fonts/` con licencia [OFL](fonts/OFL.txt).

## COROS

`coros.js` lee entrenamientos, sueño y recuperación de la cuenta de COROS que el usuario autorice. El navegador habla directamente con `mcpeu.coros.com` o `mcpus.coros.com`; no hay servidor intermedio. Detalles en [ROADMAP.md](ROADMAP.md).

## Carreras

`racebook.js` contiene una selección de carreras europeas con fecha, distancia y enlace. No se consulta nada en línea: el catálogo se revisa a mano y se publica con la app. La mayoría de fechas proceden del calendario de AIMS; el resto, de las webs de las carreras o de otras fuentes enlazadas en cada ficha.
