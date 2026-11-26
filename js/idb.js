/* Shared by the store and the admin: keeps the admin's unpublished draft in this browser. */
(function(){
 const open=()=>new Promise((res,rej)=>{const r=indexedDB.open("tribe-admin",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 const tx=(m,f)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction("kv",m),q=f(t.objectStore("kv"));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
 window.tribeIDB={get:k=>tx("readonly",s=>s.get(k)),set:(k,v)=>tx("readwrite",s=>s.put(v,k))};
 window.loadTribeData=async function(){
  if(!/[?&]live=1/.test(location.search)){try{const d=await tribeIDB.get("draft");if(d&&d.__v>=2){d.__preview=true;return d}}catch(e){}}
  return window.TRIBE_DATA||{settings:{},rooms:[],products:[]};
 };
})();
