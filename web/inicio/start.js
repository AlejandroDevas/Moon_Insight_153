// The start screen: the Moon in 3D with a ring on every landing site. It shares three.js with the app (Vite bundles
// both pages, so the library is downloaded once) and lives in its own page so the app itself opens straight on a site.
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import * as THREE from 'three';
import { keepForOffline, savedSites } from '../src/offline/keep.js';
import { moonImages, wantsSmallImages } from './moonImages.js';
import { createPinch } from './pinch.js';
import { createSitePicker } from './sitePicker.js';
import { nearestMarker, spreadMarkers } from './spread.js';
const $=id=>document.getElementById(id),rnd=(a,b)=>a+Math.random()*(b-a),KEY='inside-moon-153.lang';
let lang='es';
try{const q=new URLSearchParams(location.search).get('lang'),s=localStorage.getItem(KEY);lang=q==='en'||q==='es'?q:(s==='en'||s==='es'?s:'es');}catch{}
const T={es:{t0:'Polo Sur Lunar',t:'Elige un sitio de aterrizaje',pick:'Elige un sitio',h:[['drag','Arrastra','girar'],['wheel','Rueda','acercar'],['tap','Clic','ver el sitio'],['dbl','Doble clic','entrar']],ht:[['drag','Arrastra','girar'],['dbl','Dos dedos','acercar'],['tap','Toca un sitio','ver su ficha']],go:'Entrar al sitio',ls:'Sitios de aterrizaje',all:'Ver los # sitios',less:'Ocultar la lista',cl:'Cerrar',co:'Coordenadas',key:'Dato clave',sub:'Exploración del Polo Sur Lunar',pl:'Iniciar exploración',err:'No se pudieron cargar los sitios. Comprueba la conexión.',again:'Reintentar',off:'Sin conexión: puedes abrir los sitios que ya visitaste en este dispositivo.',away:'sin guardar',need:'Necesita conexión',flat:'Tu navegador no puede mostrar la Luna en 3D. Elige un sitio de la lista.',w:'O'},
 en:{t0:'Lunar South Pole',t:'Pick a landing site',pick:'Pick a site',h:[['drag','Drag','rotate'],['wheel','Scroll','zoom'],['tap','Click','see details'],['dbl','Double-click','enter']],ht:[['drag','Drag','rotate'],['dbl','Two fingers','zoom'],['tap','Tap a site','see details']],go:'Enter this site',ls:'Landing sites',all:'See the # sites',less:'Hide the list',cl:'Close',co:'Coordinates',key:'Key data',sub:'Lunar South Pole Exploration',pl:'Start exploring',err:'The sites could not be loaded. Check the connection.',again:'Try again',off:'No connection: you can open the sites you already visited on this device.',away:'not saved',need:'Needs a connection',flat:'Your browser cannot show the Moon in 3D. Choose a site from the list.',w:'W'}};
const ICON={drag:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',wheel:'<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 7v4"/>',tap:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',dbl:'<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="8.5"/>'};
const BRIEF={
 'site01-connecting-ridge':{es:{k:'POLO SUR · CRESTA DE ALTA ILUMINACIÓN',d:'Hasta ~90 % de luz (LROC); >70 % a 1 m del suelo',b:'Une los bordes de Shackleton y de Gerlache; hay cráteres en sombra permanente cerca.'},en:{k:'SOUTH POLE · HIGHLY ILLUMINATED RIDGE',d:'Up to ~90 % sunlit (LROC); >70 % at 1 m above ground',b:'Links the rims of Shackleton and de Gerlache craters; permanently shadowed craters nearby.'}},
 'site04-shackleton-rim':{es:{k:'POLO SUR · BORDE DE CRÁTER',d:'Cráter de ~21 km y más de 4 km de profundidad',b:'Interior casi todo en sombra permanente; los picos del borde reciben luz solar.'},en:{k:'SOUTH POLE · CRATER RIM',d:'Crater ~21 km wide, over 4 km deep',b:'Interior almost entirely in permanent shadow; rim peaks receive sunlight.'}},
 'site06-nobile-rim-1':{es:{k:'POLO SUR · BORDE DE CRÁTER',d:'Cráter Nobile de ~79 km de diámetro',b:'La luz y la visibilidad de la Tierra dependen mucho del punto exacto.'},en:{k:'SOUTH POLE · CRATER RIM',d:'Nobile crater, ~79 km across',b:'Light and Earth visibility depend strongly on the exact spot.'}},
 'haworth':{es:{k:'POLO SUR · CRÁTER EN SOMBRA PERMANENTE',d:'Cráter de ~50 km de diámetro',b:'Gran parte del interior no recibe luz solar; zona de búsqueda de hielo de agua.'},en:{k:'SOUTH POLE · PERMANENTLY SHADOWED CRATER',d:'Crater ~50 km across',b:'Much of the interior never sees sunlight; a search area for water ice.'}},
 'site23-malapert-massif':{es:{k:'POLO SUR · MACIZO MONTAÑOSO',d:'Posible resto del borde de la cuenca Polo Sur–Aitken',b:'Montaña alta con buena visibilidad de la Tierra y luz en su borde.'},en:{k:'SOUTH POLE · MOUNTAIN MASSIF',d:'Possible remnant of the South Pole–Aitken basin rim',b:'Tall mountain with good Earth visibility and sunlight on its rim.'}},
'dm2-nobile-rim-2':{es:{k:'POLO SUR · BORDE DE CRÁTER · ARTEMIS III',d:'Segunda región del borde del cráter Nobile',b:'Una de las nueve regiones de NASA (2024); compárala con el Borde de Nobile 1.'},en:{k:'SOUTH POLE · CRATER RIM · ARTEMIS III',d:'Second region on the rim of Nobile crater',b:'One of the nine NASA regions (2024); compare it with Nobile Rim 1.'}},
 'site11-de-gerlache-rim':{es:{k:'POLO SUR · BORDE DE CRÁTER · ARTEMIS III',d:'Cráter de ~32 km junto a Shackleton',b:'Su borde se une a la Cresta de conexión; hay zonas en sombra permanente cerca.'},en:{k:'SOUTH POLE · CRATER RIM · ARTEMIS III',d:'Crater ~32 km wide, next to Shackleton',b:'Its rim joins Connecting Ridge; permanently shadowed areas nearby.'}},
 'site07-peak-near-shackleton':{es:{k:'POLO SUR · PICO · LISTA 2022',d:'Terreno elevado a pocos km de Shackleton',b:'Pico casi en el polo, con cráteres en sombra permanente alrededor.'},en:{k:'SOUTH POLE · PEAK · 2022 LIST',d:'Raised terrain a few km from Shackleton',b:'A peak almost at the pole, with permanently shadowed craters around it.'}},
 'site20-leibnitz-beta-plateau':{es:{k:'POLO SUR · MESETA · LISTA 2022',d:'Meseta alta del terreno montañoso Leibnitz, a ~85° S',b:'Suele ser más llana que la pared de un cráter, pero está lejos de los cráteres con hielo.'},en:{k:'SOUTH POLE · PLATEAU · 2022 LIST',d:'High plateau in the Leibnitz mountains, at ~85° S',b:'Tends to be more level than a crater wall, but is far from the ice craters.'}}};
/* Without 3D graphics (an old browser, or acceleration turned off) the page still has to lead to the sites: nothing is
   drawn or downloaded for the Moon, and the list of sites takes its place (`flat`) */
const rd=(()=>{try{return new THREE.WebGLRenderer({canvas:$('c'),antialias:true});}catch{return null;}})()??{capabilities:{maxTextureSize:0,getMaxAnisotropy:()=>1},setPixelRatio(){},setSize(){},render(){}};
const flat=!rd.domElement;document.body.classList.toggle('flat',flat);
const imageLoader=manager=>flat?{load:()=>new THREE.Texture()}:new THREE.TextureLoader(manager);
rd.setPixelRatio(Math.min(devicePixelRatio,2));
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1,.05,2000);
/* The Moon is centred in the part of the screen that the title and the panel at the bottom leave free */
let shift=0,shiftT=0;
const applyView=()=>cam.setViewOffset(innerWidth,innerHeight,0,shift,innerWidth,innerHeight);
const layout=()=>{shiftT=document.body.classList.contains('intro')?0:innerHeight/2-($('t1').getBoundingClientRect().bottom+$('dock').getBoundingClientRect().top)/2;};
const resize=()=>{rd.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;layout();applyView();};addEventListener('resize',resize);resize();
{const a=[];for(let i=0;i<1500;i++){const u=Math.random()*2-1,t=Math.random()*6.2832,q=Math.sqrt(1-u*u);a.push(q*Math.cos(t)*600,u*600,q*Math.sin(t)*600);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));sc.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:1.4,sizeAttenuation:false})));}
/* `sky` says when the Moon is complete: only then are the craft in orbit fetched, which are an extra */
const IMG=moonImages(wantsSmallImages(window,rd.capabilities.maxTextureSize)),sky=new THREE.LoadingManager(),skyDone=new Promise(done=>{sky.onLoad=done;}); /* listened to from the start: the images may arrive before the rest of this page has run */
const tex=imageLoader(sky).load(IMG.moon);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=rd.capabilities.getMaxAnisotropy();
/* Relieve real (LOLA/NASA) como mapa de normales: la luz del Sol marca cuencas, montañas y cráteres grandes */
const nrm=imageLoader(sky).load(IMG.moon_normal);nrm.anisotropy=rd.capabilities.getMaxAnisotropy();
const R=10,mg=new THREE.Group(),moon=new THREE.Mesh(new THREE.SphereGeometry(R,160,96),new THREE.MeshStandardMaterial({map:tex,normalMap:nrm,normalScale:new THREE.Vector2(1.2,1.2),roughness:1}));
mg.add(moon);
/* Casquetes del polo sur en proyección polar estereográfica (sin el estiramiento del mapa rectangular):
   grande de 45°S al polo (mosaico LROC WAC) y pequeño de 85°S al polo (relieve LOLA de 20 m) */
{const Rm=1737.4,L=imageLoader(sky),an=rd.capabilities.getMaxAnisotropy(),V2=new THREE.Vector2(1.2,1.2);
 const capa=(ext,rf,off,cf,nf)=>{const Rp=R*rf,span=2*Math.atan(ext/(2*Rm)),geo=new THREE.SphereGeometry(Rp,192,40,0,Math.PI*2,Math.PI-span,span),P=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),la=Math.asin(Math.max(-1,Math.min(1,y/Rp))),lo=Math.atan2(z,-x)-Math.PI,c=la+Math.PI/2,r=Math.min(1,2*Rm*Math.tan(c/2)/ext);
   uv.setXY(i,.5+.5*r*Math.sin(lo),.5+.5*r*Math.cos(lo));}
  let missing=2;const ready=()=>{cap.visible=--missing===0;},ct=L.load(cf,ready),cn=L.load(nf,ready); /* until both are here, the globe underneath shows */
  ct.colorSpace=THREE.SRGBColorSpace;ct.anisotropy=cn.anisotropy=an;
  const cap=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:ct,normalMap:cn,normalScale:V2,roughness:1,polygonOffset:true,polygonOffsetFactor:off,polygonOffsetUnits:off}));
  cap.visible=false;mg.add(cap);};
 capa(1439.293,1.0006,-2,IMG.capa_color,IMG.capa_normal);
 capa(151.68,1.0009,-4,IMG.polo_sur_color,IMG.polo_sur_normal);}
sc.add(mg);const dl=new THREE.DirectionalLight(0xffffff,3.2);dl.position.set(30,12,40);sc.add(dl,new THREE.AmbientLight(0xdbe4ff,.5));
/* Misma convención de la textura: longitud 0 en +x, el este hacia -z */
const ll=(la,lo)=>{const f=(90-la)*Math.PI/180,t=(lo+180)*Math.PI/180;return new THREE.Vector3(-Math.sin(f)*Math.cos(t),Math.cos(f),Math.sin(f)*Math.sin(t));};
let S=[],failed=false,saved=null; /* saved: without a connection, the ids of the sites kept on this device; null with one */
const away=i=>saved!==null&&!saved.has(S[i].id);
const picks=[];
const addMarkers=()=>S.forEach((s,i)=>{const v=ll(s.info.lat_deg,s.info.lon_deg);
 const r=new THREE.Mesh(new THREE.RingGeometry(.16,.22,32),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
 r.position.copy(v).multiplyScalar(R*1.012);r.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),v);mg.add(r);
 const p=new THREE.Mesh(new THREE.SphereGeometry(.36,8,8),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
 p.position.copy(r.position);p.userData.i=i;mg.add(p);picks.push(p);
 const t=document.createElement('div');t.className='tag num';t.innerHTML=`<b>${i+1}</b><span></span>`;$('tags').appendChild(t);const w=document.createElementNS('http://www.w3.org/2000/svg','line');$('wires').appendChild(w);Object.assign(s,{ring:r,pick:p,tag:t,wire:w,at:null});});
/* The page answers from the start; the sites come when they come, and a failed attempt can be repeated */
async function loadSites(){failed=false;texts();
 try{const base='../sites/',get=async path=>{const r=await fetch(base+path);if(!r.ok)throw new Error(`${path} (HTTP ${r.status})`);return r.json();},list=await get('index.json');
  const infos=await Promise.all(list.map(s=>get(`${s.id}/info.json`)));
  S=list.map((s,i)=>({id:s.id,info:infos[i]}));addMarkers();}catch(e){console.error(e);failed=true;}
 texts();if(flat&&!failed)picker.open();}
$('errRetry').onclick=loadSites;
/* Does the server answer? `no-store` goes past what this device keeps (offline/worker.js) */
async function checkConnection(){try{await fetch('../sites/index.json',{cache:'no-store'});saved=null;}catch{saved=await savedSites();}texts();}
addEventListener('online',checkConnection);addEventListener('offline',checkConnection);
/* HOME_Z: how close the camera stays while choosing, near enough for the rings around the pole to come apart */
/* overPole: the pole in front, where the sites are; it holds until the visitor drags */
const overPole=()=>({rx:-1.5,ry:mg.rotation.y}),HOME_Z=17,picker=createSitePicker($('sites'),{onSelect:i=>select(i),toggle:$('all'),onToggle:()=>layout()});
function texts(){const L=T[lang];$('err').hidden=!failed;$('errText').textContent=L.err;$('errRetry').textContent=L.again;$('all').hidden=!S.length;$('note').hidden=!flat&&(!saved||failed);$('note').textContent=saved?L.off:L.flat;document.documentElement.lang=lang;document.title='Moon Insight 153 · '+L.pick;$('t0').textContent=L.t0;$('t1').textContent=L.t;$('hints').innerHTML=(matchMedia('(hover:none)').matches?L.ht:L.h).map(([i,k,v])=>`<li><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[i]}</svg><span><b>${k}</b> · ${v}</span></li>`).join('');$('introS').textContent=L.sub;$('play').setAttribute('aria-label',L.pl);$('iCk').textContent=L.co;$('iDk').textContent=L.key;$('x').setAttribute('aria-label',L.cl);$('sites').setAttribute('aria-label',L.ls);
 S.forEach(s=>s.tag.lastChild.textContent=' · '+s.info.sign[lang].title);picker.render(S.map(s=>s.info.sign[lang].title),{show:L.all.replace('#',S.length),hide:L.less},S.map((_,i)=>away(i)?L.away:''));if(sel>=0)fill(sel);layout();}
mg.rotation.set(-.35,.5,0);cam.position.set(0,0,40);
let sel=-1,tgt=null,zoomT=40,down=null,moved=false,started=false;const sp=new THREE.Vector3(),rc=new THREE.Raycaster(),m2=new THREE.Vector2();
/* the numbers are pushed apart when they would cover each other, with a line to the true place; NUM_GAP also leaves each one room for a finger */
const NUM_GAP=44;
function hit(e){const n=nearestMarker(S.map(s=>s.at),e.clientX,e.clientY,NUM_GAP/2);if(n>=0)return n;m2.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);rc.setFromCamera(m2,cam);const h=rc.intersectObjects([moon,...picks])[0];return h&&h.object.userData.i!==undefined?h.object.userData.i:-1;}
function fill(i){const s=S[i],d=s.info,g=d.sign[lang],br=(BRIEF[s.id]||{})[lang]||{k:'',d:'—',b:g.body.split('. ')[0]+'.'};
 $('iK').textContent=br.k;$('iK').style.display=br.k?'inline-block':'none';$('iN').textContent=g.title;
 $('iC').textContent=Math.abs(d.lat_deg).toFixed(2)+'° S, '+Math.abs(d.lon_deg).toFixed(2)+'° '+(d.lon_deg<0?T[lang].w:'E');$('iD').textContent=br.d;$('iB').textContent=br.b;$('go').disabled=away(i);$('go').textContent=away(i)?T[lang].need:T[lang].go;}
function select(i){sel=i;const v=ll(S[i].info.lat_deg,S[i].info.lon_deg);tgt={rx:Math.atan2(v.y,Math.hypot(v.x,v.z)),ry:Math.atan2(-v.x,v.z)};zoomT=11.6;fill(i);$('info').style.display='block';document.body.classList.add('chosen');picker.select(i);layout();}
/* Entering a site: the camera dives towards it while the screen fades to the colour of the app's loading screen, so the
   two pages read as one movement (no animation for those who asked for less motion) */
let leaving=false;
const enter=i=>{if(leaving||away(i))return;leaving=true;try{localStorage.setItem(KEY,lang);}catch{}
 const go='../index.html?site='+encodeURIComponent(S[i].id)+'&lang='+lang;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){location.href=go;return;}
 const v=ll(S[i].info.lat_deg,S[i].info.lon_deg);tgt={rx:Math.atan2(v.y,Math.hypot(v.x,v.z)),ry:Math.atan2(-v.x,v.z)};zoomT=10.4;
 document.body.classList.add('leaving');setTimeout(()=>{location.href=go;},700);};
const close=()=>{sel=-1;tgt=overPole();zoomT=HOME_Z;$('info').style.display='none';document.body.classList.remove('chosen');picker.select(-1);if(flat)picker.open();layout();};$('x').onclick=close;$('go').onclick=()=>{if(sel>=0)enter(sel);};
/* Play: de la Luna completa gira y se acerca al polo sur, y aparecen los sitios */
function startPlay(){if(started)return;started=true;document.body.classList.remove('intro');$('intro').classList.add('off');setTimeout(()=>{$('intro').style.display='none';},700);
 tgt=overPole();zoomT=HOME_Z;layout();}
addEventListener('keydown',e=>{if(!started){if(e.key==='Enter'||e.key===' '){e.preventDefault();startPlay();}return;}if(sel<0)return;if(e.key==='Enter'&&!e.target.closest?.('button'))enter(sel);else if(e.key==='Escape')close();});
addEventListener('keydown',e=>{if(e.key==='Escape'&&picker.isOpen()){picker.close();$('all').focus();}});
$('lang').onclick=()=>{lang=lang==='es'?'en':'es';try{localStorage.setItem(KEY,lang);}catch{}texts();};
const cv=$('c');
const pinch=createPinch({surface:R,min:11.3,max:40});
cv.addEventListener('pointerdown',e=>{picker.close();if(started)pinch.down(e.pointerId,e.clientX,e.clientY,cam.position.z);down=pinch.active()?null:{x:e.clientX,y:e.clientY};moved=false;});
addEventListener('pointercancel',e=>{pinch.up(e.pointerId);down=null;});
cv.addEventListener('pointermove',e=>{const z=pinch.move(e.pointerId,e.clientX,e.clientY);if(z!==null){zoomT=z;return;}if(!down){if(e.pointerType==='mouse')cv.style.cursor=started&&hit(e)>=0?'pointer':'';return;}const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
 if(moved){tgt=null;mg.rotation.y+=dx*.006*(cam.position.z/28);mg.rotation.x=Math.max(-1.57,Math.min(1.57,mg.rotation.x+dy*.006*(cam.position.z/28)));down={x:e.clientX,y:e.clientY};}});
let last=null; /* doble toque en pantallas táctiles; el ratón usa el evento dblclick */
addEventListener('pointerup',e=>{pinch.up(e.pointerId);if(down&&!moved&&started){const i=hit(e);if(i>=0){if(last&&last.i===i&&e.timeStamp-last.t<450)enter(i);else select(i);last={i,t:e.timeStamp};}}down=null;});
cv.addEventListener('dblclick',e=>{if(!started)return;const i=hit(e);if(i>=0)enter(i);});
cv.addEventListener('wheel',e=>{zoomT=Math.max(11.3,Math.min(40,zoomT+e.deltaY*.02));},{passive:true});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/* Naves NASA de referencia en órbita: LRO (la sonda que cartografió el polo) y Gateway (estación de Artemis).
   Tamaño muy exagerado y órbitas esquemáticas; el Gateway sigue una órbita NRHO, que pasa cerca del polo norte y se aleja sobre el sur. */
const ORB_TXT={es:{lro:'LRO · sonda cartográfica',gw:'Gateway · órbita NRHO'},en:{lro:'LRO · mapping orbiter',gw:'Gateway · NRHO orbit'}};
const kep=(M,e)=>{let E=M;for(let i=0;i<6;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));return 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2));};
const ux=new THREE.Vector3(Math.cos(.7),0,Math.sin(.7)),uy=new THREE.Vector3(0,1,0);
const ORB=[
 {key:'lro',url:'../models/lro-orbiter.glb',size:.6,period:36,phase:1.3,at(m){const a=R*1.17;return new THREE.Vector3().addScaledVector(ux,a*Math.cos(m)).addScaledVector(uy,a*Math.sin(m));}},
 {key:'gw',url:'../models/gateway-core.glb',size:1.1,period:80,phase:0,at(m){const pe=R*1.4,ap=R*2.05,a=(pe+ap)/2,e=(ap-pe)/(ap+pe),nu=kep(m,e),r=a*(1-e*e)/(1+e*Math.cos(nu));return new THREE.Vector3().addScaledVector(uy,r*Math.cos(nu)).addScaledVector(ux,r*Math.sin(nu));}}];
ORB.forEach(o=>{const pts=[];for(let i=0;i<=180;i++)pts.push(o.at(i/180*Math.PI*2));
 sc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x8aa0c4,transparent:true,opacity:.28})));
 o.tag=document.createElement('div');o.tag.className='tag';o.tag.style.display='none';$('tags').appendChild(o.tag);});
skyDone.then(async()=>{try{
 const [{GLTFLoader},{DRACOLoader}]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/loaders/DRACOLoader.js')]);
 const dr=new DRACOLoader();dr.setDecoderPath('../draco/');const gl=new GLTFLoader();gl.setDRACOLoader(dr);
 await Promise.all(ORB.map(async o=>{try{const m=(await gl.loadAsync(o.url)).scene,b=new THREE.Box3().setFromObject(m),sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
  m.position.sub(c);const h=new THREE.Group();h.add(m);h.scale.setScalar(o.size/Math.max(sz.x,sz.y,sz.z));h.visible=false;sc.add(h);o.obj=h;}catch(e){console.warn('Modelo NASA no cargado:',o.url,e);}}));
 dr.dispose();}catch(e){console.warn('Naves en órbita no disponibles',e);}});
const cl=new THREE.Vector3();
function orbitStep(t){ORB.forEach(o=>{const m=o.phase+t/o.period*Math.PI*2,p=o.at(m);
 if(o.obj){o.obj.visible=true;o.obj.position.copy(p);o.obj.lookAt(0,0,0);}
 const d=cam.position.clone().sub(p),k=Math.max(0,Math.min(1,-p.dot(d)/d.dot(d)));cl.copy(p).addScaledVector(d,k);
 const hidden=!o.obj||cl.length()<R,q=p.clone().project(cam);
 o.tag.style.display=started&&!hidden&&cam.position.z<34?'block':'none';
 if(o.txt!==lang){o.tag.textContent=ORB_TXT[lang][o.key];o.txt=lang;}
 o.tag.style.left=((q.x+1)/2*innerWidth)+'px';o.tag.style.top=((1-q.y)/2*innerHeight)+'px';});}
(function tick(){
 if(tgt){mg.rotation.x+=(tgt.rx-mg.rotation.x)*.08;mg.rotation.y+=wrap(tgt.ry-mg.rotation.y)*.08;}else if(!down&&!started)mg.rotation.y+=.0012; /* it stays still while choosing: a moving ring is hard to tap */
 cam.position.z+=(zoomT-cam.position.z)*.08;
 if(Math.abs(shiftT-shift)>.5){shift+=(shiftT-shift)*.1;applyView();}
 const k=Math.max(.06,Math.min(1.2,(cam.position.z-10)/16));
 S.forEach((s,i)=>{s.ring.scale.setScalar(k*(i===sel?1.4:.4));s.pick.scale.setScalar(k);s.ring.material.color.set(i===sel?0xd4ad5b:0xffffff);
  s.ring.getWorldPosition(sp);const front=sp.clone().normalize().dot(cam.position.clone().normalize())>.15,q=sp.clone().project(cam);
  s.spot=started&&front&&(cam.position.z<24||i===sel)?{x:(q.x+1)/2*innerWidth,y:(1-q.y)/2*innerHeight}:null;});
 const seen=S.filter(s=>s.spot),placed=spreadMarkers(seen.map(s=>s.spot),NUM_GAP);
 S.forEach((s,i)=>{s.at=s.spot?placed[seen.indexOf(s)]:null;s.tag.style.display=s.wire.style.display=s.at?'':'none';if(!s.at)return;
  s.tag.style.left=s.at.x+'px';s.tag.style.top=s.at.y+'px';s.tag.className='tag num'+(i===sel?' on':'');
  s.wire.setAttribute('x1',s.spot.x);s.wire.setAttribute('y1',s.spot.y);s.wire.setAttribute('x2',s.at.x);s.wire.setAttribute('y2',s.at.y);});
 orbitStep(performance.now()/1000);
 rd.render(sc,cam);requestAnimationFrame(tick);})();
$('play').onclick=startPlay;$('play').focus();
loadSites();
checkConnection();
if(import.meta.env.PROD)addEventListener('load',()=>keepForOffline('../sw.js'));
