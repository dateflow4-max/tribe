if(!window.THREE||!document.createElement("canvas").getContext("webgl")){document.body.classList.add("nogl");throw new Error("WebGL is not available")}
(async()=>{
let DATA, SET;
try {
  // Try remote first (unless previewing a local draft), then fall back to local
  const isPreview = /[?&]preview=1/.test(location.search);
  const remoteData = (!isPreview && window.loadTribeRemote) ? await window.loadTribeRemote() : null;
  const validRemote = remoteData && Array.isArray(remoteData.rooms) && Array.isArray(remoteData.products) ? remoteData : null;
  DATA = validRemote || await loadTribeData();
  SET = DATA ? (DATA.settings || {}) : {};
  
  if (!DATA || !DATA.rooms || !DATA.products) {
    throw new Error("Store data is incomplete or missing");
  }
} catch (e) {
  console.error("Failed to load store data:", e);
  const errorHTML = '<div style="position:fixed;inset:0;display:grid;place-content:center;background:#fff;color:#111;font:16px system-ui,sans-serif;text-align:center;padding:20px;z-index:9999"><div><h2 style="color:#b42318;margin:0 0 12px">Store could not load</h2><p style="margin:0 0 8px">There was a problem loading the store data.</p><p style="margin:0;font-size:14px;color:#666">' + (e.message || 'Unknown error') + '</p><p style="margin:16px 0 0"><button onclick="location.reload()" style="padding:10px 20px;background:#0f6b43;color:#fff;border:none;border-radius:6px;font:inherit;cursor:pointer">Retry</button></p></div></div>';
  document.body.innerHTML = errorHTML;
  throw e;
}

console.log("Building 3D store...");

const $=s=>document.querySelector(s),T3=THREE,still=matchMedia("(prefers-reduced-motion:reduce)").matches,dark=matchMedia("(prefers-color-scheme:dark)").matches;
const sh=(h,f)=>"#"+h.slice(1).match(/../g).map(x=>Math.min(255,Math.round(parseInt(x,16)*f)).toString(16).padStart(2,"0")).join("");
const tn=h=>dark?sh(h,.4):h,M=(c,r=.85)=>new T3.MeshStandardMaterial({color:c,roughness:r,metalness:0});
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const ALL_ROOMS=(DATA.rooms||[]).map(r=>[r.id,r.name,r.tint||"#eef5f0",r.layout||"rail",!!r.dept]);
const D={};ALL_ROOMS.forEach(r=>D[r[0]]=[]);
(DATA.products||[]).forEach(p=>{if(D[p.room])D[p.room].push({id:p.id,cat:p.room,n:p.name||"Untitled",p:+p.price||0,cn:p.colourName||"",c:/^#[0-9a-f]{6}$/i.test(p.colour||"")?p.colour:"#4f86c6",l:p.label||"",m:p.model||"jacket",sz:p.sizes||[],img:p.image||"",gallery:p.gallery||[],desc:p.desc||"",details:p.details||[],feat:!!p.featured,depth:p.depth,puff:p.puff,bump:p.bump,tol:p.tol,soft:p.soft,glb:p.glb||""})});
const allP=[].concat(...Object.values(D)),hangy=allP.filter(x=>x.m!="boot"&&x.m!="runner"),feat=hangy.filter(x=>x.feat);
const STORE=(feat.length?feat:hangy.filter((x,i,a)=>a.findIndex(y=>y.cat==x.cat)==i)).slice(0,5);
const CAPS={rail:8,pegs:8,shelf:9},DEPTS=ALL_ROOMS.filter(r=>r[4]||(D[r[0]]||[]).length>(CAPS[r[3]]||8));
const EXTRA_ROOMS=ALL_ROOMS.slice(3);
const NEED_DOORS=ALL_ROOMS.length>4||DEPTS.length>0;
const MAIN_ROOMS=[["store","Store","#245b43","home"]].concat(NEED_DOORS?ALL_ROOMS.slice(0,3):ALL_ROOMS);
if(NEED_DOORS)MAIN_ROOMS.push(["rooms-door","Rooms","#6b4a2f","doors"]);
const ROOMS=MAIN_ROOMS;

/* ---------- painted 3D products: fabric textures on curved surfaces ---------- */
const cvs=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
const ex=(s,d,b,m)=>new T3.Mesh(new T3.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:8}),m);
function part(g,geo,m,x,y,z,rz=0){const o=new T3.Mesh(geo,m);o.position.set(x,y,z);o.rotation.z=rz;g.add(o);return o}
function pts(cm,n=8){const o=[];let a=0,b=0;cm.forEach(c=>{if(c[0]=="Q"){for(let i=1;i<=n;i++){const t=i/n,u=1-t;o.push([u*u*a+2*u*t*c[1]+t*t*c[3],u*u*b+2*u*t*c[2]+t*t*c[4]])}a=c[3];b=c[4]}else{o.push([c[1],c[2]]);a=c[1];b=c[2]}});return o}
function grain(x,W,H,n){for(let i=0;i<n;i++){x.fillStyle=Math.random()<.5?"rgba(255,255,255,.07)":"rgba(0,0,0,.07)";x.fillRect(Math.random()*W,Math.random()*H,.7,.7)}}
const ln=(x,a,b,c,d,col,w,dash)=>{x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.strokeStyle=col;x.lineWidth=w;x.setLineDash(dash||[]);x.stroke();x.setLineDash([])};
function grad(x,c,W,H){const g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,sh(c,1.14));g.addColorStop(.5,c);g.addColorStop(1,sh(c,.66));x.fillStyle=g;x.fillRect(0,0,W,H)}
function box(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();x.fill()}
function patch(x,px,py,w){x.fillStyle="rgba(255,255,255,.9)";x.fillRect(px,py,w,w*.38);x.fillStyle="#15171c";x.font="italic 800 "+w*.26+"px Archivo,Arial";x.textAlign="center";x.fillText("TRIBE",px+w/2,py+w*.27)}
const JK=pts([["M",30,22],["Q",28,0,50,0],["Q",72,0,70,22],["L",80,28],["L",88,104],["L",76,106],["L",72,58],["L",72,124],["L",28,124],["L",28,58],["L",24,106],["L",12,104],["L",20,28]]);
const BG=pts([["M",40,14],["Q",40,2,50,2],["Q",60,2,60,14],["L",62,14],["Q",82,14,82,36],["L",82,100],["Q",82,122,60,122],["L",40,122],["Q",18,122,18,100],["L",18,36],["Q",18,14,38,14]]);
const SH={1:[[24,10],[52,8],[58,36],[88,42],[108,56],[108,68],[14,68],[14,10]],0:[[14,38],[40,32],[56,38],[88,42],[108,56],[108,68],[14,68]]};
function pJacket(x,c){const d=sh(c,.5);grad(x,c,100,130);
 x.fillStyle=sh(c,.78);x.beginPath();x.ellipse(50,16,20,17,0,0,7);x.fill();
 const h=x.createRadialGradient(50,20,2,50,20,15);h.addColorStop(0,"#0b0c0f");h.addColorStop(1,sh(c,.45));x.fillStyle=h;x.beginPath();x.ellipse(50,21,13,10,0,0,7);x.fill();
 ln(x,50,28,50,124,d,1.4);ln(x,50,28,50,124,"rgba(255,255,255,.3)",.7,[.9,1.1]);
 ln(x,61,48,61,66,d,1.2);ln(x,35,92,37,110,d,1.1);ln(x,65,92,63,110,d,1.1);
 ln(x,24,32,28,58,"rgba(0,0,0,.2)",.8);ln(x,76,32,72,58,"rgba(0,0,0,.2)",.8);
 ln(x,13,101,25,103,"rgba(0,0,0,.3)",3);ln(x,87,101,75,103,"rgba(0,0,0,.3)",3);ln(x,29,119,71,119,"rgba(0,0,0,.22)",1);
 patch(x,33,46,11);x.lineWidth=.8;
 [[30,70,40,76,48,72],[56,84,66,90,70,84],[16,60,18,70,15,82]].forEach(w=>{x.beginPath();x.moveTo(w[0],w[1]);x.quadraticCurveTo(w[2],w[3],w[4],w[5]);x.strokeStyle="rgba(0,0,0,.12)";x.stroke()});
 grain(x,100,130,6000)}
function pBag(x,c){const d=sh(c,.62);grad(x,c,100,130);x.fillStyle=d;x.fillRect(0,0,100,15);
 x.fillStyle=sh(c,.8);box(x,18,72,11,38,5);box(x,71,72,11,38,5);x.fillStyle=d;box(x,28,68,44,42,8);
 ln(x,31,76,69,76,"rgba(0,0,0,.4)",1.2);ln(x,31,76,69,76,"rgba(255,255,255,.35)",.6,[.9,1.1]);
 x.fillStyle="rgba(0,0,0,.3)";x.fillRect(18,40,64,5);x.fillStyle="#cfd3d9";x.fillRect(47,37,6,11);
 x.beginPath();x.moveTo(26,30);x.quadraticCurveTo(50,22,74,30);x.strokeStyle="rgba(0,0,0,.35)";x.lineWidth=1.2;x.stroke();
 patch(x,40,52,20);grain(x,100,130,6000)}
function cutout(P,W,H,k,paint,c){const S=5,cn=cvs(W*S,H*S),x=cn.getContext("2d");x.scale(S,S);
 const tr=()=>{x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()};
 tr();x.save();x.clip();paint(x,c);tr();x.lineWidth=7;x.strokeStyle="rgba(0,0,0,.3)";x.stroke();x.restore();
 const t=new T3.CanvasTexture(cn);t.anisotropy=4;
 const g=new T3.PlaneGeometry(W*k,H*k,26,34),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const X=p.getX(i)/(W*k)+.5,Y=.5-p.getY(i)/(H*k),b=Math.max(0,1-Math.pow((X-.5)*2,2));p.setZ(i,.1*b*Math.min(1,Y*3)+.012*b*Math.sin(Y*20+X*6))}
 g.computeVertexNormals();
 const m=new T3.Mesh(g,new T3.MeshStandardMaterial({map:t,alphaTest:.5,side:T3.DoubleSide,roughness:.92,metalness:0}));m.position.y=-H*k/2-.1;return m}
function jacket(c){const g=new T3.Group();g.add(cutout(JK,100,130,.0105,pJacket,c));part(g,new T3.TorusGeometry(.05,.012,8,16,4.4),M("#9b7650",.6),0,-.055,0);return g}
function bag(c){const g=new T3.Group();g.add(cutout(BG,100,130,.0095,pBag,c));part(g,new T3.CylinderGeometry(.008,.008,.12,6),M("#888"),0,-.06,0);return g}
function cap(c){const g=new T3.Group(),d=M(sh(c,.7)),cn=cvs(512,256),x=cn.getContext("2d");x.fillStyle=c;x.fillRect(0,0,512,256);
 for(let k=0;k<6;k++){x.fillStyle="rgba(0,0,0,.25)";x.fillRect(k*512/6-1.5,0,3,256)}patch(x,100,92,56);grain(x,512,256,5000);
 part(g,new T3.SphereGeometry(.4,32,16,0,Math.PI*2,0,Math.PI/2),new T3.MeshStandardMaterial({map:new T3.CanvasTexture(cn),roughness:.9}),0,-.75,0).scale.set(1,.9,1.05);
 const s=new T3.Shape();s.absellipse(0,0,.34,.4,0,Math.PI,false);
 part(g,new T3.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false}),d,0,-.74,.3).rotation.x=Math.PI/2+.28;
 part(g,new T3.SphereGeometry(.04,10,8),d,0,-.39,0);part(g,new T3.CylinderGeometry(.01,.01,.39,6),M("#888"),0,-.195,0);return g}
function shoe(c,k){const S=5,cn=cvs(120*S,84*S),x=cn.getContext("2d"),P=SH[k];x.scale(S,S);
 x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.save();x.clip();grad(x,c,120,84);
 x.fillStyle="rgba(0,0,0,.18)";x.fillRect(85,30,30,40);x.fillStyle="rgba(255,255,255,.88)";x.fillRect(10,60,104,8);
 x.beginPath();x.moveTo(28,54);x.quadraticCurveTo(62,44,100,57);x.strokeStyle="rgba(255,255,255,.55)";x.lineWidth=2.4;x.stroke();
 for(let i=0;i<5;i++){const y=(k?14:31)+i*(k?4.6:1.8),a=44+i*(k?1.4:2.6);ln(x,a,y,a+10,y+.5,"rgba(255,255,255,.85)",1.5)}
 grain(x,120,84,4000);x.restore();
 const t=new T3.CanvasTexture(cn);t.repeat.set(.5,60/84);t.offset.set(.5,16/84);
 const g=new T3.Group(),u=ex(new T3.Shape(P.map(p=>new T3.Vector2((p[0]-60)/60,(68-p[1])/60))),.4,.05,[new T3.MeshStandardMaterial({map:t,roughness:.8}),M(sh(c,.75),.8)]);
 u.position.z=-.2;g.add(u);part(g,new T3.BoxGeometry(1.75,.13,.55),M("#1b1d22",.6),0,-.01,0);g.position.y=.04;const w=new T3.Group();w.add(g);return w}
function photo(it,hg){const g=new T3.Group(),fb=()=>{while(g.children.length)g.remove(g.children[0]);g.add(hg?jacket(it.c):shoe(it.c,1))},
 done=n=>{Photo3D.place(T3,n,hg);g.add(n);if(hg)part(g,new T3.TorusGeometry(.05,.012,8,16,4.4),M("#9b7650",.6),0,-.055,0);if(g.userData.o)g.traverse(ch=>ch.userData.o=g.userData.o)};
 if(it.glb){Photo3D.glb(T3,it.glb,done,fb);return g}
 if(!it.img){fb();return g}
 const im=new Image();im.onload=()=>{try{done(Photo3D.mesh(T3,Photo3D.fit(im,720),{depth:it.depth,puff:it.puff,bump:it.bump,tol:it.tol,soft:it.soft}))}catch(e){fb()}};im.onerror=fb;im.src=it.img;return g}
function model(it,hg){let m,s=1;const t=it.m;
 if(t=="photo"||it.glb||it.img)m=photo(it,hg);else if(t=="bag")m=bag(it.c);else if(t=="cap"){m=cap(it.c);s=1.35}else if(t=="boot"||t=="runner"){m=shoe(it.c,t=="boot"?1:0);s=.6}else m=jacket(it.c);
 m.scale.setScalar(s);const up={jacket:1.45,bag:1.28,cap:1.05}[t];if(!hg&&up)m.position.y=up;if(hg&&(t=="boot"||t=="runner"))m.position.y=-.75;
 const g=new T3.Group();g.add(m);return g}

/* ---------- scene: a five-walled room ---------- */
const cv=$("#c"),rd=new T3.WebGLRenderer({canvas:cv,antialias:true}),scene=new T3.Scene(),cam=new T3.PerspectiveCamera(48,1,.1,60);
rd.setPixelRatio(Math.min(devicePixelRatio,2));cam.rotation.order="YXZ";
scene.background=new T3.Color(dark?"#14221d":"#dcebe3");
scene.add(new T3.HemisphereLight(0xffffff,0x9aa0ad,.9));
const key=new T3.DirectionalLight(0xffffff,.45);key.position.set(2,4,3);cam.add(key);scene.add(cam);
const N=Math.max(5,ROOMS.length),maxHang=Math.max(5,...ROOMS.map(r=>Math.min(8,(r[3]=='home'?STORE:(D[r[0]]||[])).length))),W=Math.max(6.4,(maxHang-1)*1.1+1.5),R=W/(2*Math.tan(Math.PI/N)),CD=Math.max(4.4,W*.72);
const rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
const outdoor=(()=>{const c=cvs(2048,512),x=c.getContext("2d"),g=x.createLinearGradient(0,0,0,512);
 if(dark){g.addColorStop(0,"#0f1a17");g.addColorStop(.7,"#1d3029");g.addColorStop(1,"#14221d")}else{g.addColorStop(0,"#c3e0d8");g.addColorStop(.7,"#e6f3ec");g.addColorStop(1,"#b9d8c2")}
 x.fillStyle=g;x.fillRect(0,0,2048,512);
 const blob=(px,py,r,col,al)=>{const q=x.createRadialGradient(px,py,0,px,py,r);q.addColorStop(0,col.replace("A",al));q.addColorStop(1,col.replace("A",0));x.fillStyle=q;x.beginPath();x.arc(px,py,r,0,7);x.fill()};
 for(let i=0;i<46;i++)blob(rnd()*2048,350+rnd()*40,70+rnd()*60,dark?"rgba(30,70,52,A)":"rgba(150,200,170,A)",.7);
 for(let i=0;i<70;i++)blob(rnd()*2048,410+rnd()*50,40+rnd()*50,dark?"rgba(24,60,44,A)":"rgba(98,160,122,A)",.85);
 for(let i=0;i<60;i++)blob(rnd()*2048,452+rnd()*34,26+rnd()*34,dark?"rgba(18,48,36,A)":"rgba(62,128,92,A)",.9);
 return new T3.CanvasTexture(c)})();
const cyl=new T3.Mesh(new T3.CylinderGeometry(24,24,14,48,1,true),new T3.MeshBasicMaterial({map:outdoor,side:T3.BackSide,fog:false}));cyl.position.y=6;scene.add(cyl);
const gr=new T3.Mesh(new T3.CircleGeometry(24,48),new T3.MeshBasicMaterial({color:dark?"#1a3027":"#a6cdb2"}));gr.rotation.x=-Math.PI/2;gr.position.y=-.03;scene.add(gr);
const wood=(()=>{const c=cvs(512,512),x=c.getContext("2d");for(let i=0;i<8;i++){const l=170+((rnd()*22)|0);x.fillStyle=`rgb(${l},${l-30},${l-66})`;x.fillRect(0,i*64,512,64);x.fillStyle="rgba(90,60,30,.35)";x.fillRect(0,i*64,512,2);for(let k=0;k<4;k++)x.fillRect((rnd()*512)|0,i*64,2,64)}
 x.globalAlpha=.07;for(let i=0;i<900;i++){x.fillStyle=rnd()<.5?"#000":"#fff";x.fillRect(rnd()*512,rnd()*512,rnd()*60+10,1)}
 const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=4;return t})();

const rug=(()=>{const c=cvs(512,512),x=c.getContext("2d");x.fillStyle="#f1ece0";x.beginPath();x.arc(256,256,250,0,7);x.fill();x.strokeStyle="#0f6b43";x.lineWidth=26;x.beginPath();x.arc(256,256,205,0,7);x.stroke();x.lineWidth=4;x.strokeStyle="#b08d57";x.beginPath();x.arc(256,256,160,0,7);x.stroke();
 for(let i=0;i<36;i++){const q=i/36*6.283;x.fillStyle="#0f6b43";x.beginPath();x.ellipse(256+Math.cos(q)*120,256+Math.sin(q)*120,9,20,q,0,7);x.fill()}return new T3.CanvasTexture(c)})();
const rg=new T3.Mesh(new T3.CircleGeometry(2.4,48),new T3.MeshStandardMaterial({map:rug,transparent:true,roughness:1,color:dark?0x8a8a8a:0xffffff}));rg.rotation.x=-Math.PI/2;rg.position.y=.006;scene.add(rg);
const sheen=(()=>{const c=cvs(256,256),x=c.getContext("2d"),g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.3,"rgba(255,255,255,.22)");g.addColorStop(.38,"rgba(255,255,255,0)");g.addColorStop(.6,"rgba(255,255,255,0)");g.addColorStop(.68,"rgba(255,255,255,.16)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,256,256);return new T3.CanvasTexture(c)})();
function plant(kind,sc){const g=new T3.Group(),gs=["#2f7d4f","#3f9a62","#236b45","#52a874"].map(c=>M(c,.8)),potCol=kind==1?"#b9714e":"#f2efe8";
 part(g,new T3.CylinderGeometry(.27,.19,.43,20),M(potCol,.7),0,.215,0);
 const rim=new T3.Mesh(new T3.TorusGeometry(.255,.022,8,24),M(potCol,.7));rim.rotation.x=Math.PI/2;rim.position.y=.435;g.add(rim);
 part(g,new T3.CylinderGeometry(.235,.235,.02,20),M("#3a2a1e",1),0,.432,0);
 if(kind==2){for(let i=0;i<16;i++){const hh=.9+rnd()*.5,q=new T3.Mesh(new T3.ConeGeometry(.045,hh,6),gs[i%4]),an=i*2.4,t=.12+rnd()*.3;q.position.set(Math.sin(an)*.08,.45+hh/2,Math.cos(an)*.08);q.rotation.set(Math.cos(an)*t,0,-Math.sin(an)*t);g.add(q)}}
 else for(let i=0;i<13;i++){const len=.45+rnd()*.3,p=new T3.Group(),q=new T3.Group(),m=new T3.Mesh(new T3.SphereGeometry(1,10,8),gs[i%4]);m.scale.set(.25+rnd()*.08,.02,len);m.position.z=len;q.add(m);q.rotation.x=-(.5+rnd()*.6);p.add(q);p.position.y=.45;p.rotation.y=i*2.4;g.add(p)}
 g.scale.setScalar(sc);return g}
const slatBase=(()=>{const c=cvs(128,64),x=c.getContext("2d");["#9a6b42","#a97a4f","#94653c","#b38256"].forEach((col,i)=>{x.fillStyle=col;x.fillRect(i*32,0,30,64);x.fillStyle="rgba(0,0,0,.28)";x.fillRect(i*32+30,0,2,64)});const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;return t})();
function frame(g,r,W,glass){
 if(!glass){part(g,new T3.PlaneGeometry(W,3.4),new T3.MeshBasicMaterial({color:dark?0x3a342d:0xf1e9dc}),0,2.7,-.01);const sm=slatBase.clone();sm.needsUpdate=true;sm.repeat.set(W/.9,1);part(g,new T3.PlaneGeometry(W,2.4),new T3.MeshStandardMaterial({map:sm,roughness:.8,color:dark?0x77665a:0xffffff}),0,2.25,-.005);part(g,new T3.BoxGeometry(W,1,.14),M(tn(r[2]),.9),0,.5,-.05);
  part(g,new T3.BoxGeometry(W,.04,.16),M("#b08d57",.35),0,1.01,-.05);part(g,new T3.BoxGeometry(W,.1,.1),M("#6b4a2f",.7),0,4.35,.02);return}
const bl=M("#23262b",.5),by=Math.max(3,Math.round(W/2.1))|1;
 part(g,new T3.BoxGeometry(W,1,.14),M(tn(r[2]),.9),0,.5,-.05);part(g,new T3.BoxGeometry(W,.04,.16),M("#b08d57",.35),0,1.01,-.05);
 for(let k=0;k<=by;k++)part(g,new T3.BoxGeometry(.045,3.2,.07),bl,-W/2+k*W/by,2.6,-.02);part(g,new T3.BoxGeometry(W,.07,.09),bl,0,4.2,-.02);
 part(g,new T3.PlaneGeometry(W,3.2),new T3.MeshBasicMaterial({color:dark?0x9fd0bd:0xd8efe4,transparent:true,opacity:.1,depthWrite:false}),0,2.6,-.03);
 part(g,new T3.PlaneGeometry(W,3.2),new T3.MeshBasicMaterial({map:sheen,transparent:true,opacity:.5,depthWrite:false}),0,2.6,-.025);
 [-1,1].forEach(s=>{part(g,new T3.BoxGeometry(.9,.38,.42),M(dark?"#4a3b2c":"#b98f62",.8),s*2.75,.19,.5);const p=plant(2,.5);p.position.set(s*2.75,.382,.5);g.add(p)})}
for(let i=0;i<N;i++){const c=(i+.5)*2*Math.PI/N,rv=R/Math.cos(Math.PI/N)-.55,p=plant(i%3,1.4+(i%2)*.3);p.position.set(rv*Math.sin(c),.002,-rv*Math.cos(c));p.rotation.y=i*1.7;scene.add(p)}
const bt=(()=>{const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,"rgba(0,0,0,.26)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,64,64);return new T3.CanvasTexture(c)})();
const lc=document.createElement("canvas");lc.width=1024;lc.height=300;const lt=new T3.CanvasTexture(lc);
function logo(){const x=lc.getContext("2d");x.clearRect(0,0,1024,300);x.fillStyle=x.strokeStyle=dark?"#f3f4f6":"#15171c";x.lineWidth=12;x.lineJoin="round";x.beginPath();x.moveTo(430,110);x.lineTo(490,30);x.lineTo(520,70);x.lineTo(545,40);x.lineTo(600,110);x.stroke();x.font="italic 800 190px Archivo,Arial";x.textAlign="center";x.fillText("TRIBE",512,270);lt.needsUpdate=true}
logo();document.fonts&&document.fonts.load("italic 800 40px Archivo").then(logo);
const items=[],doors=[];
function put(w,it,x,y,z,hg){const m=model(it,hg),p=new T3.Group();p.position.set(x,y,z);p.add(m);w.g.add(p);
 const o={it,w,p,m,a:0,v:0,hg,s:1,y0:y,l:0,lt:0};m.rotation.y=hg?0:-.45;p.traverse(n=>n.userData.o=o);w.list.push(o);items.push(o)}
const gm=new T3.MeshBasicMaterial({color:tn("#1d8f50")});
function signTex(t){const c=cvs(300,84),x=c.getContext("2d");x.fillStyle="#3a2616";x.fillRect(0,0,300,84);x.strokeStyle="#c9a24b";x.lineWidth=4;x.strokeRect(6,6,288,72);x.fillStyle="#e9d9b5";x.font="italic 800 34px Archivo,Arial";x.textAlign="center";x.textBaseline="middle";x.fillText(t.length>12?t.slice(0,12):t,150,44);return new T3.CanvasTexture(c)}
function build(w,r,L){const g=w.g,dm=M("#2a2d33",.4),lay=r[3],big=w.big,W=w.W;
 const rail=(y,len)=>{const q=part(g,new T3.CylinderGeometry(.025,.025,len,10),dm,0,y,.25);q.rotation.z=Math.PI/2;[-1,1].forEach(s=>part(g,new T3.BoxGeometry(.05,.05,.25),dm,s*len/2,y,.125))};
 if(lay=="shelf"){const I=big?L:L.slice(0,9),bays=Math.max(1,Math.ceil(I.length/9));
  for(let b=0;b<bays;b++){const J=I.slice(b*9,b*9+9),rows=Math.max(1,Math.ceil(J.length/3)),bx=(b-(bays-1)/2)*3.5;
   for(let j=0;j<=rows;j++)part(g,new T3.BoxGeometry(3.3,.05,.55),dm,bx,.35+j*.95,.275);
   for(let k=0;k<4;k++)part(g,new T3.BoxGeometry(.05,rows*.95+.1,.55),dm,bx+(k-1.5)*1.05,.35+rows*.475,.275);
   J.forEach((it,i)=>put(w,it,bx+((i%3)-1)*1.05,.375+(rows-1-Math.floor(i/3))*.95,.28,0))}}
 else if(lay=="pegs"){const I=big?L:L.slice(0,8),sp=big?1.1:Math.min(1.1,(W-1.3)/Math.max(1,I.length-1));
  part(g,new T3.BoxGeometry(Math.max(2,(I.length-1)*sp+1.4),.14,.1),M("#9b7650",.7),0,2.15,.05);
  I.forEach((it,i)=>{const x=(i-(I.length-1)/2)*sp;part(g,new T3.CylinderGeometry(.03,.03,.3,8),dm,x,2.15,.2).rotation.x=Math.PI/2;put(w,it,x,2.15,.34,1)})}
 else if(lay=="rail"||lay=="home"){const I=big?L:L.slice(0,8),sp=big?1.1:Math.min(1.1,(W-1.3)/Math.max(1,I.length-1));rail(2.4,Math.max(2,(I.length-1)*sp+1.3));
  I.forEach((it,i)=>put(w,it,(i-(I.length-1)/2)*sp,2.4,.25,1));
  if(lay=="home")part(g,new T3.PlaneGeometry(3.2,.94),new T3.MeshBasicMaterial({map:lt,transparent:true}),0,3.15,.02)}
 else if(lay=="doors"){const list=r[4]||[],n=list.length,sp=Math.min(2.1,(W-1)/Math.max(1,n));
  list.forEach((d2,i)=>{const dg=new T3.Group(),lf=new T3.Group(),wd=M("#4a2f1d",.8);dg.position.set((i-(n-1)/2)*sp,0,.03);g.add(dg);lf.position.set(-.5,0,.05);
   part(dg,new T3.PlaneGeometry(1,2.2),new T3.MeshBasicMaterial({color:dark?0x2a2118:0xf6e7cf}),0,1.1,-.02);
   part(dg,new T3.BoxGeometry(1.2,.1,.14),wd,0,2.25,0);part(dg,new T3.BoxGeometry(.1,2.3,.14),wd,-.55,1.15,0);part(dg,new T3.BoxGeometry(.1,2.3,.14),wd,.55,1.15,0);
   part(lf,new T3.BoxGeometry(1,2.2,.07),M("#8a5a36",.7),.5,1.1,0);[1.55,.65].forEach(y=>part(lf,new T3.BoxGeometry(.7,.75,.02),M("#7a4d2c",.8),.5,y,.045));part(lf,new T3.SphereGeometry(.05,10,8),M("#c9a24b",.3),.85,1.05,.06);dg.add(lf);
   part(dg,new T3.PlaneGeometry(1.5,.42),new T3.MeshBasicMaterial({map:signTex(d2.label)}),0,2.72,.02);
   const o={door:true,kind:d2.kind,dept:d2.kind=="dept"?d2.id:null,hub:d2.kind=="hub"?d2.id:null,it:{n:d2.kind=="hub"?"Enter "+d2.label:"Enter the "+d2.label+" store",p:null},p:dg,w,leaf:lf,ang:0,tgt:0};dg.traverse(nn=>nn.userData.o=o);w.list.push(o);doors.push(o)})}}
function makeSpace(o){const N=o.N,W=o.W,R=W/(2*Math.tan(Math.PI/N)),sp={id:o.id,N,W,R,CD:o.glass?Math.max(4.4,W*.72):Math.max(4.4,R*1.5),ox:o.ox,walls:[],glass:!!o.glass};
 const fl=new T3.Mesh(new T3.CircleGeometry(R/Math.cos(Math.PI/N),N,(Math.PI/2-Math.PI/N)),new T3.MeshStandardMaterial({map:wood,color:dark?0x6a6a6a:0xffffff,roughness:.55}));fl.rotation.x=-Math.PI/2;fl.position.x=o.ox;scene.add(fl);
 if(!o.glass){const ce=new T3.Mesh(new T3.CircleGeometry(R/Math.cos(Math.PI/N),N,(Math.PI/2-Math.PI/N)),new T3.MeshBasicMaterial({color:dark?0x2a2622:0xf3ece0}));ce.rotation.x=Math.PI/2;ce.position.set(o.ox,4.4,0);scene.add(ce);
  for(let i=0;i<N;i++){const c=(i+.5)*2*Math.PI/N,rv=R/Math.cos(Math.PI/N)-.5,p=plant(i%3,1.3);p.position.set(o.ox+rv*Math.sin(c),.002,-rv*Math.cos(c));scene.add(p)}}
 for(let i=0;i<N;i++){const d=o.defs[i]||{r:["blank","","#2d6a4f","blank"],items:[]},a=i*2*Math.PI/N,g=new T3.Group();g.position.set(o.ox+R*Math.sin(a),0,-R*Math.cos(a));g.rotation.y=-a;scene.add(g);
  frame(g,d.r,W,o.glass&&d.r[3]!="doors");const w={g,a,W,cat:d.r[0],label:d.label||d.r[1]||("Wall "+(i+1)),roomDef:d.r[3]!="doors"&&d.r[3]!="home"&&d.r[3]!="blank"?d.r:null,list:[],big:d.big};sp.walls.push(w);build(w,d.r,d.items);part(g,new T3.BoxGeometry(W,.12,.03),gm,0,.06,.03)}
 return sp}
const mainDoors=[];
if(EXTRA_ROOMS.length){mainDoors.push({kind:"hub",id:0,label:"More rooms"})}
DEPTS.filter(r=>ALL_ROOMS.slice(0,3).some(x=>x[0]==r[0])).forEach(r=>mainDoors.push({kind:"dept",id:r[0],label:r[1]}));
if(!mainDoors.length&&DEPTS.length){DEPTS.forEach(r=>mainDoors.push({kind:"dept",id:r[0],label:r[1]}))}
const MAIN=makeSpace({id:"main",ox:0,N,W,glass:true,defs:ROOMS.map(r=>r[3]=="doors"?{r:[r[0],r[1],r[2],"doors",mainDoors],items:[]}:{r,items:r[3]=="home"?STORE:(D[r[0]]||[])})});
const deptSpaces={},hubSpaces={};let spaceOx=120;
function getDept(id){if(deptSpaces[id])return deptSpaces[id];
 const r=ALL_ROOMS.find(x=>x[0]==id),L=D[id]||[],per=Math.max(1,Math.ceil(L.length/4)),lay=r[3],Wd=Math.max(6.4,lay=="shelf"?Math.ceil(per/9)*3.5+.6:(per-1)*1.1+1.8);
 const defs=[0,1,2,3].map(k=>({r:[id,r[1],r[2],lay],label:"Rack "+(k+1),items:L.slice(k*per,(k+1)*per),big:true}));
 const sp=makeSpace({id:"dept-"+id,ox:spaceOx,N:4,W:Wd,glass:false,defs});spaceOx+=70;deptSpaces[id]=sp;scene.updateMatrixWorld(true);return sp}
function getHub(k){if(hubSpaces[k])return hubSpaces[k];
 const start=k*3,slice=EXTRA_ROOMS.slice(start,start+4),more=EXTRA_ROOMS.length>start+3,hasSubDepts=slice.slice(0,3).some(r=>DEPTS.some(d=>d[0]==r[0]));
 const use4thDoor=more||hasSubDepts,shown=use4thDoor?EXTRA_ROOMS.slice(start,start+3):slice;
 const defs=shown.map(r=>({r,items:D[r[0]]||[]}));
 if(use4thDoor){const hd=[];if(more)hd.push({kind:"hub",id:k+1,label:"Next rooms"});shown.filter(r=>DEPTS.some(d=>d[0]==r[0])).forEach(r=>hd.push({kind:"dept",id:r[0],label:r[1]}));defs.push({r:["hub-door-"+k,"More rooms","#6b4a2f","doors",hd],items:[]})}
 while(defs.length<4)defs.push({r:["blank-"+defs.length,"","#2d6a4f","blank"],label:"Wall "+(defs.length+1),items:[]});
 const maxH=Math.max(5,...defs.map(d=>Math.min(8,(d.items||[]).length))),Wh=Math.max(6.4,(maxH-1)*1.1+1.5);
 const sp=makeSpace({id:"hub-"+k,ox:spaceOx,N:4,W:Wh,glass:false,defs});spaceOx+=70;hubSpaces[k]=sp;scene.updateMatrixWorld(true);return sp}
let S=MAIN;const spaceStack=[];
scene.updateMatrixWorld(true);

/* ---------- camera poses and tweens ---------- */
const base=()=>{const a=innerWidth/innerHeight;return a<1.3?62:48};
const roomPose=i=>{const a=S.walls[i].a,pn=i==idx?pan:0,d=S.R-S.CD;return{x:S.ox+d*Math.sin(a)+pn*Math.cos(a),y:1.5,z:-d*Math.cos(a)+pn*Math.sin(a),yaw:-a,pitch:.05,fov:base()}};
const viewW=()=>2*S.CD*Math.tan(base()*Math.PI/360)*innerWidth/innerHeight;
function maxPan(i){const xs=S.walls[i].list.map(o=>o.p.position.x);if(!xs.length)return 0;return Math.max(0,(Math.max(...xs)-Math.min(...xs)+1.4)/2-viewW()/2+.2)}
function itemPose(o){const L=o.p.position,port=innerWidth<720||innerWidth<innerHeight,asp=innerWidth/innerHeight,fov=port?60:40,tn2=Math.tan(fov*Math.PI/360),
 d=port?Math.max(3,Math.min(7,1.25/(.54*2*tn2*asp))):2.7,Wv=2*d*tn2*asp,cy=L.y+(o.hg?-.65:.3)+(port?-.05:-.1),
 v=o.w.g.localToWorld(new T3.Vector3(L.x+Wv*(port?.2:.23),cy,L.z+d));return{x:v.x,y:v.y,z:v.z,yaw:-o.w.a,pitch:0,fov}}
let busy=false,pan=0,hinted=false,drag=null,moved=false,idx=0,tw=null,fOpen=false,cur=null,qty=1,size=null,count=0,hov=null,px=0,py=0,tpx=0,tpy=0,lx=0;
const P={...roomPose(0),y:1.55,z:5,pitch:.03};let pre=true;
function to(Tg,ms,pulse,done){const F={...P},T={...Tg};T.yaw=F.yaw+Math.atan2(Math.sin(T.yaw-F.yaw),Math.cos(T.yaw-F.yaw));tw={F,T,t0:performance.now(),ms:still?1:ms,pulse,e:0,done}}
function wave(w){if(still)return;w.list.forEach((o,i)=>setTimeout(()=>{o.v+=.007*(i%2?1:-1)},i*110))}
function loop(t){
 if(tw){const u=Math.min(1,(t-tw.t0)/tw.ms),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;for(const k of["x","y","z","yaw","pitch","fov"])P[k]=tw.F[k]+(tw.T[k]-tw.F[k])*e;tw.e=e;if(u>=1){const d=tw.done;tw=null;d&&d()}}
 if(pre&&!tw)P.x=Math.sin(t/3500)*.25;px+=(tpx-px)*.05;py+=(tpy-py)*.05;
 cam.position.set(P.x,P.y,P.z);cam.rotation.set(P.pitch-py*.02,P.yaw-px*.04,0);cam.fov=P.fov+(tw?tw.pulse*5*Math.sin(Math.PI*tw.e):0);cam.updateProjectionMatrix();
 items.forEach(o=>{
  if(o.hg){o.v+=-.04*o.a;o.v*=.955;o.a=Math.max(-.1,Math.min(.1,o.a+o.v));o.p.rotation.z=o.a}
  const tgt=(o.hg?0:-.45)+(cur===o&&fOpen&&!still?Math.sin(t/1500)*.5:0);o.m.rotation.y+=(tgt-o.m.rotation.y)*.06;
  o.s+=((fOpen&&cur!==o?.001:hov===o&&!fOpen?1.05:1)-o.s)*.15;o.p.scale.setScalar(o.s);if(o.b)o.b.scale.setScalar(o.s);o.l+=(o.lt-o.l)*.18;o.p.position.y=o.y0+o.l});
 doors.forEach(d=>{d.ang+=(d.tgt-d.ang)*.1;d.leaf.rotation.y=d.ang});if(fOpen&&cur&&!ext)placeMore();rd.render(scene,cam);requestAnimationFrame(loop)}

/* ---------- UI ---------- */
function sync(){document.querySelectorAll("#dock button").forEach(b=>b.setAttribute("aria-current",+b.dataset.r==idx));
 const r=S.walls[idx].roomDef,hasD=!!r&&DEPTS.some(d=>d[0]==r[0]);
 $("#back").hidden=!fOpen&&S==MAIN&&idx==0;document.body.classList.toggle("home",S==MAIN&&idx==0&&!fOpen);
 $("#deptbtn").hidden=!(hasD&&!fOpen&&!pre&&!busy);if(hasD)$("#deptlbl").textContent="Browse all "+r[1].toLowerCase();
 $("#hint").hidden=!(!pre&&!fOpen&&!hinted&&maxPan(idx)>0)}
const later=(ms,f)=>setTimeout(f,still?0:ms),fadeTo=on=>$("#fade").classList.toggle("on",on);
function renderDock(){const names=S.walls.map(w=>w.label);$("#dock").innerHTML=names.map((n,i)=>`<button data-r="${i}">${esc(n)}</button>`).join("")}
function go(i){if(busy||(i==idx&&!fOpen))return;if(fOpen)closeF(1);idx=i;pan=0;sync();hov=null;$("#tip").hidden=true;to(roomPose(i),1300,1,()=>wave(S.walls[i]))}
function setSpace(sp,i){S=sp;idx=i;pan=0;hov=null;renderDock();sync()}
function enterDoor(doorOrDeptId){if(busy||fOpen||pre)return;busy=true;$("#tip").hidden=true;
 const door=typeof doorOrDeptId=="string"?doors.find(d=>d.dept==doorOrDeptId&&S.walls.includes(d.w))||doors.find(d=>d.dept==doorOrDeptId):doorOrDeptId;
 if(!door){busy=false;return}
 const di=S.walls.indexOf(door.w),w=door.w,dx=door.p.position.x;if(di>=0)idx=di;pan=0;sync();
 const L=(x,y,z)=>w.g.localToWorld(new T3.Vector3(x,y,z)),pose=(v,f)=>({x:v.x,y:v.y,z:v.z,yaw:-w.a,pitch:0,fov:f});
 to(pose(L(dx,1.6,3.5),42),still?1:1200,.6,()=>{door.tgt=1.45;later(650,()=>{to(pose(L(dx,1.5,-.8),50),still?1:900,0,()=>{fadeTo(true);later(340,()=>{
  spaceStack.push({space:S,wallIdx:di>=0?di:0});
  const sp=door.kind=="hub"?getHub(door.hub):getDept(door.dept);door.ang=door.tgt=0;setSpace(sp,0);const p=roomPose(0),b=S.walls[0].a;Object.assign(P,{...p,x:p.x-1.8*Math.sin(b),z:p.z+1.8*Math.cos(b),fov:p.fov+8});
  fadeTo(false);to(p,still?1:1700,0,()=>{busy=false;sync();wave(S.walls[0])})})})})})}
function exitDept(){if(busy||S==MAIN)return;busy=true;if(fOpen)closeF(1);const prev=spaceStack.pop()||{space:MAIN,wallIdx:0};fadeTo(true);later(340,()=>{setSpace(prev.space,prev.wallIdx);const p=roomPose(prev.wallIdx);Object.assign(P,{...p,fov:p.fov+6});fadeTo(false);to(p,still?1:1100,0,()=>{busy=false;sync();wave(S.walls[prev.wallIdx])})})}
function openF(o){cur=o;qty=1;fOpen=true;$("#focus").hidden=false;$("#more").hidden=false;$("#tip").hidden=true;paint();sync();to(itemPose(o),1000,.5)}
function closeF(skip){fOpen=false;$("#focus").hidden=true;$("#more").hidden=true;closeExt();sync();if(!skip)to(roomPose(idx),900,.6)}
function paint(){const x=cur.it,sz=x.sz&&x.sz.length?x.sz:null;
 size=sz?(sz[2]||sz[0]):null;$("#lb").textContent=x.l;$("#nm").textContent=x.n;$("#pr").textContent=fmt(x.p);$("#cl").textContent="Colour: "+x.cn;
 $("#szw").hidden=!sz;$("#sizes").innerHTML=sz?sz.map(s=>`<button aria-pressed="${s==size}">${s}</button>`).join(""):"";
 $("#q").textContent=qty;const a=$("#add");a.className="";a.textContent="Add to bag"}
function step(d){const L=cur.w.list;cur=L[(L.indexOf(cur)+d+L.length)%L.length];qty=1;paint();to(itemPose(cur),800,.3)}
renderDock();
$("#dock").onclick=e=>{const b=e.target.closest("button");if(b)go(+b.dataset.r)};
$("#back").onclick=()=>fOpen?closeF():S!=MAIN?exitDept():go(0);$("#deptbtn").onclick=()=>enterDoor(S.walls[idx].cat);$("#x").onclick=()=>closeF();$("#prev").onclick=()=>step(-1);$("#next").onclick=()=>step(1);
$("#sizes").onclick=e=>{const b=e.target.closest("button");if(!b)return;size=b.textContent;[...$("#sizes").children].forEach(c=>c.setAttribute("aria-pressed",c==b))};
$("#mn").onclick=()=>{qty=Math.max(1,qty-1);$("#q").textContent=qty};$("#pl").onclick=()=>{qty=Math.min(9,qty+1);$("#q").textContent=qty};
let cart=(()=>{try{return JSON.parse(localStorage.getItem("tribe-cart")||"[]")}catch(e){return[]}})();
const CUR=SET.currency||"$",DEL=SET.delivery||{},HASFEE=DEL.lat!==undefined&&DEL.lat!==""&&DEL.lat!==null&&DEL.lng!==undefined&&DEL.lng!==""&&DEL.lng!==null&&+DEL.perKm>0;
const fmt=n=>{n=Math.round((+n||0)*100)/100;return(CUR.length>1?CUR+" ":CUR)+n.toLocaleString("en",{maximumFractionDigits:2})};
let mode="deliver",loc=null,km=null,roadOk=false;
const hav=(a1,b1,a2,b2)=>{const r=Math.PI/180,x=Math.sin((a2-a1)*r/2)**2+Math.cos(a1*r)*Math.cos(a2*r)*Math.sin((b2-b1)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
async function measure(){km=null;if(!HASFEE||!loc)return;const st=hav(+DEL.lat,+DEL.lng,loc.lat,loc.lng);km=st*(+DEL.roadFactor||1.3);roadOk=false;
 try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),4500),r=await fetch(`https://router.project-osrm.org/route/v1/driving/${DEL.lng},${DEL.lat};${loc.lng},${loc.lat}?overview=false`,{signal:ac.signal});clearTimeout(t);const j=await r.json();if(j.routes&&j.routes[0]){km=j.routes[0].distance/1000;roadOk=true}}catch(e){}}
function feeFor(sub){if(mode!="deliver"||km==null||!HASFEE)return null;if(DEL.maxKm&&km>+DEL.maxKm)return -1;if(DEL.freeOver&&sub>=+DEL.freeOver)return 0;
 let f=Math.max((+DEL.baseFee||0)+km*(+DEL.perKm),+DEL.minFee||0);const r=+DEL.roundTo||0;if(r>0)f=Math.ceil(f/r)*r;return Math.round(f*100)/100}
const parseLL=s=>{let m=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(s)||/(-?\d{1,2}\.\d{3,})\s*[,\s]\s*(-?\d{1,3}\.\d{3,})/.exec(s);return m?{lat:+(+m[1]).toFixed(6),lng:+(+m[2]).toFixed(6)}:null};
function renderCart(){try{localStorage.setItem("tribe-cart",JSON.stringify(cart))}catch(e){}
 const n=cart.reduce((a1,l)=>a1+l.qty,0),sub=cart.reduce((a1,l)=>a1+l.qty*l.it.p,0),c=$("#count"),fee=feeFor(sub),add=fee>0?fee:0;
 c.hidden=!n;c.textContent=n;$("#bagbtn").setAttribute("aria-label","Bag, "+n+" items");
 $("#lines").innerHTML=cart.length?cart.map((l,i)=>`<li><img src="${l.img}" alt=""><div><b>${esc(l.it.n)}</b><small>${l.size?"Size "+esc(l.size)+" · ":""}${fmt(l.it.p)}</small><span class="qty"><button data-a="m" data-i="${i}" aria-label="Fewer">−</button>${l.qty}<button data-a="p" data-i="${i}" aria-label="More">+</button></span></div><button data-a="x" data-i="${i}" aria-label="Remove">×</button></li>`).join(""):`<p class="empty">Your bag is empty. Tap an item in any room to add it.</p>`;
 $("#dv").hidden=!n;document.querySelectorAll("#dm button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m==mode));$("#dloc").hidden=mode!="deliver";
 if(!$("#locst").dataset.busy)$("#locst").textContent=loc?"Location added"+(km!=null?" · about "+km.toFixed(1)+" km away"+(roadOk?" by road":""):""):"";
 $("#sub").textContent=fmt(sub);$("#delrow").hidden=!n||mode!="deliver"||!HASFEE;$("#dlbl").textContent="Delivery"+(km!=null?" ("+km.toFixed(1)+" km)":"");
 $("#delv").textContent=fee==null?"Share your location":fee==-1?"Too far":fee===0?"Free":fmt(fee);$("#tot").textContent=fmt(sub+add);$("#wa").hidden=!n;
 let t="Hi "+(SET.storeName||"Tribe")+", I’d like to order:\n"+cart.map(l=>`${l.qty} × ${l.it.n}${l.size?" ("+l.size+")":""} — ${fmt(l.qty*l.it.p)}`).join("\n")+"\n\nSubtotal: "+fmt(sub);
 if(mode=="pickup")t+="\nI will pick it up at the store";
 else if(fee>0)t+="\nDelivery ("+km.toFixed(1)+" km): "+fmt(fee);else if(fee===0)t+="\nDelivery: free";else if(fee===-1)t+="\nDelivery: too far, please confirm";else t+="\nDelivery: please confirm the fee";
 t+="\nTotal: "+fmt(sub+add);
 if(mode=="deliver"&&loc)t+="\n\nMy location: https://www.google.com/maps?q="+loc.lat+","+loc.lng;
 const note=$("#note").value.trim();if(note)t+="\nNote: "+note;
 $("#wa").href="https://wa.me/"+(SET.whatsapp||(window.TRIBE&&TRIBE.whatsapp)||"").replace(/\D/g,"")+"?text="+encodeURIComponent(t)};
async function submitOrder(){
  if(!loc||km==null){alert("Please share your location first so we can work out the delivery fee.");return}
  const fee=feeFor(sub);if(fee===-1){alert("You're too far for delivery. Choose pickup or contact the store.");return}
  const items=cart.map(l=>({id:l.it.id||l.key,qty:l.qty,size:l.size||null}));
  const phone=$("#note")?$("#note").value.trim():"";
  try{
    const r=await fetch("/.netlify/functions/create-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items,lat:loc.lat,lng:loc.lng,note:phone,phone:"",mode})});
    const j=await r.json();if(!r.ok||j.error){throw new Error(j.error||"Order failed")}
    alert("Order placed! Order #"+j.order_id+". Total: "+fmt(j.total)+". We’ll WhatsApp you to confirm.");
    cart=[];renderCart();
  }catch(e){alert("Order didn’t go through: "+e.message+". Try ordering on WhatsApp instead.")}
}
async function gotLoc(l){loc=l;const s=$("#locst");s.dataset.busy="1";s.textContent=HASFEE?"Measuring the distance…":"Location added";await measure();delete s.dataset.busy;renderCart()}
$("#dm").onclick=e=>{const b=e.target.closest("button");if(b){mode=b.dataset.m;renderCart()}};
$("#note").oninput=renderCart;
$("#pin").oninput=e=>{const l=parseLL(e.target.value);if(l)gotLoc(l)};
$("#loc").onclick=()=>{const s=$("#locst");
 if(!navigator.geolocation){s.textContent="Your browser can’t share your location. Paste a Google Maps link below.";$("#pinw").hidden=false;return}
 s.dataset.busy="1";s.textContent="Finding you…";
 navigator.geolocation.getCurrentPosition(p=>{delete s.dataset.busy;gotLoc({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6)})},
  er=>{delete s.dataset.busy;s.textContent=er.code==1?"Location is blocked. Allow it in your browser, or paste a Google Maps link below.":"We couldn’t find you. Paste a Google Maps link below.";$("#pinw").hidden=false},{enableHighAccuracy:true,timeout:15000,maximumAge:60000})};
let ext=false,gal=[],gi=0;
function box2d(o){const B=new T3.Box3().setFromObject(o.p),v=new T3.Vector3();let a=1e9,b=1e9,c=-1e9,d=-1e9;[B.min.x,B.max.x].forEach(X=>[B.min.y,B.max.y].forEach(Y=>[B.min.z,B.max.z].forEach(Z=>{v.set(X,Y,Z).project(cam);const sx=(v.x+1)/2*innerWidth,sy=(1-v.y)/2*innerHeight;a=Math.min(a,sx);c=Math.max(c,sx);b=Math.min(b,sy);d=Math.max(d,sy)})));return{a,b,c,d}}
let mx0=-99,my0=-99;
function placeMore(){const r=box2d(cur),m=$("#more"),port=innerWidth<720||innerWidth<innerHeight,x=port?Math.max(8,r.a):Math.max(8,Math.min(innerWidth-140,r.c-70)),y=port?Math.min(innerHeight-150,r.d+14):Math.max(74,Math.min(innerHeight-120,r.b+56));if(Math.abs(x-mx0)>8||Math.abs(y-my0)>8){mx0=x;my0=y;m.style.left=x+"px";m.style.top=y+"px"}}
function viewsOf(o){const m=o.m,r0=m.rotation.y,base=o.hg?0:-.45,out=[];[["Front",0],["Left",-.9],["Right",.9],["Back",Math.PI]].forEach(v=>{m.rotation.y=base+v[1];out.push({n:v[0],u:snap(o,700).url})});m.rotation.y=r0;return out}
function hexa(h,al){const n=parseInt(h.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${al})`}
function chips(){const x=cur.it,sz=x.sz&&x.sz.length?x.sz:null;$("#eszw").hidden=!sz;$("#esizes").innerHTML=sz?sz.map(s=>`<button aria-pressed="${s==size}">${esc(s)}</button>`).join(""):"";$("#eq").textContent=qty}
function paintGal(){const g=gal[gi],im=$("#gimg");im.src=g.u;im.alt=g.n;im.style.animation="none";void im.offsetWidth;im.style.animation="";$("#stage").classList.remove("zoom");
 $("#gcap").textContent=g.n+(gal.length>1?"  ·  "+(gi+1)+" / "+gal.length:"");$("#gp").hidden=$("#gn").hidden=gal.length<2;
 $("#thumbs").innerHTML=gal.length<2?"":gal.map((v,i)=>`<button data-i="${i}" class="${i==gi?"on":""}" aria-label="${esc(v.n)}"><img src="${v.u}" alt=""></button>`).join("")}
function openExt(){const x=cur.it;ext=true;$("#more").classList.remove("on");$("#ext").style.setProperty("--tint",hexa(x.c,.28));
 $("#el").textContent=x.l;$("#en").textContent=x.n;$("#ep").textContent=fmt(x.p);$("#edot").style.background=x.c;$("#ecn").textContent=x.cn;$("#edot").hidden=!x.cn;
 $("#ed").textContent=x.desc||"";$("#ed").hidden=!x.desc;$("#et").innerHTML=(x.details||[]).map(t=>`<li>${esc(t)}</li>`).join("");$("#et").hidden=!(x.details||[]).length;
 chips();gal=x.gallery&&x.gallery.length?x.gallery.map((u,i)=>({u,n:"View "+(i+1)})):viewsOf(cur);gi=0;paintGal();$("#ext").hidden=false}
function closeExt(){ext=false;$("#ext").hidden=true}
$("#more").onclick=openExt;$("#exx").onclick=closeExt;$("#ext").onclick=e=>{if(e.target.id=="ext")closeExt()};
$("#gp").onclick=()=>{gi=(gi-1+gal.length)%gal.length;paintGal()};$("#gn").onclick=()=>{gi=(gi+1)%gal.length;paintGal()};
$("#thumbs").onclick=e=>{const b=e.target.closest("button");if(b){gi=+b.dataset.i;paintGal()}};
$("#eadd").onclick=()=>{closeExt();addToBag()};
$("#stage").onclick=e=>{if(e.target.closest(".g"))return;$("#stage").classList.toggle("zoom")};
$("#stage").onmousemove=e=>{const r=$("#stage").getBoundingClientRect();$("#gimg").style.transformOrigin=((e.clientX-r.left)/r.width*100)+"% "+((e.clientY-r.top)/r.height*100)+"%"};
$("#esizes").onclick=e=>{const b=e.target.closest("button");if(!b)return;size=b.textContent;[...$("#esizes").children,...$("#sizes").children].forEach(c=>c.setAttribute("aria-pressed",c.textContent==size))};
$("#emn").onclick=()=>{qty=Math.max(1,qty-1);$("#q").textContent=$("#eq").textContent=qty};$("#epl").onclick=()=>{qty=Math.min(9,qty+1);$("#q").textContent=$("#eq").textContent=qty};
let rd2=null;
function snap(o,mx=220){const B=new T3.Box3().setFromObject(o.p),v=new T3.Vector3();let a=1e9,b=1e9,c=-1e9,d=-1e9;
 [B.min.x,B.max.x].forEach(X=>[B.min.y,B.max.y].forEach(Y=>[B.min.z,B.max.z].forEach(Z=>{v.set(X,Y,Z).project(cam);const sx=(v.x+1)/2*innerWidth,sy=(1-v.y)/2*innerHeight;a=Math.min(a,sx);c=Math.max(c,sx);b=Math.min(b,sy);d=Math.max(d,sy)})));
 const x0=Math.max(0,a-8),y0=Math.max(0,b-8),bw=Math.min(innerWidth,c+8)-x0,bh=Math.min(innerHeight,d+8)-y0;
 const pr=mx>220?2:1;rd2=rd2||new T3.WebGLRenderer({alpha:true,antialias:true});rd2.setPixelRatio(pr);rd2.setSize(innerWidth,innerHeight);rd2.setClearColor(0x000000,0);
 const vis=[],bg=scene.background,hide=(ob,f)=>{vis.push([ob,ob.visible]);ob.visible=f};
 scene.background=null;scene.children.forEach(ch=>{if(ch===cam||ch.isLight)return;if(ch===o.w.g)ch.children.forEach(k=>hide(k,k===o.p));else hide(ch,false)});
 rd2.render(scene,cam);vis.forEach(z=>z[0].visible=z[1]);scene.background=bg;
 const k=Math.min(1,mx/Math.max(bw*pr,bh*pr)),t=cvs(Math.max(1,Math.round(bw*pr*k)),Math.max(1,Math.round(bh*pr*k)));
 t.getContext("2d").drawImage(rd2.domElement,x0*pr,y0*pr,bw*pr,bh*pr,0,0,t.width,t.height);
 return{url:t.toDataURL("image/png"),x0,y0,bw,bh}}
function addToBag(){const o=cur,th=snap(o),key=o.it.n+"|"+size,a=$("#add"),q=qty;
 a.className="ok";a.textContent="Added to bag ✓";clearTimeout(a._t);a._t=setTimeout(()=>{a.className="";a.textContent="Add to bag"},1600);
 o.lt=.2;setTimeout(()=>o.lt=0,450);if(o.hg&&!still)o.v+=.015;
 const land=()=>{const l=cart.find(x=>x.key==key);if(l)l.qty+=q;else cart.push({key,it:{n:o.it.n,p:o.it.p},size,qty:q,img:th.url});renderCart();if(!still)$("#bagbtn").animate([{transform:"scale(1)"},{transform:"scale(1.35)"},{transform:"scale(1)"}],{duration:380})};
 if(still){land();return}
 const r=$("#bagbtn").getBoundingClientRect(),im=new Image(),sc=th.x0+th.bw/2,sd=th.y0+th.bh/2,ec=r.left+r.width/2,ed=r.top+r.height/2,m=Math.max(th.bw,th.bh),T=(cx,cy,k,g)=>`translate(${cx-th.bw/2}px,${cy-th.bh/2}px) scale(${k}) rotate(${g}deg)`;
 im.src=th.url;im.className="fly";im.style.width=th.bw+"px";im.style.height=th.bh+"px";document.body.appendChild(im);
 im.animate([{transform:T(sc,sd,1,0)},{transform:T((sc+ec)/2,Math.min(sd,ed)-70,.6,-8),offset:.4},{transform:T(ec,ed,Math.min(.2,26/m),-16),opacity:.85}],{duration:900,easing:"cubic-bezier(.45,0,.25,1)",fill:"forwards"}).onfinish=()=>{im.remove();land()}}
$("#add").onclick=addToBag;
$("#bagbtn").onclick=()=>{const c=$("#cart");if(c.hidden&&fOpen)closeF();c.hidden=!c.hidden};
$("#cx").onclick=()=>$("#cart").hidden=true;
$("#lines").onclick=e=>{const b=e.target.closest("button");if(!b)return;const n=+b.dataset.i,l=cart[n];if(b.dataset.a=="x")cart.splice(n,1);else{l.qty+=b.dataset.a=="p"?1:-1;if(l.qty<1)cart.splice(n,1)}renderCart()};
addEventListener("keydown",e=>{if(e.key=="Escape")$("#cart").hidden=true});
renderCart();
addEventListener("keydown",e=>{if(!fOpen)return;if(ext){if(e.key=="Escape")closeExt();return}if(e.key=="Escape")closeF();if(e.key=="ArrowLeft")step(-1);if(e.key=="ArrowRight")step(1)});
const ray=new T3.Raycaster(),mp=new T3.Vector2();
function pick(e){if(fOpen||pre)return null;mp.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mp,cam);const h=ray.intersectObjects(S.walls[idx].list.map(o=>o.p),true)[0];if(!h)return null;let c=h.object;while(c&&!c.userData.o)c=c.parent;return c?c.userData.o:null}
cv.addEventListener("pointermove",e=>{if(fOpen&&cur&&!ext){const r=box2d(cur);$("#more").classList.toggle("on",e.clientX>r.a-20&&e.clientX<r.c+20&&e.clientY>r.b-10&&e.clientY<r.d)}tpx=e.clientX/innerWidth-.5;tpy=e.clientY/innerHeight-.5;const o=pick(e),t=$("#tip");
 if(o!==hov){hov=o;cv.style.cursor=o?"pointer":"default";if(o&&o.hg&&!still)o.v+=(e.clientX>lx?1:-1)*.005}
 lx=e.clientX;t.hidden=!o;if(o){t.innerHTML=esc(o.it.n)+"<em>"+(o.door?"Click to enter":fmt(o.it.p))+"</em>";t.style.transform=`translate(${e.clientX+14}px,${e.clientY+14}px)`}});
cv.addEventListener("click",e=>{if(moved){moved=false;return}const o=pick(e);if(o){if(o.door)enterDoor(o);else openF(o)}});
cv.addEventListener("pointerdown",e=>{if(fOpen||pre)return;drag=e.clientX;moved=false});
addEventListener("pointermove",e=>{if(drag==null)return;const dx=e.clientX-drag;drag=e.clientX;if(Math.abs(dx)>1)moved=true;const m=maxPan(idx);if(!m)return;
 pan=Math.max(-m,Math.min(m,pan-dx/innerWidth*viewW()));if(!hinted){hinted=true;$("#hint").hidden=true}if(!tw)Object.assign(P,roomPose(idx))});
addEventListener("pointerup",()=>{drag=null});
addEventListener("pointercancel",()=>{drag=null});
function resize(){rd.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;if(pre)P.fov=base();else if(!tw)Object.assign(P,fOpen?itemPose(cur):roomPose(idx))}
addEventListener("resize",resize);resize();sync();
const gate=$("#gate");
if (!gate) {
  throw new Error("Required DOM elements not found");
}

gate.addEventListener("pointermove",e=>{tpx=e.clientX/innerWidth-.5;tpy=e.clientY/innerHeight-.5;gate.style.setProperty("--gx",e.clientX/innerWidth*100+"%");gate.style.setProperty("--gy",e.clientY/innerHeight*100+"%")});
function enter(){if(gate.classList.contains("open"))return;gate.classList.add("open");
 to(roomPose(0),still?1:3600,0,()=>{pre=false;gate.remove();wave(S.walls[0])});
 setTimeout(()=>document.body.classList.remove("pre"),still?0:2400)}
gate.onclick=enter;

requestAnimationFrame(t=>{
  loop(t);
  const veil = $("#veil");
  if (veil) veil.style.opacity=0;
  gate.classList.add("show");
  if (window.__enterQueued) enter();
});

})().catch(e=>{console.error("Fatal error:", e);});
