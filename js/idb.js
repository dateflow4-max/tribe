/* Shared by the store and the admin: keeps the admin's unpublished draft in this browser. */
(function(){
 const open=()=>new Promise((res,rej)=>{const r=indexedDB.open("tribe-admin",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>{r.onsuccess=()=>r.result.close();rej(new Error("Draft storage is blocked"))}});
 const tx=(m,f)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction("kv",m),q=f(t.objectStore("kv"));t.oncomplete=()=>{d.close();res(q.result)};t.onabort=()=>{d.close();rej(t.error)}}));
 window.tribeIDB={get:k=>tx("readonly",s=>s.get(k)),set:(k,v)=>tx("readwrite",s=>s.put(v,k))};
 window.loadTribeData=async function(){
  if(new URLSearchParams(location.search).get("preview")==="1"){try{const d=await tribeIDB.get("draft");if(d&&d.__v>=2){d.__preview=true;return d}}catch(e){}}
  return window.TRIBE_DATA||{settings:{},rooms:[],products:[]};
 };
})();
