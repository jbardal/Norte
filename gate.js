'use strict';
if(window.top!==window.self){document.body.textContent='NORTE no puede abrirse dentro de otra página.';throw Error('framed')}
const IDLE=300000;let idleTimer,lastActivity=Date.now();
function showGate(){
  const gate=$('#gate');let existing;
  try{existing=!!localStorage.getItem(VKEY)}catch{gate.textContent='El navegador no permite guardar datos. Abre NORTE en Safari, fuera de la navegación privada.';return}
  gate.hidden=false;
  gate.className=existing?'photo':'';
  if(existing){const p=dailyPick(Training.localDay(new Date()));gate.innerHTML=`<img class="bg" src="${p.photo}" alt=""><div class="say"><h1 class="hide">NORTE</h1><em class="${p.quote.text.length>70?'long':''}">${esc(p.quote.text)}</em><small>${esc(p.quote.author)}</small></div>
  <form id="gateForm">${Coros.arriving?'<p>Ya has vuelto de COROS. Escribe tu contraseña para terminar de conectarlo.</p>':''}<label for="gatepass">Contraseña</label><div class="inline"><input id="gatepass" type="password" autocomplete="current-password" required><button class="primary">Abrir</button></div><p role="status" id="gateStatus" class="error"></p>
  <details><summary>¿La has olvidado?</summary><p>No se puede recuperar. Solo podrías empezar de nuevo o usar una copia cuya contraseña recuerdes.</p></details></form>`}
  else gate.innerHTML=`<div><img src="icon-192.png" alt=""><h1>Tu norte, solo tuyo</h1>
  <p class="soft">Todo se guarda cifrado en este dispositivo. Crea una contraseña de 12 caracteres o más.</p>
  <form id="gateForm"><label for="gatepass">Contraseña</label><input id="gatepass" type="password" autocomplete="new-password" required minlength="12">
  <label for="gateconfirm">Repite la contraseña</label><input id="gateconfirm" type="password" autocomplete="new-password" minlength="12" required>
  <button class="primary">Crear mi espacio</button><p role="status" id="gateStatus" class="error"></p></form>
  <p class="soft">Nadie puede recuperarla por ti: guárdala en tu gestor de contraseñas. Si tienes una copia, podrás importarla después.</p></div>`;
  $('#gateForm').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();const form=e.currentTarget,button=form.querySelector('button');if(button.disabled)return;button.disabled=true;button.classList.add('wait');button.setAttribute('aria-busy','true');Feel.calm(form);
    try{
      if(existing)await unlockVault($('#gatepass').value);else await startVault($('#gatepass').value,$('#gateconfirm').value);
      if(startReading())await save();gate.replaceChildren();gate.hidden=true;showApp(true);render();activity();navigator.storage?.persist?.().catch(()=>{});offerRescue();corosAuto();calAuto();
    }catch(err){button.disabled=false;button.classList.remove('wait');button.removeAttribute('aria-busy');$('#gatepass').name='pass';Feel.fail(form,{message:existing?'Contraseña incorrecta o datos dañados. No se ha borrado nada.':(err.message||'No se pudo crear el espacio.'),field:'pass'});$('#gatepass').select()}
  };
}
function activity(){if(!unlocked||locking)return;lastActivity=Date.now();clearTimeout(idleTimer);idleTimer=setTimeout(lockVault,IDLE)}
for(const type of ['pointerdown','keydown','input'])document.addEventListener(type,activity,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&unlocked&&Date.now()-lastActivity>=IDLE)lockVault()});
for(const type of ['click','change','submit'])document.addEventListener(type,e=>{if((!unlocked||locking)&&!e.target.closest?.('#gate')){e.stopImmediatePropagation();e.preventDefault()}},true);
Coros.arrive();showGate();
