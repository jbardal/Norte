'use strict';
// Foto y frase del día. Las frases son originales de NORTE; las fotos, de dominio público o CC0 (photos/CREDITOS.md).
const PHOTO_COUNT=18;
const PHRASES=[
'Hoy basta con dar el siguiente paso.','La constancia no hace ruido, pero llega lejos.','No tienes que ir rápido. Tienes que saber hacia dónde.','Lo que repites te construye.','Descansar también es avanzar.',
'Empieza antes de tener ganas. Suelen llegar después.','Un día flojo no borra un buen camino.','Haz sitio para lo importante antes de que lo ocupe lo urgente.','La cima se sube mirando el siguiente tramo.','Elige una cosa y hazla bien.',
'Tu ritmo es el que puedes sostener.','Nadie ve los entrenamientos con lluvia. Tú sí.','Lo difícil de hoy es lo normal de mañana.','Decir no también es decidir.','Cuida lo que haces cuando nadie te lo pide.',
'El progreso casi nunca se nota el mismo día.','Vuelve. Siempre se puede volver.','Mide lo que te ayude y olvida el resto.','La disciplina es acordarte de lo que quieres.','Disfruta del camino: es donde pasas más tiempo.',
'Diez minutos cuentan.','No compares tu kilómetro tres con el veinte de otro.','Aprende algo hoy que te sirva dentro de un año.','La calma también es una forma de fuerza.','Si dudas, simplifica.',
'Hazlo fácil de empezar.','Tu yo de dentro de seis meses está mirando.','Cada cuesta te enseña a respirar.','Aburrirse un rato también es descansar.','Una buena pregunta vale más que una respuesta rápida.',
'Llega cansado, no roto.','Lo perfecto suele llegar tarde.','Ahorra energía en lo que no importa.','Cuando pierdas el ritmo, acorta el paso.','El valor de un plan está en poder cambiarlo.',
'Escucha al cuerpo antes de que grite.','Hoy también puede ser un buen día para empezar.','Habla claro, empezando por ti.','Hay días de avanzar y días de no retroceder.','Mira atrás solo para ver cuánto has subido.',
'Lo que hoy cuesta, mañana sostiene.','El norte no se mueve. Tú decides cuándo mirarlo.','Termina lo que te acerca. Suelta lo que solo te ocupa.'];
/** Cambia a medianoche, hora local. 18 fotos y 43 frases no repiten pareja hasta pasados 774 días. */
function dailyPick(date){const n=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return {photo:`photos/${String(n%PHOTO_COUNT).padStart(2,'0')}.jpg`,phrase:PHRASES[n%PHRASES.length]}}
if(typeof module!=='undefined')module.exports={PHOTO_COUNT,PHRASES,dailyPick};
