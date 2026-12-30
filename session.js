'use strict';
// Borradores, diálogos y cambio de contraseña. Todo permanece en el dispositivo y se guarda cifrado.
const DRAFT_FORMS=new Set(['journalform','reviewform','decisionform','mentorform','addtask','newgoal']);
const DRAFT_FIELDS='textarea[name],input[name]:not([type])';
let draftTimer;

function draftKey(form){
  if(!form)return null;
  if(DRAFT_FORMS.has(form.id))return form.id;
  for(const name of ['outcomeform','goalform'])if(form.classList.contains(name)&&form.dataset.id)return name+':'+form.dataset.id;
  return null;
}
function captureDraft(field){
  const form=field.closest?.('form'),key=draftKey(form);
  if(!unlocked||locking||!key||!field.matches(DRAFT_FIELDS))return;
  const values={};
  for(const f of form.querySelectorAll(DRAFT_FIELDS))if(f.value!==f.defaultValue)values[f.name]=f.value;
  if(Object.keys(values).length)s.drafts[key]=values;else delete s.drafts[key];
  dirtyDrafts.add(key);clearTimeout(draftTimer);draftTimer=setTimeout(()=>{draftTimer=null;save()},700);
}
function dropDraft(key){delete s.drafts[key];dirtyDrafts.add(key);clearTimeout(draftTimer);draftTimer=null}
function clearDraft(form){const key=draftKey(form);if(key)dropDraft(key)}
function restoreDrafts(){
  for(const form of document.querySelectorAll('#view form,#sheet form')){
    const key=draftKey(form),values=key&&Object.hasOwn(s.drafts,key)?s.drafts[key]:null;
    if(!values||form.querySelector('.draft-note'))continue;
    for(const f of form.querySelectorAll(DRAFT_FIELDS))if(Object.hasOwn(values,f.name))f.value=values[f.name];
    const note=document.createElement('p');note.className='soft draft-note';note.textContent='Hemos recuperado tu borrador.';
    const discard=document.createElement('button');discard.type='button';discard.className='plain';discard.dataset.discard=key;discard.textContent='Descartar';
    note.append(discard);form.append(note);
  }
}
// Diálogo propio: sustituye a prompt(), que mostraba la contraseña en claro.
let modalClose=null;
function closeModal(){modalClose?.(null)}
function openModal({title,text,fields=[],submit,cancel='Cancelar',onSubmit}){
  closeModal();
  return new Promise(resolve=>{
    const dialog=$('#modal'),form=document.createElement('form'),h=document.createElement('h2'),p=document.createElement('p');
    h.id='modalTitle';h.textContent=title;p.className='soft';p.textContent=text;form.append(h,p);
    for(const [name,label,autocomplete] of fields){
      const l=document.createElement('label'),i=document.createElement('input');
      i.type='password';i.name=name;i.id='modal-'+name;i.required=true;i.autocomplete=autocomplete;l.htmlFor=i.id;l.textContent=label;form.append(l,i);
    }
    const status=document.createElement('p');status.setAttribute('role','status');status.className='error';
    const actions=document.createElement('div');actions.className='actions';
    const no=document.createElement('button'),ok=document.createElement('button');
    no.type='button';no.textContent=cancel;ok.className='primary';ok.textContent=submit;actions.append(no,ok);form.append(status,actions);
    const finish=value=>{if(modalClose!==finish)return;modalClose=null;for(const i of form.querySelectorAll('input'))i.value='';if(dialog.open)dialog.close();dialog.replaceChildren();resolve(value)};
    modalClose=finish;no.onclick=()=>finish(null);dialog.oncancel=e=>{e.preventDefault();finish(null)};
    form.onsubmit=async e=>{
      e.preventDefault();e.stopPropagation();ok.disabled=true;status.textContent='Verificando…';
      try{finish(await onSubmit(Object.fromEntries(new FormData(form))))}
      catch(err){status.textContent=err.message||'No se pudo completar.';ok.disabled=false}
    };
    dialog.replaceChildren(form);dialog.showModal();
  });
}
function openEncryptedCopy(box){
  return openModal({title:'Abrir copia cifrada',text:'Escribe la contraseña con la que se exportó esta copia.',fields:[['password','Contraseña de la copia','off']],submit:'Abrir',
    onSubmit:async({password})=>{try{return (await Vault.open(password,box)).state}catch{throw Error('Contraseña incorrecta o copia dañada.')}}});
}
async function changePasswordDialog(){
  const done=await openModal({title:'Cambiar contraseña',text:'Tus datos se volverán a cifrar. Las copias que ya exportaste seguirán abriéndose con la contraseña antigua: crea una nueva y elimina las anteriores.',
    fields:[['current','Contraseña actual','current-password'],['next','Contraseña nueva (mínimo 12 caracteres)','new-password'],['repeat','Repetir contraseña nueva','new-password']],submit:'Cambiar',
    onSubmit:async v=>{await changePassword(v.current,v.next,v.repeat);return true}});
  if(done){render();toast('Contraseña cambiada. Exporta una copia nueva.')}
}
async function offerRescue(){
  if(!pendingRescues.length||!unlocked)return;
  const choice=await openModal({title:'Hay cambios sin guardar',text:'NORTE se bloqueó antes de poder guardar unos cambios. Puedes combinarlos con tus datos: no se borra nada, aunque podría reaparecer algo que hubieras eliminado.',submit:'Combinar',cancel:'Ahora no',onSubmit:async()=>'merge'});
  if(choice!=='merge'||!unlocked)return;
  if(await applyRescues()){render();toast('Cambios recuperados',false,'good')}
}
document.addEventListener('input',e=>captureDraft(e.target));
// Oculta el contenido en el selector de aplicaciones.
document.addEventListener('visibilitychange',()=>document.documentElement.classList.toggle('covered',document.hidden));
