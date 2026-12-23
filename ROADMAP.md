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
