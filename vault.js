'use strict';
const Vault=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),iterations=600000;
 const b64=a=>btoa(Array.from(new Uint8Array(a),x=>String.fromCharCode(x)).join(''));
 const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 async function derive(password,salt){const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 async function seal(key,salt,state){const iv=random(12);const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('NORTE:v1')},key,enc.encode(JSON.stringify(state)));return {kind:'norte-encrypted',version:1,kdf:'PBKDF2-SHA256',iterations,salt:b64(salt),iv:b64(iv),data:b64(data)}}
 function check(box){if(!box||box.kind!=='norte-encrypted'||box.version!==1||box.kdf!=='PBKDF2-SHA256'||box.iterations!==iterations||typeof box.data!=='string'||box.data.length>20_000_000)throw Error('Formato cifrado incompatible');const salt=un64(box.salt),iv=un64(box.iv);if(salt.length!==16||iv.length!==12)throw Error('Formato inválido');return {salt,iv}}
 async function unseal(key,box){const {iv}=check(box);const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode('NORTE:v1')},key,un64(box.data));return JSON.parse(dec.decode(raw))}
 async function open(password,box){const {salt}=check(box);const key=await derive(password,salt);return {key,salt,state:await unseal(key,box)}}
 return {derive,seal,unseal,open,random};
})();