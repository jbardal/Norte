'use strict';
// Foto y cita del día. Las citas están en quotes.js; las fotos, de dominio público o CC0 (photos/CREDITOS.md).
const PHOTO_COUNT=18;
const LIST=typeof module!=='undefined'?require('./quotes.js').QUOTES:QUOTES;
/** Cambia a medianoche, hora local. 18 fotos y 65 citas no repiten pareja hasta pasados 1170 días; el salto de 23 alterna autores. */
function dailyPick(date){const n=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return {photo:`photos/${String(n%PHOTO_COUNT).padStart(2,'0')}.jpg`,quote:LIST[n*23%LIST.length]}}
if(typeof module!=='undefined')module.exports={PHOTO_COUNT,dailyPick};
