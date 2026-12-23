'use strict';
if(window.top!==window.self){document.body.textContent='NORTE no puede abrirse dentro de otra página.';throw Error('framed')}
const IDLE=300000;let idleTimer,lastActivity=Date.now();
function showGate(){
  const gate=$('#gate');let existing;
  try{existing=!!localStorage.getItem(VKEY)}catch{gate.textContent='El navegador no permite guardar datos. Abre NORTE en Safari, fuera de la navegación privada.';return}
  gate.hidden=false;
  gate.innerHTML=`<div><img src="icon-192.png" alt=""><h1>${existing?'Hola de nuevo':'Tu norte, solo tuyo'}</h1>
  <p class="soft">${Coros.arriving?'Ya has vuelto de COROS. Escribe tu contraseña para terminar de conectarlo.':existing?'Escribe tu contraseña para abrir NORTE.':'Todo se guarda cifrado en este dispositivo. Crea una contraseña de 12 caracteres o más.'}</p>
  <form id="gateForm"><label for="gatepass">Contraseña</label><input id="gatepass" type="password" autocomplete="${existing?'current-password':'new-password'}" required ${existing?'':'minlength="12"'}>
  ${existing?'':'<label for="gateconfirm">Repite la contraseña</label><input id="gateconfirm" type="password" autocomplete="new-password" minlength="12" required>'}
  <button class="primary">${existing?'Abrir':'Crear mi espacio'}</button><p role="status" id="gateStatus" class="error"></p></form>
  <p class="soft">${existing?'Si la has olvidado, no se puede recuperar. Solo podrías empezar de nuevo o usar una copia cuya contraseña recuerdes.':'Nadie puede recuperarla por ti: guárdala en tu gestor de contraseñas. Si tienes una copia, podrás importarla después.'}</p></div>`;
  $('#gateForm').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();const button=e.currentTarget.querySelector('button');button.disabled=true;$('#gateStatus').textContent='Comprobando…';
    try{
      if(existing)await unlockVault($('#gatepass').value);else await startVault($('#gatepass').value,$('#gateconfirm').value);
      gate.replaceChildren();gate.hidden=true;showApp(true);render();activity();navigator.storage?.persist?.().catch(()=>{});offerRescue();corosAuto();
    }catch(err){$('#gateStatus').textContent=existing?'Contraseña incorrecta o datos dañados. No se ha borrado nada.':(err.message||'No se pudo crear el espacio.');button.disabled=false}
  };
}
function activity(){if(!unlocked||locking)return;lastActivity=Date.now();clearTimeout(idleTimer);idleTimer=setTimeout(lockVault,IDLE)}
for(const type of ['pointerdown','keydown','input'])document.addEventListener(type,activity,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&unlocked&&Date.now()-lastActivity>=IDLE)lockVault()});
for(const type of ['click','change','submit'])document.addEventListener(type,e=>{if((!unlocked||locking)&&!e.target.closest?.('#gate')){e.stopImmediatePropagation();e.preventDefault()}},true);
Coros.arrive();showGate();
