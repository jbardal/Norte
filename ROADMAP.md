# Hoja de ruta
## 1.0
- Interfaz nueva, clara y oscura, con cinco pantallas y registro rápido.
- Entrenamientos: importación, carga semanal, ritmo, metas y estimación de marcas.
- Objetivos, hábitos y fechas editables; eliminación con opción de deshacer.
- Sin Python en el navegador: política de contenido más estricta y carga mucho más ligera.

## Pendiente
- Prueba completa en un iPhone real.

## COROS (1.2)

- Conexión directa desde el navegador con OAuth y PKCE, sin servidor ni claves en el código. Solo lectura.
- Entrenamientos, pulso y desnivel de las carreras recientes, sueño, VFC, recuperación y previsiones de marca.
- El permiso se guarda en la caja cifrada y no se incluye en las copias exportadas.
- Las respuestas llegan como texto codificado en JSON. Formatos confirmados con una cuenta real: recuperación, carga y previsiones. El listado de entrenamientos, el sueño y la VFC siguen la guía oficial (github.com/coroslab/COROS-MCP); el informe técnico de Ajustes sirve para ajustarlos.

## Gráficas (1.3)

- Entreno se divide en Resumen, Forma y Cuerpo. `charts.js` dibuja en SVG sin librerías; `insights.js` calcula.
- Cada gráfica se lee tocándola o con las flechas del teclado, y tiene una tabla con los datos.
- Las series diarias de recuperación, pulso, estrés, pasos y VFC dependen de formatos que la guía de COROS no muestra. Si no se reconocen, la gráfica no aparece.

## Crecer y plan (1.4)

- Hoy queda ligero: foto, prioridad, hábitos, tareas, un consejo y la próxima fecha. Lo deportivo vive en Entreno.
- `grow.js`: libros con portada (Open Library o foto, reducida a 150 × 225 y cifrada), ahorro con meta y simulador, y consejos de inglés y oratoria (`tips.js`) sin registro de sesiones.
- `plan.js`: ritmos con las fórmulas de Daniels y Gilbert, fases según la fecha de la carrera y semáforo diario. Orientativo.
- Pendiente: enviar los entrenamientos al reloj. Hace falta el permiso de escritura y el esquema exacto de COROS.

## Citas, panel y aspecto (1.5)

- Entreno se abre en Panel: semáforo, semana y todas las gráficas en un carrusel. Si COROS está conectado y no hay entrenamientos, lo dice.
- Cita diaria de autores clásicos con una aplicación práctica; se puede guardar, compartir o llevar al diario.
- Letra, tamaño y tema en Ajustes (`look.js`). Cierre del día con dos deslizadores y su gráfica en Diario.

## Libros por código y plan editable (1.6)

- `barcode.js` lee EAN-13 en el propio móvil (Safari no trae lector). A Open Library solo se envía el ISBN. Se puede encadenar un libro tras otro con el mismo año de lectura.
- Plan: cada día se puede cambiar, y las carreras intermedias ajustan la víspera y el día siguiente.
- COROS: formatos ajustados con un informe real para entrenamientos, sueño, VFC, pulso en reposo, estrés, pasos y evolución de EvoLab.

## Carreras (1.7)

- Pestaña Carreras: línea de temporada, buscador europeo, sugerencias por fecha y alternativas si una carrera depende de un sorteo.
- Ficha de carrera: cuenta atrás, pasos por kilómetro, preparativos y evento para el calendario.
- Las carreras en duda o sin plaza no cambian el plan. El catálogo hay que revisarlo cada pocos meses.

## Semana, etapas y relaciones (1.8)

- `review.js`: la semana frente a los mismos días de la anterior; solo destaca cambios apreciables.
- Descanso y hábitos frente a metros por latido, corregidos por la forma de esas semanas. Exige 15 carreras y usa una prueba de permutación; «clara» es p < 0,01.
- Objetivos con etapas; las de metas anuales se marcan solas.
- Diseño: ritmos sin repetir en el plan, metas irrecuperables con mensaje claro y tarjetas sin huecos.

## Entrada y color (1.9)

- Al abrir, la foto y la frase del día a pantalla completa; se recogen hasta su sitio en Hoy. Se salta con un toque, respeta «reducir movimiento» y se puede desactivar en Ajustes.
- Color y foto de cabecera por sección, con contraste mínimo de 4,5 en claro y oscuro. Tarjetas en Objetivos y Semana.

## Rediseño (2.0)

- La foto y la frase del día están en la entrada, detrás de la contraseña. Al abrir no hay espera (sustituye a la animación de 1.9).
- Hoy: foto a sangre, brújula del día (aro = hecho; punta roja = por dónde va el día), hábitos en fichas y próxima fecha.
- Una tarjeta principal por sección: objetivo en foco y sesión de hoy con la semana del plan.
- Barra de navegación flotante, carrusel sin huecos, ajustes agrupados y portadas que tiñen la tarjeta del libro que se lee.

## Mover sesiones y Google Calendar (2.1)

- Cualquier día del plan se mueve con un toque; si el destino está ocupado, se intercambian. Se puede deshacer.
- `calendar.js` habla con un Apps Script del usuario, protegido por una clave de 192 bits que vive en la caja cifrada. El script solo lista y cambia de día eventos de día completo que parecen entrenos; no crea ni borra.
- Los movimientos sin conexión quedan pendientes y se envían antes de leer. Los días cambiados a mano se respetan mientras su evento no cambie de fecha.

## Pulido del sistema (2.2)
- `app.css` consolidado con variables: 6 tamaños de letra, espacio en múltiplos de 4, 4 radios y 2 niveles de profundidad. Contraste mínimo 4,5 en los ocho temas.
- `feel.js`: movimiento y estados (selector deslizante, aro del día, hoja que se arrastra, errores en el campo, espera en el botón, estados vacíos).
- El aviso se muestra dentro de la hoja abierta; antes quedaba tapado.

## Metas que se apuntan (2.3)
- Gimnasio por días con abdominales (1) o sin ellos (0,8); los entrenos importados preguntan. Páginas a partir del hábito «Leer N páginas». Ahorro desde su meta. Media semanal de pantalla, de 3 a 4 horas, desde el 10 de enero de 2027.
