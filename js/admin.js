(async()=>{
const $=s=>document.querySelector(s),esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const pub=clone(window.TRIBE_DATA||{settings:{},rooms:[],products:[]});
let data=clone(pub);data.__v=2;data.settings=data.settings||{};data.rooms=data.rooms||[];data.products=data.products||[];
const dataReady=(async()=>{
  try{
    const d=await tribeIDB.get("draft");
    if(d&&d.__v>=2){
      d.settings=d.settings||{};d.rooms=d.rooms||[];d.products=d.products||[];
      data=d;
    }
  }catch(e){}
})();

/* ---------- admin password gate ---------- */
const LOGIN_KEY="tribe-admin-pw-hash";
const DEFAULT_HASH="2a7254de6d6bef45c4841c210f191a5d55e6b0ff4f64ff7673a4f941b6bfc39c";
function sha256Fallback(str){
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const b=new TextEncoder().encode(str),l=b.length,m=new Uint8Array(((l+9+63)>>6)<<6);
  m.set(b);m[l]=0x80;const bits=l*8;
  const dv=new DataView(m.buffer);dv.setUint32(m.length-4,bits>>>0,false);dv.setUint32(m.length-8,Math.floor(bits/0x100000000),false);
  const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64);
  const rr=(v,n)=>(v>>>n)|(v<<(32-n));
  for(let i=0;i<m.length;i+=64){
    for(let t=0;t<16;t++)w[t]=dv.getUint32(i+t*4,false);
    for(let t=16;t<64;t++){const s0=rr(w[t-15],7)^rr(w[t-15],18)^(w[t-15]>>>3),s1=rr(w[t-2],17)^rr(w[t-2],19)^(w[t-2]>>>10);w[t]=(w[t-16]+s0+w[t-7]+s1)>>>0}
    let[a,b0,c,d,e,f,g,h]=H;
    for(let t=0;t<64;t++){const S1=rr(e,6)^rr(e,11)^rr(e,25),ch=(e&f)^((~e)&g),t1=(h+S1+ch+K[t]+w[t])>>>0,S0=rr(a,2)^rr(a,13)^rr(a,22),maj=(a&b0)^(a&c)^(b0&c),t2=(S0+maj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b0;b0=a;a=(t1+t2)>>>0}
    H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b0)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
  }
  return H.map(x=>x.toString(16).padStart(8,"0")).join("");
}
async function sha256(str){
  if(window.crypto&&crypto.subtle){
    const buf=new TextEncoder().encode(str);
    const hb=await crypto.subtle.digest("SHA-256",buf);
    return Array.from(new Uint8Array(hb)).map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  return sha256Fallback(str);
}
async function pwHash(pw,salt){return sha256(pw+"|"+salt);}
const loginEl=$("#login"),loginMsg=$("#loginMsg"),pwInp=$("#pw"),loginBtn=$("#loginBtn"),mainEl=$("#main");
let storedHash=null;
async function loadHash(){
  try{storedHash=localStorage.getItem(LOGIN_KEY)}catch(e){storedHash=null}
  if(!storedHash||!/^[0-9a-f]{64}$/.test(storedHash)){storedHash=DEFAULT_HASH;await saveHash(DEFAULT_HASH)}
}
async function saveHash(h){try{localStorage.setItem(LOGIN_KEY,h)}catch(e){}}
async function unlock(){
  try{
    await dataReady;
    loginEl.hidden=true;
    loginEl.style.display="none";
    mainEl.hidden=false;
    render();
    setTimeout(()=>flush(),100);
  }catch(e){
    console.error("Unlock error:",e);
    loginEl.hidden=false;
    loginEl.style.display="";
    mainEl.hidden=true;
    loginMsg.textContent="Unlock failed: "+e.message;
  }
}
async function tryLogin(){
  const pw=pwInp.value.trim();
  if(!pw){loginMsg.textContent="Enter a password.";return}
  loginMsg.textContent="Checking...";
  try{
    if(!storedHash)await loadHash();
    const h=await pwHash(pw,"tribe");
    if(h===storedHash){
      loginMsg.textContent="";
      await unlock();
    }else{
      loginMsg.textContent="Wrong password.";
      pwInp.value="";
      pwInp.focus();
    }
  }catch(e){
    console.error("Login error:",e);
    loginMsg.textContent="Login error: "+e.message;
  }
}
loginBtn.onclick=()=>tryLogin();
pwInp.onkeydown=e=>{if(e.key==="Enter")tryLogin()};

loadHash().then(()=>pwInp.focus());
const MODELS=[["jacket","Jacket"],["bag","Backpack"],["cap","Cap"],["boot","Hiking boot"],["runner","Trail runner"],["photo","My own photo"]];
const LAYOUTS=[["rail","Hanging rail (jackets, bags)"],["pegs","Pegs (caps)"],["shelf","Shelf (shoes)"]],CAP={rail:8,pegs:8,shelf:9};
const SIZES={jacket:"XS, S, M, L, XL",boot:"40, 41, 42, 43, 44",runner:"40, 41, 42, 43, 44",photo:"",bag:"",cap:""};
let tab="products",filt="all",timer=0;
const state=t=>$("#state").textContent=t;
function save(){state("Saving…");clearTimeout(timer);timer=setTimeout(flush,250)}
async function flush(){try{await tribeIDB.set("draft",data);state("Draft saved on this device")}catch(e){state("Could not save the draft")}}
const slug=s=>(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"item";
const uid=(base,list)=>{let id=slug(base),n=2;while(list.some(x=>x.id==id))id=slug(base)+"-"+n++;return id};
function readImg(file,max,png){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const x=c.getContext("2d");if(!png){x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);res(c.toDataURL(png?"image/png":"image/jpeg",.86))};im.src=r.result};r.readAsDataURL(file)})}
const roomOf=id=>data.rooms.find(r=>r.id==id);
const fmtA=n=>{const c=data.settings.currency||"$";return(c.length>1?c+" ":c)+(+n||0).toLocaleString("en",{maximumFractionDigits:2})};
const parseLL=s=>{const m=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(s)||/(-?\d{1,2}\.\d{3,})\s*[,\s]\s*(-?\d{1,3}\.\d{3,})/.exec(s);return m?{lat:+(+m[1]).toFixed(6),lng:+(+m[2]).toFixed(6)}:null};
function updEx(){const el=$("#dex");if(!el)return;const d=data.settings.delivery||{},pk=+d.perKm;if(!(pk>0)){el.textContent="Delivery is off until you set a price per kilometre.";return}
 const f=k=>{let v=Math.max((+d.baseFee||0)+k*pk,+d.minFee||0);const r=+d.roundTo||0;if(r>0)v=Math.ceil(v/r)*r;return fmtA(Math.round(v*100)/100)};
 el.textContent="Examples: 1 km → "+f(1)+"  ·  5 km → "+f(5)+"  ·  10 km → "+f(10)}

function render(){
 document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.t==tab));
 const m=$("#main");
 if(tab=="rooms"){
  m.innerHTML=`<h2>Rooms</h2><p class="hint">Each room is a wall of your store. The front wall (Store) is automatic and shows your featured products. Turn on “Door store” to add a brown door and a bigger room with every product of that room. It turns on by itself when a wall is full.</p>`+
  data.rooms.map((r,i)=>{const n=data.products.filter(p=>p.room==r.id).length,cap=CAP[r.layout]||8;return `<div class="row" data-i="${i}"><input type="text" data-f="name" value="${esc(r.name)}" aria-label="Room name"><select data-f="layout">${LAYOUTS.map(l=>`<option value="${l[0]}" ${l[0]==r.layout?"selected":""}>${l[1]}</option>`).join("")}</select><input type="color" data-f="tint" value="${esc(r.tint||"#2d6a4f")}" title="Panel colour"><label class="chk" title="Adds a brown door and a bigger room with every product of this room"><input type="checkbox" data-f="dept" ${r.dept?"checked":""}> Door store</label><span class="grow"><small>${n} product${n==1?"":"s"} · wall fits ${cap}${n>cap?" · the rest are in the door store":r.dept?" · all shown in the door store":""}</small></span><button class="btn alt" data-a="up">↑</button><button class="btn alt" data-a="down">↓</button><button class="btn red" data-a="del">Delete</button></div>`}).join("")+
  `<p><button class="btn" id="addroom">+ Add room</button></p><p class="hint">Tip: the store looks best with 4 to 7 rooms.</p>`;
 }else if(tab=="settings"){
  const s=data.settings,d=(s.delivery=s.delivery||{}),ll=(d.lat!==undefined&&d.lat!==""&&d.lng!==undefined&&d.lng!=="")?`https://www.google.com/maps?q=${d.lat},${d.lng}`:"https://www.google.com/maps";
  const fld=(label,k,ph)=>`<div><label>${label}</label><input type="number" min="0" step="any" data-d="${k}" value="${esc(d[k]==null?"":d[k])}" placeholder="${ph||""}"></div>`;
  m.innerHTML=`<h2>Settings</h2>
  <div class="card2"><h3>Orders</h3>
   <label>Store name (used in the WhatsApp message)</label><input type="text" id="sname" value="${esc(s.storeName||"")}" placeholder="Tribe">
   <label>WhatsApp number</label><input type="text" id="wa" value="${esc(s.whatsapp||"")}" placeholder="256700123456"><small class="hint">Country code and digits only. Customers’ orders open WhatsApp to this number.</small>
   <label>Currency (a symbol or a code)</label><input type="text" id="cur" value="${esc(s.currency||"")}" placeholder="$ or UGX"></div>
  <div class="card2"><h3>Delivery</h3><p class="hint">Customers share their location, and the fee is worked out from your store to them, by road when possible. Leave the price per kilometre empty to turn delivery pricing off.</p>
   <label>Your store location</label><div class="two"><input type="text" data-d="lat" placeholder="Latitude, e.g. 0.3476" value="${esc(d.lat==null?"":d.lat)}"><input type="text" data-d="lng" placeholder="Longitude, e.g. 32.5825" value="${esc(d.lng==null?"":d.lng)}"></div>
   <div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn alt" id="here">Use my current location</button><a class="btn alt" target="_blank" rel="noopener" href="${ll}">Check it on Google Maps</a></div>
   <label>Or paste a Google Maps link (it must show the coordinates)</label><input type="text" id="gml" placeholder="https://www.google.com/maps/@0.3476,32.5825,17z">
   <div class="two">${fld("Price per kilometre","perKm","e.g. 1500")}${fld("Base fee (added to every delivery)","baseFee","0")}</div>
   <div class="two">${fld("Minimum fee","minFee","0")}${fld("Free delivery when the order is above","freeOver","leave empty for never")}</div>
   <div class="two">${fld("Maximum distance (km)","maxKm","leave empty for no limit")}${fld("Round the fee up to the nearest","roundTo","e.g. 500")}</div>
   ${fld("Road factor","roadFactor","1.3")}<small class="hint">Only used if the road distance can’t be measured online. A straight line is multiplied by this. 1.3 is a good guess.</small>
   <p id="dex" class="hint" style="margin-top:12px;font-weight:600"></p></div>`;updEx();
 }else if(tab=="publish"){
  m.innerHTML=`<h2>Publish</h2><p class="hint">Your changes are saved as a draft on this device. Follow these steps to put them live.</p>
  <ol><li><button class="btn alt" id="prev">Preview the store with my changes</button></li>
  <li><button class="btn" id="dl">Download update (.zip)</button></li>
  <li>Unzip it into your website folder so the <code>data</code> folder is replaced, then upload the folder again (for example by dropping it on Netlify).</li></ol>
  <p><button class="btn red" id="reset">Discard my draft and go back to the published version</button></p>`;
 }else{
  const list=data.products.filter(p=>filt=="all"||p.room==filt);
  m.innerHTML=`<h2>Products</h2><p class="hint">Click a product to edit it.</p><div class="row"><select id="filt"><option value="all">All rooms</option>${data.rooms.map(r=>`<option value="${esc(r.id)}" ${filt==r.id?"selected":""}>${esc(r.name)}</option>`).join("")}</select><span class="grow"></span><button class="btn" id="addp">+ Add product</button></div>
  <div class="grid">${list.map(p=>`<button class="pc" data-id="${esc(p.id)}"><div class="th">${p.image?`<img src="${esc(p.image)}" alt="">`:(p.gallery&&p.gallery[0]?`<img src="${esc(p.gallery[0])}" alt="">`:`<div class="sw" style="background:${esc(p.colour||"#ccc")}"></div>`)}</div><b>${esc(p.name)}</b><small>${fmtA(p.price)} · ${esc((roomOf(p.room)||{}).name||"No room")}</small></button>`).join("")||"<p class='hint'>No products here yet.</p>"}</div>`;
 }
}

function editor(id){
 const isNew=id=="new";if(isNew&&!data.rooms.length){alert("Add a room first.");tab="rooms";render();return}
 const room0=filt!="all"?filt:data.rooms[0].id,lay0=(roomOf(room0)||{}).layout,m0=lay0=="shelf"?"boot":lay0=="pegs"?"cap":"jacket",
  T0={depth:.5,puff:.5,bump:.3,tol:30,soft:1,source:"",glb:""};
 const p=isNew?{...T0,id:"",room:room0,name:"",price:0,colourName:"",colour:"#4f86c6",label:"",model:"photo",sizes:(SIZES[m0]||"").split(", ").filter(Boolean),image:"",gallery:[],desc:"",details:[],featured:true}:{...T0,...clone(data.products.find(x=>x.id==id))};
 const S=$("#sheet");let srcCv=null,cutCv=null,pr=null,ut=0,step=1;
 const STEPS=[[1,"1. Photo & 3D"],[2,"2. Name & Room"],[3,"3. Colour & Sizes"],[4,"4. Extra Views"],[5,"5. Save"]];
 const canvasFrom=u=>new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(Photo3D.fit(im,900));im.onerror=rej;im.src=u});
 const process=()=>{if(!srcCv)return;cutCv=Photo3D.cutout(srcCv,{tol:p.tol,soft:p.soft,key:p.key});p.ox=cutCv.ox;p.oy=cutCv.oy;p.image=cutCv.toDataURL("image/png")};
 const show2d=()=>{const c=$("#pv2");if(!c||!cutCv)return;const k=Math.min(1,(c.parentElement.clientWidth-12)/cutCv.width,228/cutCv.height);c.width=Math.max(1,cutCv.width*k);c.height=Math.max(1,cutCv.height*k);c.getContext("2d").drawImage(cutCv,0,0,c.width,c.height)};
 const stopPrev=()=>{if(pr){pr.on=false;try{pr.rd.dispose()}catch(e){}pr=null}};
 function rebuild(){if(!pr)return;while(pr.holder.children.length)pr.holder.remove(pr.holder.children[0]);
  const add=n=>{Photo3D.place(THREE,n,false);const b=new THREE.Box3().setFromObject(n);n.position.y-=(b.max.y+b.min.y)/2;pr.holder.add(n)};
  if(p.glb)Photo3D.glb(THREE,p.glb,add,()=>{});else if(cutCv)add(Photo3D.mesh(THREE,cutCv,{depth:p.depth,puff:p.puff,bump:p.bump}))}
 function initPrev(){stopPrev();const c=$("#pv3");if(!c||!window.THREE)return;
  const rd=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true}),w=c.clientWidth||300,h=c.clientHeight||240;rd.setPixelRatio(Math.min(devicePixelRatio,2));rd.setSize(w,h,false);
  const sc=new THREE.Scene(),cm=new THREE.PerspectiveCamera(32,w/h,.1,20);cm.position.set(0,0,3.8);sc.add(new THREE.HemisphereLight(0xffffff,0x9aa0ad,.95));const dl=new THREE.DirectionalLight(0xffffff,.5);dl.position.set(1,2,3);sc.add(dl);
  const holder=new THREE.Group();sc.add(holder);pr={rd,holder,on:true,rot:.5,drag:false,lx:0};
  c.onpointerdown=e=>{pr.drag=true;pr.lx=e.clientX;c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(pr&&pr.drag){pr.rot+=(e.clientX-pr.lx)*.01;pr.lx=e.clientX}};c.onpointerup=()=>{if(pr)pr.drag=false};
  const loop=()=>{if(!pr||!pr.on||!c.isConnected)return;if(!pr.drag)pr.rot+=.008;holder.rotation.y=pr.rot;rd.render(sc,cm);requestAnimationFrame(loop)};requestAnimationFrame(loop);rebuild()}
 const sl=(label,k,min,max,stepVal)=>`<label>${label}</label><input type="range" data-s="${k}" min="${min}" max="${max}" step="${stepVal}" value="${p[k]}">`;
 const saveProduct=()=>{
  if(!p.name.trim()){alert("Please give the product a name first.");step=2;draw();return false}
  if(isNew){p.id=uid(p.name,data.products);data.products.push(p)}else{const i=data.products.findIndex(x=>x.id==id);data.products[i]=p}
  return true;
 };
 const draw=()=>{
  const nav=`<div class="steps">${STEPS.map(s=>`<button type="button" data-st="${s[0]}" class="${step==s[0]?"on":step>s[0]?"done":""}">${s[1]}</button>`).join("")}</div>`;
  let body="";
  if(step==1){
   body=`<p class="wprompt">Step 1: How should this product look in 3D?</p>
   <div class="modecards">
    <button type="button" data-a="modephoto" class="${p.model=="photo"?"on":""}"><b>Use my product photo (Recommended)</b><small>Upload a photo and we’ll turn it into a 3D item automatically.</small></button>
    <button type="button" data-a="modetpl" class="${p.model!="photo"?"on":""}"><b>Use a built-in 3D shape</b><small>Pick a jacket, backpack, cap, or shoe template.</small></button>
   </div>
   ${p.model=="photo"?`<div class="tool">
    <label style="margin-top:0">Choose your main product photo</label>
    <input type="file" id="fphoto" accept="image/*">
    <div class="two pvs"><div class="pvbox"><canvas id="pv2"></canvas><small>${p.image?"Cut-out. Click any leftover background to remove it.":"Your cut-out will appear here."}</small></div><div class="pvbox"><canvas id="pv3"></canvas><small>Live 3D preview. Drag to turn it.</small></div></div>
    ${sl("Background removal","tol",0,100,1)}${sl("Edge softness","soft",0,4,1)}${sl("Thickness","depth",0,1,.01)}${sl("Roundness","puff",0,1,.01)}${sl("Fabric relief from photo","bump",0,1,.01)}
    <div class="acts" style="margin-top:8px"><button type="button" class="btn alt" data-a="auto">Reset background removal</button></div>
    <label>Or upload a ready-made 3D model (.glb)</label><input type="file" id="fglb" accept=".glb">${p.glb?`<div style="margin-top:6px"><small>3D model added.</small> <button type="button" class="btn red" data-a="rmglb">Remove model</button></div>`:""}
   </div>`:`<label>Choose a 3D shape template</label><select data-k="model">${MODELS.filter(m=>m[0]!="photo").map(m=>`<option value="${m[0]}" ${m[0]==p.model?"selected":""}>${m[1]}</option>`).join("")}</select><p class="hint" style="margin-top:8px">Tip: You can switch to “Use my product photo” anytime if you get real product photos.</p>`}`;
  }else if(step==2){
   body=`<p class="wprompt">Step 2: What is it called, how much is it, and which room?</p>
   <label>Product name *</label><input type="text" data-k="name" value="${esc(p.name)}" placeholder="e.g. Stripe Sleeve Crewneck">
   <div class="two"><div><label>Price (${esc(data.settings.currency||"$")})</label><input type="number" min="0" step="0.01" data-k="price" value="${esc(p.price)}"></div>
   <div><label>Room</label><div style="display:flex;gap:6px"><select data-k="room">${data.rooms.map(r=>`<option value="${esc(r.id)}" ${r.id==p.room?"selected":""}>${esc(r.name)}</option>`).join("")}</select><button type="button" class="btn alt" data-a="quickroom" title="Create a new room">+</button></div></div></div>
   <label>Short label (shown above the name, optional)</label><input type="text" data-k="label" value="${esc(p.label)}" placeholder="e.g. Men’s crewneck">
   <label style="margin-top:14px"><input type="checkbox" data-k="featured" ${p.featured?"checked":""}> Feature on the front Store wall</label>`;
  }else if(step==3){
   body=`<p class="wprompt">Step 3: What colour and sizes does it come in?</p>
   <div class="two"><div><label>Colour name</label><input type="text" data-k="colourName" value="${esc(p.colourName)}" placeholder="e.g. Black"></div>
   <div><label>Colour swatch</label><input type="color" data-k="colour" value="${esc(p.colour||"#4f86c6")}"></div></div>
   <label>Sizes (tap a preset or type your own, separated by commas)</label>
   <div class="presets">
    <button type="button" data-sz="XS, S, M, L, XL">Clothing (XS–XL)</button>
    <button type="button" data-sz="S, M, L, XL">S–XL</button>
    <button type="button" data-sz="40, 41, 42, 43, 44">Shoes (40–44)</button>
    <button type="button" data-sz="">One size / None</button>
   </div>
   <input type="text" data-k="sizes" value="${esc((p.sizes||[]).join(", "))}" placeholder="Leave empty if no sizes">`;
  }else if(step==4){
   body=`<p class="wprompt">Step 4: Add extra photos & details (optional)</p>
   <label>Extra photos for “More views” (model shots, back, side — several allowed)</label>
   <input type="file" id="fgal" accept="image/*" multiple>
   <div class="thumbs">${(p.gallery||[]).map((u,i)=>`<div><img src="${esc(u)}" alt=""><button type="button" data-a="rmg" data-i="${i}" title="Remove">×</button></div>`).join("")}</div>
   <label>Description</label><textarea rows="3" data-k="desc" placeholder="Describe the fit, fabric, or feel...">${esc(p.desc)}</textarea>
   <label>Key details (one bullet per line)</label><textarea rows="3" data-k="details" placeholder="Soft cotton blend&#10;Relaxed fit">${esc((p.details||[]).join("\n"))}</textarea>`;
  }else{
   const rm=(roomOf(p.room)||{}).name||"No room";
   body=`<p class="wprompt">Step 5: Review & save to your 3D store</p>
   <div class="summary">
    <div><b>${esc(p.name||"Untitled product")}</b> ${p.label?`<small>(${esc(p.label)})</small>`:""}</div>
    <div>Price: <b>${fmtA(p.price)}</b> · Room: <b>${esc(rm)}</b></div>
    <div>Colour: <b>${esc(p.colourName||"Not set")}</b> · Sizes: <b>${(p.sizes&&p.sizes.length)?esc(p.sizes.join(", ")):"None"}</b></div>
    <div>3D look: <b>${p.glb?"Custom .glb model":p.image?"3D formed from photo":"Template ("+esc(p.model)+")"}</b> · Extra photos: <b>${(p.gallery||[]).length}</b></div>
   </div>
   ${p.model=="photo"&&p.image?`<div class="pvbox" style="min-height:200px"><canvas id="pv3"></canvas><small>Live 3D preview. Drag to turn it.</small></div>`:""}`;
  }
  const foot=`<div class="acts">
   <span>${isNew?"":`<button type="button" class="btn red" data-a="delp">Delete</button>`} <button type="button" class="btn alt" data-a="cancel">Cancel</button></span>
   <span>${step>1?`<button type="button" class="btn alt" data-a="prevst">← Back</button> `:""}${step<5?`<button type="button" class="btn" data-a="nextst">Next →</button>`:`<button type="button" class="btn alt" data-a="savep">Save</button> <button type="button" class="btn" data-a="saveopen">Save & Open in 3D Store ↗</button>`}</span>
  </div>`;
  S.innerHTML=`<h2>${isNew?"Add new product":"Edit product"}</h2>${nav}${body}${foot}`;
  if(p.model=="photo"&&(step==1||step==5)){if(step==1)show2d();initPrev();const c=$("#pv2");if(c)c.onclick=e=>{if(!srcCv||!cutCv)return;const r=c.getBoundingClientRect(),sx=Math.round((p.ox||0)+(e.clientX-r.left)/r.width*cutCv.width),sy=Math.round((p.oy||0)+(e.clientY-r.top)/r.height*cutCv.height),d=srcCv.getContext("2d").getImageData(Math.max(0,Math.min(srcCv.width-1,sx)),Math.max(0,Math.min(srcCv.height-1,sy)),1,1).data;p.key=[d[0],d[1],d[2]];process();show2d();rebuild()}}else stopPrev();
 };
 const close=()=>{stopPrev();$("#modal").hidden=true};
 $("#modal").hidden=false;draw();
 (async()=>{try{if(p.source)srcCv=await canvasFrom(p.source);if(p.image)cutCv=await canvasFrom(p.image);if(p.model=="photo"&&(step==1||step==5)){show2d();rebuild()}}catch(e){}})();
 const upd=k=>{clearTimeout(ut);ut=setTimeout(()=>{if(k=="tol"||k=="soft"){process();show2d()}rebuild()},120)};
 S.oninput=e=>{const t=e.target,s=t.dataset.s;if(s){p[s]=parseFloat(t.value);upd(s);return}
  const k=t.dataset.k;if(!k)return;let v=t.type=="checkbox"?t.checked:t.value;
  if(k=="sizes")v=v.split(",").map(x=>x.trim()).filter(Boolean);if(k=="details")v=v.split("\n").map(x=>x.trim()).filter(Boolean);if(k=="price")v=parseFloat(v)||0;p[k]=v};
 S.onchange=async e=>{const t=e.target,k=t.dataset.k;
  if(k=="model"){if(!p.sizes.length||Object.values(SIZES).includes(p.sizes.join(", ")))p.sizes=(SIZES[p.model]||"").split(", ").filter(Boolean);draw()}
  if(t.id=="fphoto"&&t.files[0]){try{p.source=await readImg(t.files[0],900,true);srcCv=await canvasFrom(p.source);p.key=null;p.glb="";process();draw()}catch(err){alert("That picture could not be read.")}}
  if(t.id=="fglb"&&t.files[0]){const f=t.files[0];if(f.size>12e6){alert("That model is bigger than 12 MB. Please use a smaller one.");return}
   p.glb=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)});draw()}
  if(t.id=="fgal"){for(const f of t.files)p.gallery.push(await readImg(f,1200,false));draw()}};
 S.onclick=async e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.st){step=+b.dataset.st;draw();return}
  if(b.dataset.sz!==undefined){p.sizes=b.dataset.sz?b.dataset.sz.split(", "):[];draw();return}
  const a=b.dataset.a;
  if(a=="cancel")close();
  else if(a=="prevst"){step=Math.max(1,step-1);draw()}
  else if(a=="nextst"){if(step==2&&!p.name.trim()){alert("Please enter a product name before continuing.");return}step=Math.min(5,step+1);draw()}
  else if(a=="modephoto"){p.model="photo";draw()}
  else if(a=="modetpl"){if(p.model=="photo")p.model=m0;draw()}
  else if(a=="quickroom"){const nm=prompt("New room name:");if(nm&&nm.trim()){const rid=uid(nm.trim(),data.rooms);data.rooms.push({id:rid,name:nm.trim(),layout:"rail",tint:"#2d6a4f"});p.room=rid;save();draw()}}
  else if(a=="auto"){p.key=null;p.tol=30;p.soft=1;process();draw()}
  else if(a=="rmglb"){p.glb="";draw()}else if(a=="rmg"){p.gallery.splice(+b.dataset.i,1);draw()}
  else if(a=="delp"){if(confirm("Delete this product?")){data.products=data.products.filter(x=>x.id!=id);close();save();render()}}
  else if(a=="savep"){if(!saveProduct())return;close();await flush();render()}
  else if(a=="saveopen"){if(!saveProduct())return;close();await flush();render();window.open("index.html","_blank")}};
}

async function exportZip(){
 const z=new JSZip(),out=clone(data);let n=0;
 const put=(u,h)=>{const m=/^data:image\/(\w+);base64,(.*)$/.exec(u||"");if(!m)return u;const name=`data/img/${h}-${++n}.${m[1]=="jpeg"?"jpg":m[1]}`;z.file(name,m[2],{base64:true});return name};
 const putGlb=(u,h)=>{const m=/^data:[^;]*;base64,(.*)$/.exec(u||"");if(!m)return u;const name=`data/models/${h}-${++n}.glb`;z.file(name,m[1],{base64:true});return name};
 out.products.forEach(p=>{if(p.image)p.image=put(p.image,p.id+"-3d");p.gallery=(p.gallery||[]).map(u=>put(u,p.id+"-view"));if(p.glb)p.glb=putGlb(p.glb,p.id);
  ["source","tol","soft","key","ox","oy"].forEach(k=>delete p[k])});
 delete out.__preview;
 z.file("data/store.js","window.TRIBE_DATA="+JSON.stringify(out,null,1)+";\n");
 const blob=await z.generateAsync({type:"blob"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="tribe-store-update.zip";document.body.appendChild(a);a.click();a.remove();
}

$("#tabs").onclick=e=>{const b=e.target.closest("button");if(b){tab=b.dataset.t;render()}};
$("#modal").onclick=e=>{if(e.target.id=="modal")$("#modal").hidden=true};
$("#main").onclick=async e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.id=="addp")editor("new");else if(b.classList.contains("pc"))editor(b.dataset.id);
 else if(b.id=="addroom"){const name="New room";data.rooms.push({id:uid(name,data.rooms),name,layout:"rail",tint:"#2d6a4f"});save();render()}
 else if(b.dataset.a&&b.closest("[data-i]")){const i=+b.closest("[data-i]").dataset.i,r=data.rooms[i],a=b.dataset.a;
  if(a=="up"&&i>0)[data.rooms[i-1],data.rooms[i]]=[data.rooms[i],data.rooms[i-1]];
  else if(a=="down"&&i<data.rooms.length-1)[data.rooms[i+1],data.rooms[i]]=[data.rooms[i],data.rooms[i+1]];
  else if(a=="del"){if(data.products.some(p=>p.room==r.id)){alert("Move or delete this room’s products first.");return}if(confirm("Delete this room?"))data.rooms.splice(i,1);else return}
  save();render()}
 else if(b.id=="here"){if(!navigator.geolocation){alert("This browser can’t share your location. Type the coordinates or paste a Google Maps link.");return}
  navigator.geolocation.getCurrentPosition(p=>{const s=data.settings;s.delivery=s.delivery||{};s.delivery.lat=+p.coords.latitude.toFixed(6);s.delivery.lng=+p.coords.longitude.toFixed(6);save();render()},()=>alert("Could not get your location. Type the coordinates or paste a Google Maps link instead."),{enableHighAccuracy:true,timeout:15000})}
 else if(b.id=="prev"){await flush();window.open("index.html?preview=1","_blank")}
 else if(b.id=="dl"){await flush();exportZip()}
 else if(b.id=="reset"){if(confirm("Discard all unpublished changes?")){data=clone(pub);await flush();render()}}
};
$("#main").oninput=e=>{const t=e.target,s=data.settings;
 if(t.id=="wa"){s.whatsapp=t.value.replace(/\D/g,"");save()}
 else if(t.id=="sname"){s.storeName=t.value;save()}
 else if(t.id=="cur"){s.currency=t.value.trim();save();updEx()}
 else if(t.dataset.d){(s.delivery=s.delivery||{})[t.dataset.d]=t.value;save();updEx()}
 else if(t.id=="gml"){const l=parseLL(t.value);if(l){s.delivery=s.delivery||{};s.delivery.lat=l.lat;s.delivery.lng=l.lng;save();render()}}
 else if(t.dataset.f){const i=+t.closest("[data-i]").dataset.i;data.rooms[i][t.dataset.f]=t.type=="checkbox"?t.checked:t.value;save();if(t.type=="checkbox")render()}};
$("#main").onchange=e=>{const t=e.target;if(t.id=="filt"){filt=t.value;render()}else if(t.dataset.f=="layout")render()};
state("Sign in to edit");
})();
