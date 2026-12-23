'use strict';
// Foto y cita del día. Las citas están en quotes.js; las fotos, de dominio público o CC0 (photos/CREDITOS.md).
const PHOTO_COUNT=18;
const LIST=typeof module!=='undefined'?require('./quotes.js').QUOTES:QUOTES;
// Al entrar y en Hoy, solo citas de una sola frase. Las demás siguen disponibles entre las guardadas.
const ONE=LIST.filter(q=>(q.text.match(/[.!?…]+(?=\s|$)/g)||[]).length<=1);
/** Cambia a medianoche, hora local. 18 fotos y 51 citas no repiten pareja en 306 días; el salto de 23 alterna autores. */
function dailyPick(date){const n=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return {photo:`photos/${String(n%PHOTO_COUNT).padStart(2,'0')}.jpg`,quote:ONE[n*23%ONE.length]}}
if(typeof module!=='undefined')module.exports={ONE,PHOTO_COUNT,dailyPick};
