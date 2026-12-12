/* venue_shops.js — "Main Street", reserved block (3,4) centred at (23,69).
   Two walk-in shops facing the park street (-z):
     • Nest & Paw  (x≈15)  home goods → S.decor, shown at home through window.HOME_DECOR
     • The Barkery (x≈31)  dog bakery → the dog eats at the pup table on the patio
   Plus string lights, benches, planters and a little garden behind.
   Also exports window.SHOP_HOOKS for index.html (see bottom of file). */
(function(){
'use strict';
if(!window.THREE)return;
const T=THREE,PI=Math.PI,TAU=PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k;
const angD=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d};
const cl100=v=>clamp(v,0,100);
const V=(x,y,z)=>new T.Vector3(x,y,z);
function rng(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ───────────────── catalogue data ───────────────── */
const DECOR=[
  {id:'bed_donut',name:'Cloud donut bed',kind:'bed',price:45,nap:.03,sw:'#e6a995',blurb:'A squishy ring of a bed. Perfect for curling up into a cinnamon roll.',fx:'Naps here lift joy a little.'},
  {id:'bed_plaid',name:'Plaid bolster bed',kind:'bed',price:65,nap:.04,sw:'#3f7e8a',blurb:'Three plump bolsters for chin-resting. Very serious napping.',fx:'Naps here lift joy.'},
  {id:'bed_cave',name:'Snuggle cave',kind:'bed',price:85,nap:.055,sw:'#8f78a8',blurb:'A hooded hideaway. Burrowers sleep deepest.',fx:'Naps here lift joy nicely.'},
  {id:'bed_canopy',name:'Little four-poster',kind:'bed',price:140,nap:.07,sw:'#d8634f',blurb:'For the pup who is, frankly, royalty.',fx:'The comfiest naps in town.'},
  {id:'rug_sun',name:'Woven sun rug',kind:'rug',price:30,sw:'#e9b94f',blurb:'Warm rings of mustard and coral. Sunbeam not included.'},
  {id:'rug_check',name:'Teal checker rug',kind:'rug',price:40,sw:'#3f7e8a',blurb:'Crisp checks that hide muddy paws surprisingly well.'},
  {id:'rug_paw',name:'Paw-print rug',kind:'rug',price:55,sw:'#d8634f',blurb:'Someone walked all over this rug. On purpose.'},
  {id:'plant_fig',name:'Fiddle-leaf fig',kind:'floor',price:25,sw:'#5f8f4a',blurb:'Big glossy leaves. Please do not let anyone dig in the pot.'},
  {id:'plant_cacti',name:'Cactus trio',kind:'floor',price:18,sw:'#6f9a55',blurb:'Three tiny cacti on a tray. Look, do not sniff.'},
  {id:'lamp',name:'Mushroom lamp',kind:'floor',price:35,sw:'#f3dcaa',blurb:'A spotty toadstool that glows like a storybook.'},
  {id:'basket',name:'Toy basket',kind:'floor',price:30,sw:'#c89a5a',blurb:'Full of squeakers and ropes.',fx:'{dog} will raid it for a game now and then.'},
  {id:'chair',name:'Cosy armchair',kind:'floor',price:110,sw:'#c9644f',blurb:'Deep, soft and slightly too small for two. Perfect.'},
  {id:'books',name:'Bookshelf',kind:'floor',price:90,tall:1,sw:'#8b6448',blurb:'Stories, a globe and a very small plant.'},
  {id:'tank',name:'Fish tank',kind:'floor',price:120,sw:'#8ccbe0',blurb:'Three goldfish with big opinions.',fx:'{dog} will sit and watch the fish sometimes.'},
  {id:'doghouse',name:'Dog house',kind:'floor',price:130,sw:'#c8463a',blurb:'A proper little house with a name plate. Indoors, naturally.'},
  {id:'art_dog',name:'“Good Dog” print',kind:'wall',price:20,sw:'#f6efe2',blurb:'A reminder, in case anyone forgets.'},
  {id:'art_sun',name:'Sunset painting',kind:'wall',price:35,sw:'#e9a06a',blurb:'A hilltop, a sunset and one small dog admiring it.'},
];
const ITEM={};DECOR.forEach(d=>ITEM[d.id]=d);
const KIND_LABEL={bed:'Dog beds',rug:'Rugs',floor:'Furniture & plants',wall:'Wall art'};

const TREATS=[
  {id:'bone',name:'Bone cookie',price:3,boost:{full:6},bond:1,dur:3.4,sw:'#d9a66b',blurb:'Crunchy oat-and-pumpkin bone. A classic for a reason.'},
  {id:'pup',name:'Pupcake',price:5,boost:{joy:12,full:4},bond:.5,dur:4,sw:'#f2a3b5',blurb:'Carrot sponge with yoghurt frosting. No sugar, all wag.'},
  {id:'tart',name:'Peanut-butter tart',price:7,boost:{energy:18,full:8},bond:.5,dur:4.4,sw:'#9a5a2a',blurb:'Peanut butter and banana in a crumbly crust. Rocket fuel.'},
  {id:'cake',name:'Birthday cake',price:18,boost:{joy:20,full:10,energy:6},bond:2,dur:5.6,party:1,sw:'#f6efe2',blurb:'Two tiers, one candle and a party on the patio.'},
];
const TREAT={};TREATS.forEach(t=>TREAT[t.id]=t);
const BOOST_NAME={joy:'joy',full:'full',energy:'energy'};
const boostText=t=>Object.entries(t.boost).map(([k,v])=>`${BOOST_NAME[k]} +${v}`).concat(t.bond>=1?[`bond +${t.bond}`]:[]).join(' · ');

/* home slots (home room x,z ∈ [-5,5], camera sits at +z looking -z) */
const SLOTS={
  bed:{kind:'bed',label:'Dog bed spot',x:-3.2,z:.6,ry:PI/2,sc:1.1},
  rug:{kind:'rug',label:'Living-room rug',x:0,z:.4,ry:0,sc:2},
  nook:{kind:'floor',label:'Under the window',wx:1.2,wz:-4.97,fx:0,fz:1,noTall:1},
  side:{kind:'floor',label:'Right-hand wall',wx:4.97,wz:-.35,fx:-1,fz:0},
  cornerL:{kind:'floor',label:'Front-left corner',x:-3.85,z:2.75,ry:PI/2},
  cornerR:{kind:'floor',label:'Front-right corner',x:3.85,z:3.0,ry:-PI/2},
  wallBack:{kind:'wall',label:'Wall beside the window',x:-.95,y:2.2,z:-4.93,ry:0},
  wallLeft:{kind:'wall',label:'Left wall',x:-4.93,y:2.15,z:-1.6,ry:PI/2},
};
const SLOT_ORDER=['bed','rug','nook','side','cornerL','cornerR','wallBack','wallLeft'];

/* ───────────────── save helpers ───────────────── */
function ensureDecor(S){if(!S.decor||typeof S.decor!=='object')S.decor={};const d=S.decor;
  if(!Array.isArray(d.owned))d.owned=[];d.owned=d.owned.filter((id,i,a)=>ITEM[id]&&a.indexOf(id)===i);
  if(!d.placed||typeof d.placed!=='object')d.placed={};
  for(const k of Object.keys(d.placed)){const it=ITEM[d.placed[k]];if(!SLOTS[k]||!it||!d.owned.includes(it.id)||it.kind!==SLOTS[k].kind)delete d.placed[k]}
  return d}
function ensureShops(S){if(!S.shops||typeof S.shops!=='object')S.shops={};const s=S.shops;if(!s.met)s.met={};if(!s.treats)s.treats={};s.cakes=s.cakes|0;return s}

/* ───────────────── geometry + merge builder ───────────────── */
let GEO=null;
function geos(){if(GEO)return GEO;
  const tri=new T.Shape();tri.moveTo(-1,0);tri.lineTo(1,0);tri.lineTo(0,1);tri.closePath();
  const prism=new T.ExtrudeGeometry(tri,{depth:1,bevelEnabled:false});prism.translate(0,0,-.5);
  GEO={BX:new T.BoxGeometry(1,1,1),CY:new T.CylinderGeometry(1,1,1,16),CYT:new T.CylinderGeometry(1,.78,1,16),CYR:new T.CylinderGeometry(.82,1,1,16),
    CONE:new T.ConeGeometry(1,1,16),SP:new T.SphereGeometry(1,14,10),SPL:new T.SphereGeometry(1,8,6),IC:new T.IcosahedronGeometry(1,0),
    TOR:new T.TorusGeometry(1,.3,8,24),DOME:new T.SphereGeometry(1,16,8,0,TAU,0,PI/2),HDOME:new T.SphereGeometry(1,16,8,0,PI,0,PI/2),PRISM:prism,PL:new T.PlaneGeometry(1,1),DISC:new T.CylinderGeometry(1,1,1,48)};
  return GEO}
const _t=new T.Vector3(),_s=new T.Vector3(),_q=new T.Quaternion(),_e=new T.Euler(),_a=new T.Vector3(),_nm=new T.Matrix3(),_c=new T.Color(),UPV=new T.Vector3(0,1,0);
function Bld(){
  const B={p:[],n:[],c:[],u:[],i:[]},st=[],g=geos();let par=new T.Matrix4(),uvr=null;
  function put(geo,col,m){m.premultiply(par);const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,base=B.p.length/3;_nm.getNormalMatrix(m);_c.setHex(col);
    for(let k=0;k<P.count;k++){_a.fromBufferAttribute(P,k).applyMatrix4(m);B.p.push(_a.x,_a.y,_a.z);_a.fromBufferAttribute(N,k).applyMatrix3(_nm).normalize();B.n.push(_a.x,_a.y,_a.z);B.c.push(_c.r,_c.g,_c.b);
      if(uvr&&U)B.u.push(uvr[0]+U.getX(k)*(uvr[2]-uvr[0]),uvr[1]+U.getY(k)*(uvr[3]-uvr[1]));else B.u.push(0,0)}
    const I=geo.index;if(I)for(let k=0;k<I.count;k++)B.i.push(base+I.getX(k));else for(let k=0;k<P.count;k++)B.i.push(base+k);return o}
  const mat=(x,y,z,sx,sy,sz,rx,ry,rz)=>{_e.set(rx||0,ry||0,rz||0);_q.setFromEuler(_e);return new T.Matrix4().compose(_t.set(x,y,z),_q,_s.set(sx,sy,sz))};
  const add=(geo,col,x,y,z,sx,sy,sz,rx,ry,rz)=>put(geo,col,mat(x,y,z,sx,sy==null?sx:sy,sz==null?sx:sz,rx,ry,rz));
  const o={g,add,
    box:(w,h,d,col,x,y,z,rx,ry,rz)=>add(g.BX,col,x,y,z,w,h,d,rx,ry,rz),
    cyl:(r,h,col,x,y,z,rx,ry,rz,geo)=>add(geo||g.CY,col,x,y,z,r,h,r,rx,ry,rz),
    ball:(r,col,x,y,z,sy,sz,geo)=>add(geo||g.SP,col,x,y,z,r,r*(sy==null?1:sy),r*(sz==null?1:sz)),
    seg:(a,b,th,col)=>{const d=new T.Vector3().subVectors(b,a),len=d.length();_q.setFromUnitVectors(UPV,d.normalize());
      return put(g.BX,col,new T.Matrix4().compose(new T.Vector3().addVectors(a,b).multiplyScalar(.5),_q.clone(),new T.Vector3(th,len,th)))},
    quad:(w,h,x,y,z,ry,rect,rx)=>{uvr=rect;put(g.PL,0xffffff,mat(x,y,z,w,h,1,rx||0,ry||0,0));uvr=null;return o},
    push:(x,y,z,ry,s,rx,rz)=>{st.push(par);const S=s||1;par=par.clone().multiply(mat(x,y,z,S,S,S,rx||0,ry||0,rz||0));return o},
    pop:()=>{par=st.pop()||new T.Matrix4();return o},
    count:()=>B.i.length,
    geo:()=>{const G2=new T.BufferGeometry();G2.setAttribute('position',new T.Float32BufferAttribute(B.p,3));G2.setAttribute('normal',new T.Float32BufferAttribute(B.n,3));
      G2.setAttribute('color',new T.Float32BufferAttribute(B.c,3));G2.setAttribute('uv',new T.Float32BufferAttribute(B.u,2));G2.setIndex(B.i);G2.computeBoundingSphere();G2.computeBoundingBox();return G2},
    mesh:(m,parent,cast)=>{if(!B.i.length)return null;const me=new T.Mesh(o.geo(),m);me.castShadow=!!cast;me.receiveShadow=true;if(parent)parent.add(me);return me}};
  return o}

/* materials: created lazily, first call happens inside build() (so the seasons patch sees them) */
let MATS=null;
function mats(){if(MATS)return MATS;const gm=findGradient();
  const toon=o=>new T.MeshToonMaterial(Object.assign(gm?{gradientMap:gm}:{},o));
  MATS={vc:toon({vertexColors:true,side:T.DoubleSide}),
    glass:toon({vertexColors:true,transparent:true,opacity:.3,depthWrite:false}),
    glow:new T.MeshBasicMaterial({vertexColors:true}),
    glowA:new T.MeshBasicMaterial({vertexColors:true}),glowB:new T.MeshBasicMaterial({vertexColors:true}),
    toon};
  return MATS}
let GM=null;function findGradient(){return GM}

/* ───────────────── canvas helpers ───────────────── */
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new T.CanvasTexture(cv);
  try{if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('700 40px Caveat'),document.fonts.load('800 20px Nunito')]).then(()=>{const c=cv.getContext('2d');c.clearRect(0,0,w,h);draw(c,w,h);t.needsUpdate=true}).catch(()=>{})}catch(e){}
  return t}
function dogDoodle(c,x,y,s,col){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=col;
  c.beginPath();c.ellipse(0,20,34,22,0,0,TAU);c.fill();c.beginPath();c.arc(30,-8,18,0,TAU);c.fill();
  c.beginPath();c.ellipse(22,-18,7,14,-.5,0,TAU);c.fill();c.beginPath();c.ellipse(46,-4,10,7,0,0,TAU);c.fill();
  c.fillRect(-26,30,9,20);c.fillRect(14,30,9,20);c.beginPath();c.moveTo(-32,12);c.quadraticCurveTo(-52,-6,-46,-14);c.lineWidth=7;c.strokeStyle=col;c.stroke();c.restore()}
let ART=null;
function artTex(id){ART=ART||{};if(ART[id])return ART[id];
  if(id==='art_dog')ART[id]=canvasTex(256,340,(c,W,H)=>{c.fillStyle='#f6efe2';c.fillRect(0,0,W,H);c.fillStyle='rgba(243,201,90,.35)';c.beginPath();c.arc(W/2,140,92,0,TAU);c.fill();
    dogDoodle(c,112,150,1.6,'#d8634f');c.fillStyle='#3a3140';c.font='700 64px Caveat, cursive';c.textAlign='center';c.fillText('Good Dog',W/2,292)});
  else ART[id]=canvasTex(352,256,(c,W,H)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#e98a6a');g.addColorStop(.55,'#f3c95a');g.addColorStop(1,'#f6e2b0');c.fillStyle=g;c.fillRect(0,0,W,H);
    c.fillStyle='#fbe9b8';c.beginPath();c.arc(W*.62,H*.52,42,0,TAU);c.fill();c.fillStyle='#6f9a8a';c.beginPath();c.moveTo(0,H*.72);c.quadraticCurveTo(W*.3,H*.5,W*.6,H*.7);c.quadraticCurveTo(W*.85,H*.85,W,H*.66);c.lineTo(W,H);c.lineTo(0,H);c.fill();
    c.fillStyle='#3f7e8a';c.beginPath();c.moveTo(0,H*.86);c.quadraticCurveTo(W*.5,H*.7,W,H*.9);c.lineTo(W,H);c.lineTo(0,H);c.fill();dogDoodle(c,W*.3,H*.6,.55,'#3a3140')});
  return ART[id]}

/* ───────────────── 3D models (front faces +z, base at y=0; wall art is centred) ───────────────── */
const MODEL={
  bed_donut(k){const b=k.b,g=b.g;b.add(g.TOR,0xd98f7a,0,.06,0,.55,.55,.35,-PI/2);b.add(g.TOR,0xe6a995,0,.17,0,.5,.5,.5,-PI/2);b.cyl(.48,.1,0xf6efe2,0,.08,0);
    b.box(.2,.05,.06,0xf3c95a,.18,.16,.12,0,.5,0);[-1,1].forEach(s=>b.ball(.04,0xf3c95a,.18+s*.085*Math.cos(.5),.16,.12-s*.085*Math.sin(.5)));return{h:.33,w:1.3,d:1.3}},
  bed_plaid(k){const b=k.b,c1=0x3f7e8a,c2=0xd8634f,cr=0xf6efe2;b.box(1.1,.1,.86,c1,0,.05,0);b.cyl(.15,1.12,c2,0,.2,-.34,0,0,PI/2);
    [-1,1].forEach(s=>b.cyl(.13,.72,c2,s*.49,.17,.06,PI/2));b.box(.8,.07,.64,cr,0,.13,.07);
    [-.25,0,.25].forEach(x=>b.box(.05,.075,.64,c1,x,.131,.07));[-.12,.1,.3].forEach(z=>b.box(.8,.076,.04,c2,0,.133,z));return{h:.36,w:1.12,d:.9}},
  bed_cave(k){const b=k.b,g=b.g;b.cyl(.58,.12,0x8f78a8,0,.06,0);b.cyl(.5,.06,0xe9dff0,0,.13,0);b.add(g.HDOME,0x8f78a8,0,.06,0,.62,.66,.62,0,PI,0);
    b.add(g.TOR,0xe9dff0,0,.06,0,.62,.62,.3);b.ball(.08,0xf6efe2,0,.74,-.18);b.ball(.07,0xf3c95a,.22,.17,.2,.5);return{h:.78,w:1.25,d:1.2}},
  bed_canopy(k){const b=k.b,w=0xb07a52,cr=0xf6efe2,co=0xd8634f;b.box(1.22,.08,.96,w,0,.04,0);b.box(1.08,.07,.84,cr,0,.115,0);b.box(.5,.09,.22,0xf2a3b5,0,.18,-.3);
    for(const sx of[-1,1])for(const sz of[-1,1]){b.cyl(.035,1.32,w,sx*.58,.66,sz*.45);b.ball(.055,0xf3c95a,sx*.58,1.36,sz*.45)}
    b.box(1.24,.05,.98,co,0,1.3,0);for(let i=0;i<7;i++){b.ball(.095,i%2?cr:co,-.54+i*.18,1.24,.49,.9,.3);b.ball(.095,i%2?cr:co,-.54+i*.18,1.24,-.49,.9,.3)}
    for(const sx of[-1,1]){for(let i=0;i<5;i++)b.ball(.095,i%2?cr:co,sx*.61,1.24,-.36+i*.18,.9,1,b.g.SP);b.box(.03,.9,.18,cr,sx*.6,.85,-.4,0,0,sx*.06)}
    return{h:1.42,w:1.25,d:1.0}},
  rug_sun(k){const b=k.b,D=b.g.DISC;b.cyl(1,.02,0xe9b94f,0,.01,0,0,0,0,D);b.cyl(.8,.022,0xd8634f,0,.011,0,0,0,0,D);b.cyl(.58,.024,0xf6efe2,0,.012,0,0,0,0,D);b.cyl(.32,.026,0xe9b94f,0,.013,0,0,0,0,D);b.cyl(.12,.028,0xd8634f,0,.014,0,0,0,0,D);
    for(let i=0;i<20;i++){const a=i/20*TAU;b.box(.05,.012,.12,0xd8634f,Math.cos(a)*1.04,.006,Math.sin(a)*1.04,0,-a+PI/2,0)}return{h:.03,w:2.1,d:2.1,flat:1}},
  rug_check(k){const b=k.b;b.box(1.6,.02,2.0,0xf6efe2,0,.01,0);for(let ix=0;ix<4;ix++)for(let iz=0;iz<5;iz++)if((ix+iz)%2)b.box(.36,.022,.36,0x3f7e8a,-.6+ix*.4,.011,-.8+iz*.4);
    [-1,1].forEach(s=>{b.box(1.6,.024,.05,0x2f5f6a,0,.012,s*.98);b.box(.05,.024,2.0,0x2f5f6a,s*.78,.012,0);for(let i=0;i<9;i++)b.box(.03,.012,.12,0xe8dcc6,-.64+i*.16,.006,s*1.06)});return{h:.03,w:1.6,d:2.2,flat:1}},
  rug_paw(k){const b=k.b;b.add(b.g.DISC,0xd8634f,0,.01,0,1,.02,.75);b.add(b.g.DISC,0xe58a72,0,.011,0,.88,.022,.64);
    [[-.48,.18,.3],[.02,-.16,-.2],[.5,.2,.4]].forEach(([x,z,r])=>{b.push(x,0,z,r);b.add(b.g.CY,0xf6efe2,0,.012,.05,.13,.024,.1);
      for(let t=0;t<4;t++){const a=-PI*.8+t*PI*.2;b.add(b.g.CY,0xf6efe2,Math.cos(a)*.16,.012,.05+Math.sin(a)*.16,.045,.024,.055)}b.pop()});return{h:.03,w:2,d:1.5,flat:1}},
  plant_fig(k){const b=k.b;b.cyl(.22,.36,0xc4704a,0,.18,0,0,0,0,b.g.CYT);b.cyl(.2,.03,0x5a4334,0,.355,0);b.cyl(.025,.95,0x7b5b46,0,.82,0);
    for(let i=0;i<12;i++){const a=i*2.4,y=.72+i*.06,r=.1+(i%3)*.04;b.add(b.g.SP,i%2?0x5f8f4a:0x79a85a,Math.cos(a)*r,y,Math.sin(a)*r,.13,.2,.045,.35*Math.cos(a),-a+PI/2,.45*Math.sin(a))}
    return{h:1.45,w:.6,d:.6}},
  plant_cacti(k){const b=k.b;b.box(.64,.05,.24,0x9a6b47,0,.025,0);
    [[-.2,.24,0xd8634f],[0,.34,0xf6efe2],[.2,.18,0x3f7e8a]].forEach(([x,h,c],i)=>{b.cyl(.075,.12,c,x,.11,0,0,0,0,b.g.CYT);b.cyl(.05,h,0x6f9a55,x,.17+h/2,0);b.ball(.05,0x6f9a55,x,.17+h,0);
      if(i===1){b.cyl(.028,.1,0x6f9a55,x+.065,.33,0,0,0,-.9);b.cyl(.026,.08,0x6f9a55,x+.1,.38,0)}b.ball(.025,i===2?0xf3c95a:0xf2a3b5,x,.17+h+.045,0)});return{h:.6,w:.66,d:.3}},
  lamp(k){const b=k.b;b.cyl(.2,.04,0x3a3140,0,.02,0);b.cyl(.025,1.22,0xc9a25a,0,.64,0);b.add(b.g.DOME,0xd8634f,0,1.22,0,.36,.26,.36);
    for(let i=0;i<8;i++){const a=i*.8,rr=i%2?.26:.16,y=1.22+Math.sqrt(Math.max(0,1-(rr/.36)**2))*.26;b.ball(.04,0xf6efe2,Math.cos(a)*rr,y,Math.sin(a)*rr,.45)}
    k.glow.ball(.1,0xffe2a8,0,1.19,0,.7);k.glow.cyl(.33,.01,0xfff0c8,0,1.215,0);return{h:1.5,w:.72,d:.72}},
  basket(k){const b=k.b,g=b.g,wv=0xa77a43;b.cyl(.32,.3,0xc89a5a,0,.15,0,0,0,0,g.CYT);[.05,.13,.21,.29].forEach(y=>{const r=.25+.07*y/.3;b.add(g.TOR,wv,0,y,0,r,r,.25,-PI/2)});
    [-1,1].forEach(s=>b.add(g.TOR,wv,s*.29,.3,0,.12,.12,.3,0,PI/2,0));
    b.ball(.09,0xf3c95a,-.12,.32,.06);b.cyl(.035,.32,0xd8634f,.08,.36,-.06,0,0,.7);b.cyl(.037,.08,0xf6efe2,.08,.36,-.06,0,0,.7);
    b.box(.16,.04,.05,0xf6efe2,.02,.34,.14,0,.5,.3);b.ball(.07,0xf3c95a,.16,.33,.06);b.ball(.045,0xf3c95a,.18,.41,.09);b.ball(.022,0xd8634f,.2,.41,.13,.6);return{h:.5,w:.76,d:.76}},
  chair(k){const b=k.b,c=0xc9644f,c2=0xd97b62,w=0x7b5b46;for(const sx of[-1,1])for(const sz of[-1,1])b.cyl(.035,.14,w,sx*.36,.07,sz*.3,0,0,0,b.g.CYT);
    b.box(.92,.32,.78,c,0,.3,0);b.box(.62,.14,.62,c2,0,.52,.06);b.box(.92,.66,.2,c,0,.74,-.3,-.1);b.cyl(.1,.92,c2,0,1.06,-.33,0,0,PI/2);
    for(const sx of[-1,1]){b.box(.16,.5,.78,c,sx*.42,.42,0);b.cyl(.09,.78,c2,sx*.42,.68,0,PI/2)}
    b.box(.34,.02,.5,0xf6efe2,.42,.78,.06);b.box(.02,.34,.5,0xf6efe2,.52,.6,.06);b.box(.36,.3,.1,0xf3c95a,-.12,.74,-.16,-.25,0,.15);return{h:1.16,w:1.0,d:.8}},
  books(k){const b=k.b,w=0x8b6448,wd=0x6e4e38,R=rng(7),cols=[0xd8634f,0x3f7e8a,0xe8b36a,0x7d6aa8,0xefe3cf,0x6f9a4c,0x2f5f8a];
    b.box(.06,1.7,.4,w,-.57,.85,0);b.box(.06,1.7,.4,w,.57,.85,0);b.box(1.22,.06,.42,w,0,1.7,0);b.box(1.2,.08,.4,w,0,.04,0);b.box(1.14,1.64,.03,wd,0,.85,-.185);
    [.44,.86,1.28].forEach(y=>b.box(1.1,.04,.38,w,0,y,0));
    [.08,.46,.88].forEach(y0=>{let x=-.52;while(x<.46){const bw=.045+R()*.05,bh=.22+R()*.12;if(R()<.08){x+=.09;continue}b.box(bw,bh,.28,cols[(R()*cols.length)|0],x+bw/2,y0+bh/2,.02,0,0,R()<.1?.18:0);x+=bw+.008}});
    b.ball(.12,0x3f7e8a,-.28,1.47,0);b.ball(.05,0x6f9a55,-.24,1.53,.08,.6);b.cyl(.02,.06,0xc9a25a,-.28,1.33,0);b.cyl(.07,.1,0xc4704a,.25,1.35,0,0,0,0,b.g.CYT);b.ball(.1,0x6f9a55,.25,1.47,0,1,1,b.g.IC);
    [0,1,2].forEach(i=>b.box(.26,.04,.2,cols[i+2],.02,1.32+i*.04,0,0,i*.2,0));return{h:1.72,w:1.22,d:.42,tall:1}},
  tank(k){const b=k.b,ir=0x3a3140;b.box(1.0,.48,.44,0x5a4334,0,.24,0);b.box(1.04,.04,.48,ir,0,.5,0);
    for(const sx of[-1,1])for(const sz of[-1,1])b.box(.025,.56,.025,ir,sx*.49,.8,sz*.21);
    [[0,.53],[0,1.08]].forEach(([_,y])=>{for(const sz of[-1,1])b.box(1.0,.025,.025,ir,0,y,sz*.21);for(const sx of[-1,1])b.box(.025,.025,.44,ir,sx*.49,y,0)});
    b.box(.96,.05,.4,0xd9c9a8,0,.555,0);b.box(1.02,.05,.46,ir,0,1.11,0);
    for(let i=0;i<5;i++)b.cyl(.015,.22+i%3*.08,i%2?0x5f8f4a:0x79a85a,-.38+i*.05,.67+(i%3)*.04,-.1+i%2*.06,0,0,(i-2)*.12);
    b.box(.14,.16,.1,0xb9b2ad,.28,.66,-.06);[-1,1].forEach(s=>b.box(.035,.05,.1,0xb9b2ad,.28+s*.05,.765,-.06));b.box(.05,.07,.02,0x3a3140,.28,.62,-.005);
    k.glass.box(.97,.52,.42,0x9fd3e3,0,.81,0);k.fish={y:.82,rx:.34,rz:.1};return{h:1.14,w:1.04,d:.48}},
  doghouse(k){const b=k.b,g=b.g,red=0xc8463a,tr=0xf6efe2,rf=0x3f7e8a;b.box(1.1,.04,1.1,0x9a6b47,0,.02,0);b.box(1.0,.75,1.0,red,0,.415,0);
    b.add(g.PRISM,red,0,.79,0,.5,.42,1.0);
    const ang=Math.atan2(.42,.5),len=Math.hypot(.5,.42)+.1;[-1,1].forEach(s=>b.box(len,.06,1.2,rf,s*.26,1.02,0,0,0,-s*ang));b.cyl(.05,1.22,tr,0,1.24,0,PI/2);
    b.box(.44,.42,.02,0x3a3140,0,.25,.505);b.cyl(.22,.02,0x3a3140,0,.46,.505,PI/2);
    [-1,1].forEach(s=>{b.box(.04,.75,.04,tr,s*.5,.415,.5);b.box(.04,.44,.03,tr,s*.24,.25,.51)});
    b.box(.24,.06,.02,tr,0,.66+.06,.515);[-1,1].forEach(s=>[-1,1].forEach(t=>b.ball(.03,tr,s*.12,.72+t*.025,.515,1,.5)));
    b.cyl(.12,.06,0x4f86b5,.34,.07,.72,0,0,0,b.g.CYT);return{h:1.3,w:1.2,d:1.1}},
  art_dog(k){const b=k.b;b.box(.74,.94,.05,0x5a4334,0,0,0);b.box(.66,.86,.02,0xf6efe2,0,0,.02);k.tex.push({id:'art_dog',w:.6,h:.8,z:.034});return{h:.94,w:.74,d:.06,wall:1}},
  art_sun(k){const b=k.b;b.box(1.0,.74,.05,0xc9a25a,0,0,0);b.box(.92,.66,.02,0xf6efe2,0,0,.02);k.tex.push({id:'art_sun',w:.88,h:.62,z:.034});return{h:.74,w:1,d:.06,wall:1}},
};
/* treats (unit size ≈ real) */
const TREAT_MODEL={
  pup(b){b.cyl(.045,.05,0xd8634f,0,.025,0,0,0,0,b.g.CYT);b.cyl(.047,.01,0xf6efe2,0,.045,0);b.ball(.05,0xf2a3b5,0,.07,0,.55);b.ball(.036,0xf2a3b5,0,.1,0,.6);b.ball(.02,0xf6c0cc,0,.123,0);
    b.box(.03,.008,.008,0xd9a66b,0,.137,0);b.ball(.012,0xd8634f,.012,.14,.01)},
  bone(b){b.box(.11,.03,.042,0xd9a66b,0,.015,0);[-1,1].forEach(s=>[-1,1].forEach(t=>b.ball(.025,0xd9a66b,s*.06,.015,t*.019,.6)));b.box(.085,.006,.012,0xf6efe2,0,.032,0,0,.35)},
  tart(b){b.cyl(.07,.03,0xc98f55,0,.015,0,0,0,0,b.g.CYR);b.add(b.g.TOR,0xc98f55,0,.03,0,.066,.066,.07,-PI/2);b.cyl(.058,.012,0x9a5a2a,0,.028,0);
    for(let i=0;i<3;i++){const a=i*2.1;b.cyl(.018,.006,0xf6e6a8,Math.cos(a)*.03,.036,Math.sin(a)*.03)}b.box(.08,.004,.008,0xf6efe2,0,.041,0,0,.6)},
  cake(b){b.cyl(.2,.015,0xf6efe2,0,.008,0);b.cyl(.16,.12,0xf6efe2,0,.075,0);b.cyl(.162,.025,0xf2a3b5,0,.03,0);
    for(let i=0;i<14;i++){const a=i/14*TAU;b.ball(.022,0xf2a3b5,Math.cos(a)*.157,.125,Math.sin(a)*.157,1.4)}b.cyl(.11,.09,0xf2a3b5,0,.18,0);
    for(let i=0;i<10;i++){const a=i/10*TAU;b.ball(.016,0xf6efe2,Math.cos(a)*.1,.226,Math.sin(a)*.1)}
    const R=rng(5),sc=[0xf3c95a,0x3f7e8a,0xd8634f,0x8f78a8];for(let i=0;i<18;i++){const a=R()*TAU,r=.11+R()*.04;b.box(.014,.005,.005,sc[i%4],Math.cos(a)*r,.136,Math.sin(a)*r,0,R()*3,0)}
    b.cyl(.012,.09,0x3f7e8a,0,.27,0);b.cyl(.0125,.02,0xf6efe2,0,.25,0);b.cyl(.0125,.02,0xf6efe2,0,.29,0)},
};
const CAKE_FLAME_Y=.335;

/* model cache + instancing */
const MCACHE={};
function modelData(id){if(MCACHE[id])return MCACHE[id];const k={b:Bld(),glow:Bld(),glass:Bld(),tex:[],fish:null};const meta=MODEL[id](k)||{};
  return MCACHE[id]={meta,main:k.b.count()?k.b.geo():null,glow:k.glow.count()?k.glow.geo():null,glass:k.glass.count()?k.glass.geo():null,tex:k.tex,fish:k.fish}}
let FISHGEO=null;
function fishGeo(){if(FISHGEO)return FISHGEO;const b=Bld();[[0,0,0,0xf08a3c],[-.22,.06,.05,0xf3c95a],[.18,-.05,-.04,0xe8586b]].forEach(([x,y,z,c])=>{b.ball(.045,c,x,y,z,.65,.4);b.add(b.g.CONE,c,x-.055,y,z,.03,.05,.012,0,0,-PI/2);b.ball(.008,0x3a3140,x+.03,y+.01,z+.016)});return FISHGEO=b.geo()}
function modelObj(id){const d=modelData(id),M=mats(),g=new T.Group();
  if(d.main){const m=new T.Mesh(d.main,M.vc);m.castShadow=m.receiveShadow=true;g.add(m)}
  if(d.glow)g.add(new T.Mesh(d.glow,M.glow));
  if(d.tex)for(const t of d.tex){const m=new T.Mesh(geos().PL,M.toon({map:artTex(t.id)}));m.scale.set(t.w,t.h,1);m.position.set(0,0,t.z);g.add(m)}
  if(d.fish){const f=new T.Mesh(fishGeo(),M.vc),ph=Math.random()*9,fy=d.fish.y,rx=d.fish.rx;f.position.y=fy;
    f.onBeforeRender=()=>{const t=performance.now()/1000*.7+ph,s=Math.sin(t);f.position.set(s*(rx-.18),fy+Math.sin(t*2.3)*.04,Math.sin(t*.6)*.05);f.rotation.y=Math.cos(t)>0?0:PI};g.add(f)}
  if(d.glass){const m=new T.Mesh(d.glass,M.glass);m.renderOrder=2;g.add(m)}
  g.userData.meta=d.meta;return g}
let TGEO={};
function treatGeo(id){if(TGEO[id])return TGEO[id];const b=Bld();TREAT_MODEL[id](b);return TGEO[id]=b.geo()}

/* ───────────────── home decor ───────────────── */
let BASE=null;
function findBase(home){if(BASE)return BASE;if(!home)return{bed:[],rug:[]};BASE={bed:[],rug:[]};
  home.children.forEach(o=>{const p=o.position;
    if(o.isGroup&&Math.abs(p.x+3.2)<.02&&Math.abs(p.z-.6)<.02&&Math.abs(p.y)<.02)BASE.bed.push(o);
    if(o.isMesh&&o.geometry&&/^(Circle|Ring)/.test(o.geometry.type)&&p.y>.005&&p.y<.02&&Math.abs(p.x)<.02&&Math.abs(p.z-.4)<.02)BASE.rug.push(o)});
  return BASE}
function slotPose(slot,meta){const s=SLOTS[slot];
  if(s.wx!=null){const off=(meta.d||.6)/2+.06;return{x:s.wx+s.fx*off,z:s.wz+s.fz*off,ry:Math.atan2(s.fx,s.fz),fx:s.fx,fz:s.fz}}
  const ry=s.ry||0;return{x:s.x,z:s.z,ry,fx:Math.sin(ry),fz:Math.cos(ry)}}
function computeFx(d){const fx={napJoy:0,bed:null,play:null,tank:null,lamp:false,count:0};
  for(const slot of Object.keys(d.placed)){const it=ITEM[d.placed[slot]];if(!it)continue;fx.count++;const md=modelData(it.id),p=slotPose(slot,md.meta);
    const front={x:p.x+p.fx*((md.meta.d||.6)/2+.62),z:p.z+p.fz*((md.meta.d||.6)/2+.62),ax:p.x,az:p.z};
    if(it.kind==='bed'){fx.napJoy=it.nap;fx.bed=it.id}
    if(it.id==='basket')fx.play=front;if(it.id==='tank')fx.tank=front;if(it.id==='lamp')fx.lamp=true}
  d.fx=fx;return fx}
function decorHome(group,S,H,G,addCol){
  const d=ensureDecor(S);computeFx(d);const base=findBase(G&&G.home);
  base.bed.forEach(o=>o.visible=!d.placed.bed);base.rug.forEach(o=>o.visible=!d.placed.rug);
  for(const slot of SLOT_ORDER){const id=d.placed[slot];if(!id||!ITEM[id])continue;const s=SLOTS[slot],o=modelObj(id),meta=o.userData.meta,p=slotPose(slot,meta);
    o.position.set(p.x,s.kind==='wall'?s.y:s.kind==='rug'?.004:0,p.z);o.rotation.y=p.ry;if(s.kind==='rug')o.scale.set(s.sc,1,s.sc);else o.scale.setScalar(s.sc||1);group.add(o);
    if(s.kind==='floor')addCol({x:p.x,z:p.z,r:Math.max(meta.w||.6,meta.d||.6)*.42})}
  if(homeToy&&homeToy.parent)homeToy.parent.remove(homeToy);homeToy=null}
try{window.HOME_DECOR=window.HOME_DECOR||[];window.HOME_DECOR.push(decorHome)}catch(e){}

/* ───────────────── dog scripting helpers (shared by home + town) ───────────────── */
let GG=null,homeToy=null,lastHomeAct=-1e9;
const nm=()=>(GG&&GG.S&&GG.S.name)||'your pup';
function steerTo(D,tx,tz,spd,dt){const dx=tx-D.x,dz=tz-D.z,dist=Math.hypot(dx,dz);if(dist<.04){D.spd=0;return dist}
  const df=angD(D.yaw,Math.atan2(dx,dz));D.yaw+=clamp(df,-6*dt,6*dt);D.spd=spd*Math.max(.15,Math.cos(df))*Math.min(1,dist/.7+.25);D.steered=true;return dist}
function faceTo(D,x,z,dt,r){D.yaw+=angD(D.yaw,Math.atan2(x-D.x,z-D.z))*Math.min(1,dt*(r||6))}
function sitPose(t){t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.3}
function runPhases(phases,done){let i=0,el=0;
  GG.dogScript({type:'drive',look:false,
    tick(dt,D,t,time){const ph=phases[i];if(!ph)return'done';el+=dt;D.y=ph.keepY?D.y:0;let r=false;try{r=ph.tick?ph.tick(el,dt,D,t,time):false}catch(e){console.error(e);r=true}
      if(r||(ph.dur&&el>=ph.dur)){try{ph.end&&ph.end(D)}catch(e){console.error(e)}i++;el=0;if(i>=phases.length)return'done'}return false},
    anim(rig,dt,time,D){const ph=phases[i];if(ph&&ph.anim)ph.anim(rig,dt,time,D,el)},
    then(){try{done&&done()}catch(e){console.error(e)}}})}
function walkPhase(tx,tz,spd,tmax){return{tick:(el,dt,D,t)=>{t.wag=.9;t.wsp=12;return steerTo(D,tx,tz,spd,dt)<.12||el>(tmax||7)},end:D=>{D.spd=0}}}

/* toy basket at home */
function makeToy(){const b=Bld(),r=Math.random();if(r<.5){b.box(.18,.045,.05,0xf6efe2,0,0,0);[-1,1].forEach(s=>[-1,1].forEach(t=>b.ball(.04,0xf6efe2,s*.09,0,t*.025)))}
  else{b.cyl(.035,.26,0xd8634f,0,0,0,0,0,PI/2);b.cyl(.037,.07,0xf6efe2,0,0,0,0,0,PI/2);[-1,1].forEach(s=>b.ball(.05,0x3f7e8a,s*.14,0,0))}
  const m=b.mesh(mats().vc,null,true);m.scale.setScalar(1.35);m.castShadow=true;return m}
function playBasket(p){const S=GG.S,rig=GG.dog();if(!rig)return false;
  if(homeToy&&homeToy.parent)homeToy.parent.remove(homeToy);homeToy=null;
  const cx=0,cz=.8;let dx=cx-p.x,dz=cz-p.z;const dl=Math.hypot(dx,dz)||1;dx/=dl;dz/=dl;
  const L={x:clamp(p.x+dx*1.9,-3.6,3.6),z:clamp(p.z+dz*1.9,-3.4,3.6)};let fly=null;const wp=new T.Vector3();
  const toyTo=par=>{if(!homeToy)return;homeToy.parent&&homeToy.parent.remove(homeToy);par.add(homeToy)};
  runPhases([
    walkPhase(p.x,p.z,2.3),
    {dur:1.4,tick:(el,dt,D,t)=>{faceTo(D,p.ax,p.az,dt);t.by=.42;t.bp=.25;t.np=1.25+Math.sin(el*14)*.12;t.hp=.45;t.l=[-.8,-.8,-.1,-.1];t.wag=1.3;t.wsp=18;t.ear=.5;
      if(el>1.05&&!homeToy){homeToy=makeToy();homeToy.position.set(0,0,0);rig.mouth.add(homeToy)}}},
    {dur:.35,tick:(el,dt,D,t)=>{t.np=-.35;t.hp=-.3;t.wag=1.3;t.wsp=18},end:()=>{if(!homeToy)return;rig.mouth.getWorldPosition(wp);toyTo(GG.home);homeToy.position.copy(wp);fly={a:wp.clone(),t:0}}},
    {dur:.8,tick:(el,dt,D,t)=>{faceTo(D,L.x,L.z,dt,8);t.ear=.8;t.wag=1.4;t.wsp=20;t.tng=1;if(fly&&homeToy){const u=Math.min(1,el/.75);homeToy.position.set(lerp(fly.a.x,L.x,u),lerp(fly.a.y,.05,u)+Math.sin(u*PI)*.9,lerp(fly.a.z,L.z,u));homeToy.rotation.z+=dt*12}}},
    {tick:(el,dt,D,t)=>{t.tng=1;t.ear=-.3;t.wag=1.2;const tx=L.x-Math.sin(D.yaw)*.32,tz=L.z-Math.cos(D.yaw)*.32;return steerTo(D,tx,tz,3.8,dt)<.15||el>4},end:D=>{D.spd=0}},
    {dur:.45,keepY:1,tick:(el,dt,D,t)=>{D.y=Math.sin(Math.min(1,el/.45)*PI)*.2;t.l=[-.9,-.9,.6,.6];t.ear=.9},end:D=>{D.y=0;if(homeToy){homeToy.position.set(0,0,0);homeToy.rotation.set(0,0,0);toyTo(rig.mouth)}}},
    {dur:1.4,tick:(el,dt,D,t)=>{t.wag=1.4;t.wsp=22;t.ear=.6;t.eye=.6},anim:(r,dt,time)=>{r.head.rotation.z=Math.sin(time*26)*.45;r.neck.rotation.y+=Math.sin(time*13)*.35}},
    {dur:1.1,tick:(el,dt,D,t)=>{t.by=.32;t.bp=.35;t.l=[-1.1,-1.1,0,0];t.wag=1.5;t.wsp=22;t.tng=1;t.ear=.5;t.eye=.5},
      end:()=>{if(!homeToy)return;rig.mouth.getWorldPosition(wp);toyTo(GG.home);homeToy.position.set(wp.x,.05,wp.z);const t0=performance.now(),me=homeToy;
        me.onBeforeRender=()=>{if(performance.now()-t0>12000&&me.parent){me.parent.remove(me);if(homeToy===me)homeToy=null}}}},
  ],()=>{S.need.joy=cl100(S.need.joy+5);GG.bond(.4,'play');GG.dogFree();
    GG.moment('decor-toybasket',`${nm()} dug a toy out of the new basket and threw a little party for one.`);
    if(Math.random()<.5)GG.toast(`${nm()} raided the toy basket!`)});
  return true}
function watchTank(p){const S=GG.S;let hearted=false;
  runPhases([walkPhase(p.x,p.z,2),
    {dur:6.5,tick:(el,dt,D,t,time)=>{faceTo(D,p.ax,p.az,dt);sitPose(t);t.ht=Math.sin(time*1.4)*.38;t.ny=Math.sin(time*.9)*.25;t.ear=.45;t.wag=.6+.3*Math.sin(time*.5);t.wsp=9;t.hp=-.05;
      if(el>3&&!hearted){hearted=true;try{const v=new T.Vector3();GG.dog().head.getWorldPosition(v);v.y+=.3;GG.emit('heart',v,1,{size:.15,g:0,up:.4,life:1.4})}catch(e){}}}}],
    ()=>{S.need.joy=cl100(S.need.joy+3);GG.dogFree();GG.moment('decor-fish',`${nm()} spent ages nose-to-glass with the goldfish.`)});
  return true}
function homeIdle(){try{
  if(!GG||(GG.scene&&GG.scene()!=='home')||GG.dogBusy())return false;const S=GG.S,d=S&&S.decor;if(!d||!d.fx)return false;
  const now=performance.now()/1000;if(now-lastHomeAct<35)return false;const opts=[];
  if(d.fx.play&&S.need.energy>25)opts.push('play');if(d.fx.tank)opts.push('tank');if(!opts.length||Math.random()>.35)return false;
  lastHomeAct=now;const k=opts[(Math.random()*opts.length)|0];return k==='play'?playBasket(d.fx.play):watchTank(d.fx.tank)}catch(e){console.error('shops homeIdle',e);return false}}

/* ───────────────── the venue ───────────────── */
window.VENUE_MODULES=window.VENUE_MODULES||[];
window.VENUE_MODULES.push({name:'shops',build(scene,H,G){
GG=G;
try{const probe=H.M(0xffffff);GM=probe&&probe.gradientMap||null}catch(e){}
const M=mats(),S0=G.S;ensureDecor(S0);ensureShops(S0);
const boxes=[],circles=[],places=[],PICK=[],timers=[];let NOW=0;
const later=(t,fn)=>timers.push({t:NOW+t,fn});
const solid=(x0,x1,z0,z1,h)=>boxes.push({minX:Math.min(x0,x1),maxX:Math.max(x0,x1),minZ:Math.min(z0,z1),maxZ:Math.max(z0,z1),h:h||2});
const round=(x,z,r)=>circles.push({x,z,r});
const root=new T.Group();root.name='shops';scene.add(root);
const FZ=59,NPX=15,BKX=31,W=12,DEP=10,HT=4,G0=.08,FL=.09;
const shell=Bld(),inner=Bld(),glass=Bld(),glow=Bld(),gA=Bld(),gB=Bld(),signs=Bld();
const IRON=0x3a3140,CREAM=0xf6efe2,WOOD=0x9a6b47;
const pushAll=(x,y,z)=>{shell.push(x,y,z,0);inner.push(x,y,z,0);glass.push(x,y,z,0);glow.push(x,y,z,0)},popAll=()=>{shell.pop();inner.pop();glass.pop();glow.pop()};

/* sign atlas (one texture, one draw call for all painted signs) */
const AW=1024,AH=1024,rect=(x,y,w,h)=>[x/AW,1-(y+h)/AH,(x+w)/AW,1-y/AH];
const R_NP=rect(0,0,1024,256),R_BK=rect(0,256,1024,256),R_MENU=rect(0,512,512,384),R_AFB=rect(512,512,256,320),R_AFN=rect(768,512,256,320);
const atlas=canvasTex(AW,AH,(c)=>{
  const board=(y,bg,fg,title,sub,subCol)=>{c.fillStyle=fg;rrect(c,8,y+8,1008,240,40);c.fill();c.fillStyle=bg;rrect(c,22,y+22,980,212,30);c.fill();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.font='700 138px Caveat, cursive';c.fillText(title,512,y+112);c.fillStyle=subCol;c.font='800 30px Nunito, sans-serif';c.fillText(sub,512,y+200)};
  board(0,'#3f7e8a','#f6efe2','Nest & Paw','HOME GOODS FOR GOOD DOGS','#f3c95a');
  board(256,'#f6efe2','#d8634f','The Barkery','DOG BAKERY · BAKED FRESH DAILY','#3f7e8a');
  c.fillStyle='#7b5b46';c.fillRect(0,512,512,384);c.fillStyle='#34413b';c.fillRect(14,526,484,356);c.textAlign='center';c.textBaseline='alphabetic';
  c.fillStyle='#f6efe2';c.font='700 66px Caveat, cursive';c.fillText("Today's treats",256,596);c.font='700 44px Caveat, cursive';
  TREATS.forEach((t,i)=>{const y=660+i*56;c.textAlign='left';c.fillStyle='#f6efe2';c.fillText(t.name,44,y);c.textAlign='right';c.fillStyle='#f3c95a';c.fillText(t.price+'¢',468,y);
    c.strokeStyle='rgba(246,239,226,.25)';c.setLineDash([4,8]);c.beginPath();c.moveTo(60+c.measureText(t.name).width,y-10);c.lineTo(420,y-10);c.stroke();c.setLineDash([])});
  c.fillStyle='#34413b';c.fillRect(512,512,256,320);c.fillStyle='#f6efe2';c.textAlign='center';c.font='700 58px Caveat, cursive';c.fillText('Pupcakes',640,600);c.fillText('today!',640,660);
  c.fillStyle='#f2a3b5';c.beginPath();c.arc(640,730,34,PI,0);c.fill();c.fillStyle='#d8634f';c.beginPath();c.moveTo(606,732);c.lineTo(674,732);c.lineTo(662,790);c.lineTo(618,790);c.fill();
  c.fillStyle='#f6efe2';c.fillRect(768,512,256,320);c.strokeStyle='#3f7e8a';c.lineWidth=10;c.strokeRect(778,522,236,300);c.fillStyle='#3a3140';c.font='700 52px Caveat, cursive';
  c.fillText('New in:',896,592);c.fillStyle='#d8634f';c.fillText('snuggle',896,650);c.fillText('caves',896,700);c.fillStyle='#8f78a8';c.beginPath();c.arc(896,790,40,PI,0);c.fill();c.fillStyle='#e9dff0';c.fillRect(852,788,88,10)});

/* ── shop shell ── */
function shopShell(cx,o){const b=shell;pushAll(cx,G0,FZ);const t=.22,H=HT;
  o.floor(b);
  const ib=inner;b.box(W,H,t,o.wall,0,H/2,DEP-t/2);ib.box(W-2*t,H-.02,.02,o.inner,0,H/2,DEP-t-.01);
  for(const s of[-1,1]){b.box(t,H,DEP,o.wall,s*(W/2-t/2),H/2,DEP/2);ib.box(.02,H-.02,DEP-2*t,o.inner,s*(W/2-t-.01),H/2,DEP/2)}
  const fw=(x0,x1,y0,y1)=>{b.box(x1-x0,y1-y0,t,o.wall,(x0+x1)/2,(y0+y1)/2,t/2);ib.box(x1-x0,y1-y0,.02,o.inner,(x0+x1)/2,(y0+y1)/2,t+.01)};
  fw(-6,-5,0,H);fw(-2.3,-1.5,0,H);fw(1.5,2.3,0,H);fw(5,6,0,H);fw(-5,-2.3,0,.7);fw(2.3,5,0,.7);fw(-5,-2.3,2.7,H);fw(2.3,5,2.7,H);fw(-1.5,1.5,3.1,H);
  for(const wx of[-3.65,3.65]){b.box(2.9,.12,.2,o.trim,wx,.7,-.03);b.box(2.9,.12,.14,o.trim,wx,2.72,-.02);for(const s of[-1,1])b.box(.12,2.1,.14,o.trim,wx+s*1.38,1.7,-.02);b.box(.06,2.0,.1,o.trim,wx,1.7,.1);
    glass.box(2.7,2.0,.03,0xcfe6ea,wx,1.7,.11);
    b.box(2.7,.7,.9,o.disp,wx,.35,.75);b.box(2.72,.03,.92,o.dispTop,wx,.715,.75);
    b.box(2.4,.28,.3,WOOD,wx,.52,-.2);for(let i=0;i<9;i++)b.ball(.1,[0xf2a3b5,0xf3c95a,0xf6efe2,0x6f9a55,0xd8634f][i%5],wx-1.05+i*.26,.72+(i%2)*.05,-.2,1,1,b.g.IC)}
  for(const s of[-1,1]){b.box(.14,3.2,.16,o.trim,s*1.57,1.6,-.02);b.box(.06,.3,.18,IRON,s*1.95,2.55,-.1);glow.ball(.1,0xffe2a8,s*1.95,2.78,-.2);b.add(b.g.CONE,IRON,s*1.95,2.95,-.2,.14,.12,.14)}
  b.box(3.3,.16,.16,o.trim,0,3.18,-.02);b.box(3.1,.05,.5,0xb9ab98,0,.025,-.18);
  b.box(W+.3,.22,.4,o.trim,0,H+.04,.08);b.box(W,.16,DEP,o.roof,0,H+.08,DEP/2);ib.box(W-.3,.02,DEP-.3,o.ceil,0,H-.03,DEP/2);
  b.box(W+.2,1.9,.3,o.wall,0,H+1.05,.15);b.box(W+.5,.2,.46,o.trim,0,H+2.05,.15);b.add(b.g.PRISM,o.trim,0,H+2.14,.15,1.5,.55,.44);b.ball(.16,o.accent,0,H+2.5,.15);
  b.box(7.4,1.46,.1,o.trim,0,H+1.0,-.04);
  const n=22,aw=(W-.6)/n,L=1.75,drop=.55,ang=Math.atan2(drop,L),len=Math.hypot(L,drop),ay=3.6;
  for(let i=0;i<n;i++){const x=-(W-.6)/2+aw*(i+.5),c=i%2?o.awnB:o.awnA;b.box(aw+.003,.04,len,c,x,ay-drop/2,-L/2,-ang);
    b.box(aw+.003,.24,.03,c,x,ay-drop-.12,-L);b.cyl(aw/2,.03,c,x,ay-drop-.24,-L-.006,PI/2)}
  for(const x of[-5.2,-1.8,1.8,5.2])b.seg(V(x,ay-.9,-.02),V(x,ay-drop,-L+.05),.04,IRON);
  popAll();
  signs.push(cx,G0,FZ,0).quad(7,1.75,0,HT+1.0,-.1,PI,o.sign).pop();
  const S2=(x0,x1,z0,z1,h)=>solid(cx+x0,cx+x1,FZ+z0,FZ+z1,h);
  S2(-6,-1.5,-.05,.25,4);S2(1.5,6,-.05,.25,4);S2(-6,-5.75,0,DEP,4);S2(5.75,6,0,DEP,4);S2(-6,6,DEP-.25,DEP,4);
  S2(-5,-2.3,.25,1.2,.7);S2(2.3,5,.25,1.2,.7)}

/* ── Nest & Paw ── */
shopShell(NPX,{wall:0x8fb39a,inner:0xf1e3cc,trim:CREAM,roof:0x6e8a78,ceil:0xf6eee2,accent:0xf3c95a,awnA:0x3f7e8a,awnB:CREAM,disp:0xe9d6b8,dispTop:0xd8c3a0,sign:R_NP,
  floor:b=>{b.box(W-.1,FL,DEP-.1,0xc9a27a,0,FL/2,DEP/2);for(let i=0;i<12;i++)b.box(.02,.003,DEP-.3,0xae8763,-5.5+i,FL+.001,DEP/2);b.box(1.8,.012,1.0,0xd8634f,0,FL+.006,1.0);b.box(1.5,.014,.75,CREAM,0,FL+.008,1.0)}});
{const b=shell;pushAll(NPX,G0,FZ);
  b.box(1.5,.12,5.6,0xe9d6b8,-5.0,FL+.06,4.8);b.box(1.52,.02,5.62,0xd8c3a0,-5.0,FL+.12,4.8);
  b.cyl(1.1,.15,0xe9d6b8,0,FL+.075,4.6);b.add(b.g.TOR,0xd8c3a0,0,FL+.15,4.6,1.08,1.08,.12,-PI/2);
  b.cyl(.32,.04,WOOD,5.05,.6,4.5);b.cyl(.04,.55,WOOD,5.05,.33,4.5);b.cyl(.2,.03,WOOD,5.05,FL+.015,4.5);
  for(const z of[2.6,4.6,6.6])b.cyl(.025,1.8,0x5a4334,5.66,3.0,z,PI/2);
  b.box(2.8,.95,.8,WOOD,3.0,FL+.475,7.8);b.box(2.95,.06,.92,CREAM,3.0,FL+.98,7.8);b.box(2.5,.6,.02,0xb08a64,3.0,FL+.5,7.39);
  b.box(.38,.24,.3,0x3f7e8a,3.95,FL+1.13,7.85);b.box(.3,.06,.24,CREAM,3.95,FL+1.27,7.82,-.4);b.cyl(.06,.2,0xbfe3e8,4.3,FL+1.11,7.65);
  [0xf2a3b5,0xf3c95a,0xd8634f].forEach((c,i)=>b.ball(.045,c,4.27+i*.03,FL+1.25+i%2*.04,7.65));
  for(const y of[1.45,1.95]){b.box(1.5,.05,.38,WOOD,4.85,y,9.55);[0xd8634f,0x3f7e8a,0xf3c95a,0x8f78a8].forEach((c,i)=>b.box(.3,.1+(i%2)*.04,.3,c,4.3+i*.37,y+.08,9.55))}
  for(const[x,z]of[[-2.4,3],[2.4,3],[0,7.2]]){b.box(.015,.55,.015,IRON,x,HT-.3,z);b.add(b.g.CONE,0x3f7e8a,x,HT-.65,z,.26,.22,.26);glow.ball(.07,0xffe6b0,x,HT-.77,z)}
  popAll();round(NPX+3.0,FZ+8.9,.4);
  const S2=(x0,x1,z0,z1,h)=>solid(NPX+x0,NPX+x1,FZ+z0,FZ+z1,h);
  S2(-5.75,-4.25,2.0,7.6,.6);round(NPX,FZ+4.6,1.15);S2(4.4,5.75,2.4,3.4,1);round(NPX+5.05,FZ+4.5,.36);S2(-4.85,-3.55,9.2,9.75,1.7);S2(-2.85,-1.75,9.15,9.75,1.1);S2(1.6,4.4,7.4,8.2,1)}
const NP_DISPLAY=[
  {id:'plant_fig',x:-4.3,z:.75,y:.73,ry:PI,s:.9},{id:'lamp',x:-3.0,z:.75,y:.73,ry:PI,s:.85},
  {id:'bed_donut',x:3.15,z:.75,y:.73,ry:PI,s:.66},{id:'basket',x:4.4,z:.75,y:.73,ry:PI,s:.9},
  {id:'bed_plaid',x:-5.0,z:2.9,y:FL+.12,ry:PI/2},{id:'bed_cave',x:-5.0,z:4.8,y:FL+.12,ry:PI/2},{id:'bed_canopy',x:-5.0,z:6.7,y:FL+.12,ry:PI/2},
  {id:'doghouse',x:0,z:4.6,y:FL+.15,ry:PI},{id:'chair',x:4.95,z:2.9,y:FL,ry:-PI/2},{id:'plant_cacti',x:5.05,z:4.5,y:.62,ry:-PI/2},
  {id:'rug_sun',x:5.7,z:2.6,y:2.25,hang:1,s:.72},{id:'rug_check',x:5.7,z:4.6,y:2.25,hang:1,s:.72},{id:'rug_paw',x:5.7,z:6.6,y:2.25,hang:1,s:.72},
  {id:'books',x:-4.2,z:9.5,y:FL,ry:PI},{id:'tank',x:-2.3,z:9.45,y:FL,ry:PI},{id:'art_dog',x:-2.3,z:9.72,y:2.5,ry:PI,wall:1},{id:'art_sun',x:3.0,z:9.72,y:2.9,ry:PI,wall:1}];
const NPD=NP_DISPLAY.map((e,idx)=>{const o=modelObj(e.id),meta=o.userData.meta;o.position.set(NPX+e.x,G0+e.y,FZ+e.z);
  if(e.hang){o.rotation.set(0,0,PI/2)}else o.rotation.y=e.ry;o.scale.setScalar(e.s||1);root.add(o);
  o.userData.shop={type:'decor',idx};PICK.push(o);
  const f=e.hang?{x:-1,z:0}:{x:Math.sin(e.ry),z:Math.cos(e.ry)};
  return Object.assign({},e,{obj:o,meta,f,baseRy:o.rotation.y,cam(){const p=o.getWorldPosition(new T.Vector3()),s=e.s||1;
    if(e.hang||e.wall)return{pos:V(p.x+f.x*2.1,p.y+.05,p.z+f.z*2.1),look:p};
    const h=(meta.h||1)*s,w=Math.max(meta.w||.6,meta.d||.6)*s,dist=1.0+Math.max(w,h)*.95;
    return{pos:V(p.x+f.x*dist,p.y+Math.min(1.55,h*.55+.55),p.z+f.z*dist),look:V(p.x,p.y+h*.42,p.z)}}})});
/* catalogue book on the counter */
{const b=Bld();b.box(.4,.05,.3,0xd8634f,0,0,0);b.box(.37,.045,.27,CREAM,.01,.012,0);b.box(.02,.052,.3,0xb8423a,-.19,0,0);b.ball(.035,0xf3c95a,.05,.03,.02,.3);
  const m=b.mesh(M.vc,root,true);m.position.set(NPX+2.25,G0+FL+1.04,FZ+7.75);m.rotation.y=.25;m.userData.shop={type:'book'};PICK.push(m)}

/* ── The Barkery ── */
shopShell(BKX,{wall:0xe2a39a,inner:0xf7e6c4,trim:CREAM,roof:0xb9786e,ceil:0xfaf1de,accent:0xd8634f,awnA:0xd8634f,awnB:CREAM,disp:0xf2d7cf,dispTop:0xf6efe2,sign:R_BK,
  floor:b=>{b.box(W-.1,FL,DEP-.1,CREAM,0,FL/2,DEP/2);for(let ix=0;ix<12;ix++)for(let iz=0;iz<10;iz++)if((ix+iz)%2)b.box(.98,.004,.98,0xe9b9ae,-5.5+ix,FL+.001,.5+iz)}});
const CASE={x0:-3.2,x1:2.2,z:6.0},DECK=FL+1.0;
{const b=shell;pushAll(BKX,G0,FZ);
  b.box(5.4,.9,1.0,0xe7a59b,-.5,FL+.45,6.0);b.box(5.5,.05,1.08,CREAM,-.5,FL+.925,6.0);for(let i=0;i<6;i++)b.box(.7,.5,.02,0xf2c3bb,-2.75+i*.9,FL+.45,5.49);
  glass.box(5.4,.55,1.0,0xe3f2f4,-.5,DECK+.28,6.0);for(const s of[-1,1]){b.box(5.42,.03,.03,0xc9a25a,-.5,DECK+.56,6.0+s*.5);b.box(.03,.56,.03,0xc9a25a,-.5+s*2.7,DECK+.28,5.5);b.box(.03,.56,.03,0xc9a25a,-.5+s*2.7,DECK+.28,6.5)}
  [-2.35,-.85,.65].forEach(x=>{b.box(.14,.055,.015,CREAM,x+.55,DECK+.03,5.54,-.5);b.ball(.012,0xf3c95a,x+.55,DECK+.055,5.55)});
  b.cyl(.28,.95,CREAM,3.2,FL+.475,6.0);b.cyl(.34,.05,0xf2a3b5,3.2,FL+.975,6.0);b.cyl(.04,.12,CREAM,3.2,FL+1.05,6.0);b.cyl(.24,.025,0xf2a3b5,3.2,FL+1.12,6.0);
  glass.add(b.g.DOME,0xe8f4f6,3.2,FL+1.13,6.0,.3,.42,.3);b.ball(.04,0xc9a25a,3.2,FL+1.58,6.0);
  b.box(8,.95,.66,0xd9c3a0,1.8,FL+.475,9.42);b.box(8.1,.06,.74,CREAM,1.8,FL+.98,9.42);
  for(let i=0;i<5;i++){b.ball(.2,0xc98f55,-1.6+i*.55,FL+1.1,9.4,.55,.7);b.box(.03,.02,.22,0xe9c08a,-1.6+i*.55,FL+1.2,9.4,0,.3,0)}
  [[1.4,0xf3c95a],[2.0,0xf2a3b5],[2.6,0xd9a66b]].forEach(([x,c])=>{glass.cyl(.16,.34,0xe8f4f6,x,FL+1.18,9.4);for(let k=0;k<5;k++)b.ball(.05,c,x-.06+(k%2)*.1,FL+1.07+k*.05,9.4+(k%3-1)*.04,.5);b.cyl(.17,.05,0x9a6b47,x,FL+1.37,9.4)});
  b.box(.5,.32,.4,0xd8634f,4.2,FL+1.17,9.4);b.cyl(.12,.14,0xb9b2ad,4.2,FL+1.4,9.35);
  b.box(2.4,1.9,1.1,0xb8674a,-4.55,FL+.95,9.2);b.box(1.1,.7,.02,0x3a2a24,-4.55,.95,8.64);glow.box(.84,.42,.02,0xffa94d,-4.55,.9,8.62);b.box(2.5,.12,1.2,0x9d5640,-4.55,FL+1.92,9.2);
  b.box(.6,2.0,.6,0xb8674a,-4.55,HT-1.0,9.4);for(let i=0;i<6;i++)b.box(.5,.05,.02,0x9d5640,-4.55+((i%2)-.5)*.6,.4+i*.25,8.635);
  b.box(2.6,2.0,.05,0x7b5b46,2.2,2.55,9.74);
  for(const[x,z]of[[-2,3],[2,3]]){b.box(.015,.55,.015,IRON,x,HT-.3,z);b.add(b.g.CONE,0xd8634f,x,HT-.65,z,.26,.22,.26);glow.ball(.07,0xffe6b0,x,HT-.77,z)}
  b.push(-3.65,.73,.75);b.cyl(.36,.03,CREAM,0,.015,0);b.cyl(.03,.42,CREAM,0,.22,0);b.cyl(.24,.025,CREAM,0,.42,0);b.cyl(.13,.02,CREAM,0,.6,0);b.cyl(.025,.2,CREAM,0,.52,0);
  for(let i=0;i<6;i++){const a=i/6*TAU;b.push(Math.cos(a)*.24,.03,Math.sin(a)*.24,0,1.5);TREAT_MODEL.pup(b);b.pop()}for(let i=0;i<4;i++){const a=i/4*TAU+.4;b.push(Math.cos(a)*.14,.435,Math.sin(a)*.14,0,1.5);TREAT_MODEL.pup(b);b.pop()}
  b.push(0,.61,0,0,1.6);TREAT_MODEL.pup(b);b.pop();b.pop();
  b.push(3.65,.73,.75);glass.push(3.65,.73,.75).cyl(.3,.6,0xe8f4f6,0,.3,0).pop();b.cyl(.32,.06,WOOD,0,.63,0);
  for(let k=0;k<12;k++){b.push(((k*37)%5-2)*.08,.03+k*.045,((k*13)%3-1)*.08,k*1.7,1.4,.3*((k%3)-1));TREAT_MODEL.bone(b);b.pop()}
  b.box(.62,.05,.02,0xd8634f,0,.4,.31);b.pop();
  popAll();round(BKX-.5,FZ+7.6,.4);
  signs.push(BKX,G0,FZ,0).quad(2.3,1.73,2.2,2.55,9.70,PI,R_MENU).pop();
  const S2=(x0,x1,z0,z1,h)=>solid(BKX+x0,BKX+x1,FZ+z0,FZ+z1,h);
  S2(-3.2,2.2,5.5,6.5,1.6);round(BKX+3.2,FZ+6.0,.36);S2(-2.2,5.75,9.08,9.75,1);S2(-5.75,-3.35,8.6,9.75,2)}
/* case contents: one merged mesh per treat type (clickable) */
const TRD=[];
function treatBatch(id,list,sc){const b=Bld();list.forEach(([x,z,r])=>{b.push(x,0,z,r||0,sc);TREAT_MODEL[id](b);b.pop()});const m=b.mesh(M.vc,root,true);return m}
{const R=rng(31),row=(x0,n,dx,z)=>Array.from({length:n},(_,i)=>[x0+i*dx,z,(R()-.5)*.6]);
  const groups=[['bone',[...row(-2.85,4,.24,5.78),...row(-2.73,4,.24,6.1),...row(-2.8,3,.26,6.32)],1.4,-2.35],['pup',[...row(-1.3,4,.22,5.8),...row(-1.2,3,.24,6.15)],1.4,-.85],
    ['tart',[...row(.25,3,.3,5.82),...row(.38,2,.3,6.18)],1.4,.65]];
  for(const[id,list,sc,cx]of groups){const m=treatBatch(id,list,sc);m.position.set(BKX,G0+DECK,FZ);m.userData.shop={type:'treat',idx:TRD.length};PICK.push(m);
    TRD.push({id,obj:m,cam:()=>({pos:V(BKX+cx,G0+DECK+.42,FZ+5.05),look:V(BKX+cx,G0+DECK+.04,FZ+6.0)})})}
  const cake=new T.Mesh(treatGeo('cake'),M.vc);cake.castShadow=true;cake.position.set(BKX+3.2,G0+FL+1.135,FZ+6.0);cake.scale.setScalar(1.15);root.add(cake);
  cake.userData.shop={type:'treat',idx:TRD.length};PICK.push(cake);
  TRD.push({id:'cake',obj:cake,spin:1,cam:()=>({pos:V(BKX+3.2,G0+1.75,FZ+4.95),look:V(BKX+3.2,G0+1.3,FZ+6.0)})})}
const flameB=Bld();flameB.ball(.016,0xffc24a,0,0,0,1.7);flameB.ball(.008,0xfff3c0,0,-.004,.004,1.4);const flameGeo=flameB.geo();
const caseFlame=new T.Mesh(flameGeo,M.glow);caseFlame.position.set(BKX+3.2,G0+FL+1.135+CAKE_FLAME_Y*1.15,FZ+6.0);root.add(caseFlame);

/* ── Barkery patio: pup tables, bistro set, umbrella ── */
const TBL={x:BKX+3.1,z:56.0},SEAT={x:BKX+3.1,z:56.0-.62},PLATE=V(BKX+3.1,G0+.335,56.0-.1);
{const b=shell;
  const pupTable=(x,z)=>{b.cyl(.34,.04,CREAM,x,G0+.3,z);b.add(b.g.TOR,0xf2a3b5,x,G0+.3,z,.34,.34,.08,-PI/2);b.cyl(.05,.28,0xc9a27a,x,G0+.15,z);b.cyl(.2,.03,0xc9a27a,x,G0+.015,z);
    b.cyl(.14,.014,0xffffff,x,G0+.327,z-.1);b.add(b.g.TOR,0xd8634f,x,G0+.334,z-.1,.13,.13,.06,-PI/2);round(x,z,.38)};
  pupTable(TBL.x,TBL.z);pupTable(BKX-3.1,56.0);
  const bx=BKX+5.4,bz=55.3;b.cyl(.42,.04,CREAM,bx,G0+.75,bz);b.cyl(.04,.72,IRON,bx,G0+.38,bz);b.cyl(.25,.03,IRON,bx,G0+.015,bz);
  for(const s of[-1,1]){b.cyl(.2,.04,0x3f7e8a,bx+s*.68,G0+.46,bz);b.cyl(.025,.44,IRON,bx+s*.68,G0+.22,bz);b.add(b.g.TOR,0x3f7e8a,bx+s*.86,G0+.72,bz,.2,.22,.2,0,PI/2,0)}
  b.cyl(.025,2.4,IRON,bx,G0+1.2,bz);b.add(b.g.CONE,0xd8634f,bx,G0+2.35,bz,1.25,.45,1.25);b.ball(.07,CREAM,bx,G0+2.6,bz);
  for(let i=0;i<12;i++){const a=i/12*TAU;b.ball(.11,i%2?CREAM:0xd8634f,bx+Math.cos(a)*1.2,G0+2.1,bz+Math.sin(a)*1.2,.7,.5)}round(bx,bz,.95);
  const aFrame=(x,z,rectF)=>{b.push(x,G0,z,0);b.box(.62,.95,.04,0x7b5b46,0,.47,-.16,.2);b.box(.62,.95,.04,0x7b5b46,0,.47,.16,-.2);b.pop();
    signs.push(x,G0,z,0).quad(.5,.7,0,.475,-.188,PI,rectF,.2).pop();round(x,z,.42)};
  aFrame(BKX-5.0,57.1,R_AFB);aFrame(NPX-3.2,57.1,R_AFN)}

/* ── streetscape: poles + string lights, benches, planters, garden ── */
{const b=shell;const PTOP=3.75,poles=[[9.6,53.5],[17.2,53.5],[28.8,53.5],[36.6,53.5]];
  poles.forEach(([x,z])=>{b.cyl(.07,PTOP,IRON,x,G0+PTOP/2,z);b.cyl(.16,.3,IRON,x,G0+.15,z);b.ball(.1,0xc9a25a,x,G0+PTOP+.05,z);b.box(.5,.04,.04,IRON,x,G0+PTOP-.1,z);round(x,z,.22)});
  const pp=i=>V(poles[i][0],G0+PTOP-.1,poles[i][1]),an=(x,y)=>V(x,G0+(y||HT+.55),FZ-.18);
  const strands=[[pp(0),an(9.4)],[pp(1),an(15,3.72)],[pp(1),an(20.6)],[pp(1),pp(2)],[pp(2),an(25.4)],[pp(2),an(31,3.72)],[pp(3),an(36.6)],[pp(0),pp(1)],[pp(2),pp(3)]];
  const BC=[0xffe6a8,0xf3c95a,0xf2a3b5,0xbfe3e8,0xffd7a0];let bi=0;
  strands.forEach(([A,B2])=>{const len=A.distanceTo(B2),n=Math.max(4,Math.round(len/.5)),sag=Math.min(.9,len*.07);let prev=A;
    for(let k=1;k<=n;k++){const s=k/n,P=new T.Vector3().lerpVectors(A,B2,s);P.y-=sag*4*s*(1-s);b.seg(prev,P,.018,IRON);
      if(k<n){(bi%2?gB:gA).ball(.055,BC[bi%BC.length],P.x,P.y-.07,P.z,1.2,1,b.g.SPL);b.box(.03,.05,.03,IRON,P.x,P.y-.02,P.z);bi++}prev=P}});
  const bench=(x,z,ry)=>{b.push(x,G0,z,ry);for(let i=0;i<3;i++)b.box(1.7,.05,.12,0xb07a52,0,.46,-.15+i*.15);for(let i=0;i<2;i++)b.box(1.7,.12,.04,0xb07a52,0,.68+i*.16,-.28,-.12);
    for(const s of[-1,1]){b.box(.06,.46,.5,IRON,s*.75,.23,-.05);b.box(.06,.5,.05,IRON,s*.75,.72,-.3,-.12)}b.pop();
    solid(x-.9,x+.9,z-.35,z+.35,.8)};
  bench(12.6,54.2,PI);bench(23,54.2,PI);
  const planter=(x,z,s)=>{b.box(.8*s,.5,.8*s,0xb8674a,x,G0+.25,z);b.box(.86*s,.06,.86*s,0x9d5640,x,G0+.5,z);b.ball(.36*s,0x6f9a55,x,G0+.72,z,.8,1,b.g.IC);
    for(let i=0;i<6;i++){const a=i/6*TAU;b.ball(.08,[0xf2a3b5,0xf3c95a,0xf6efe2][i%3],x+Math.cos(a)*.26*s,G0+.78,z+Math.sin(a)*.26*s,1,1,b.g.IC)}round(x,z,.45*s)};
  planter(21.55,58.4,1);planter(24.45,58.4,1);planter(7.6,57.6,1.1);planter(38.4,57.6,1.1);
  b.box(30,.05,12.5,0x8fb36a,23,G0+.025,78.2);
  const tree=(x,z,s)=>{b.cyl(.16*s,2.6*s,0x7b5b46,x,G0+1.3*s,z,0,0,0,b.g.CYT);[[0,3.1,0,1],[.5,2.7,.2,.75],[-.45,2.8,-.25,.7]].forEach(([dx,y,dz,r],i)=>b.ball(r*s,[0x6f9a55,0x7aa65a,0x5f8f4a][i],x+dx*s,G0+y*s,z+dz*s,1,1,b.g.IC));round(x,z,.35*s)};
  tree(10.5,74,1);tree(17,81,1.1);tree(29.5,80,1);tree(35.5,73.5,1.15);tree(23,84,.9);bench(23,76.5,0);
  for(let i=0;i<26;i++){const x=9+(i*1.17)%28,z=72+((i*7)%11);b.ball(.09,[0xf2a3b5,0xf3c95a,0xf6efe2,0xb9a6e0][i%4],x,G0+.12,z,1,1,b.g.IC)}}

/* emit merged meshes */
const shellMesh=shell.mesh(M.vc,root,false);const innerMesh=inner.mesh(M.toon({vertexColors:true,side:T.DoubleSide,emissive:0x4a3e34}),root,false);shellMesh.userData.shop={type:'wall'};
glass.mesh(M.glass,root,false).renderOrder=2;glow.mesh(M.glow,root,false);const lightA=gA.mesh(M.glowA,root,false),lightB=gB.mesh(M.glowB,root,false);
signs.mesh(M.toon({map:atlas}),root,false);
[shellMesh].forEach(m=>{m.castShadow=false});

/* ───────────────── shopkeepers ───────────────── */
const bubTexDraw=(c,W2,H2,text)=>{c.clearRect(0,0,W2,H2);if(!text)return;c.font='800 30px Nunito, sans-serif';const words=text.split(' '),lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(c.measureText(t).width>W2-70&&cur){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur);
  const lh=38,bh=lines.length*lh+34,by=H2-bh-30;c.fillStyle='rgba(255,250,240,.97)';c.strokeStyle='#3a3140';c.lineWidth=5;rrect(c,10,by,W2-20,bh,28);c.fill();c.stroke();
  c.beginPath();c.moveTo(W2/2-18,by+bh-2);c.lineTo(W2/2,H2-6);c.lineTo(W2/2+18,by+bh-2);c.closePath();c.fill();c.stroke();c.fillRect(W2/2-15,by+bh-8,30,6);
  c.fillStyle='#3a3140';c.textAlign='center';c.textBaseline='middle';lines.forEach((l,i)=>c.fillText(l,W2/2,by+20+lh/2+i*lh))};
function makeKeeper(o){
  const kr=new T.Group();kr.position.set(o.x,G0+FL,o.z);kr.rotation.y=o.ry;root.add(kr);
  const bb=Bld(),hb=Bld(),ab=[Bld(),Bld()];
  if(o.kind==='person'){const sk=0xf2c7a5,sw=0x7fae9a;
    [-1,1].forEach(s=>{bb.cyl(.11,.62,0x4a4560,s*.13,.31,0);bb.ball(.12,0x3a3140,s*.13,.04,.05,.6,1.3)});
    bb.cyl(.33,.8,sw,0,1.0,0,0,0,0,bb.g.CYR);bb.ball(.33,sw,0,1.38,0,.35);bb.box(.5,.62,.05,0xd8634f,0,.92,.3,-.08);bb.box(.2,.14,.02,0xf3c95a,0,.82,.33,-.08);bb.cyl(.09,.12,sk,0,1.45,0);
    hb.ball(.27,sk,0,.25,0);hb.ball(.29,0xb9b2ad,0,.32,-.06,.95);hb.ball(.13,0xb9b2ad,0,.58,-.12);
    [-1,1].forEach(s=>{hb.ball(.03,0x3a3140,s*.09,.27,.245);hb.ball(.045,0xf0a0a0,s*.15,.19,.22,.7,.5);hb.add(hb.g.TOR,0x6e4e38,s*.09,.27,.255,.06,.06,.06)});
    hb.box(.06,.012,.012,0x6e4e38,0,.27,.258);hb.ball(.035,0xe6b08f,0,.21,.27);hb.box(.08,.015,.01,0xb8423a,0,.12,.255);
    ab.forEach((a,i)=>{a.cyl(.09,.55,sw,0,-.26,0);a.ball(.085,sk,0,-.56,0)})}
  else{const fur=0x9a6b47,mz=0xe9d2b0;
    [-1,1].forEach(s=>{bb.cyl(.14,.5,fur,s*.15,.25,0);bb.ball(.15,0x6e4e38,s*.15,.03,.06,.5,1.2)});
    bb.cyl(.38,.85,fur,0,.93,0,0,0,0,bb.g.CYR);bb.ball(.38,fur,0,1.33,0,.4);bb.box(.56,.7,.05,CREAM,0,.88,.35,-.1);bb.box(.22,.16,.02,0xf2a3b5,0,.76,.38,-.1);
    bb.cyl(.08,.06,CREAM,0,1.36,.3,PI/2);
    hb.ball(.3,fur,0,.24,0);[-1,1].forEach(s=>{hb.ball(.1,fur,s*.22,.48,0);hb.ball(.055,0xe8a7a0,s*.22,.48,.05,1,.5);hb.ball(.032,0x3a3140,s*.11,.3,.25)});
    hb.ball(.14,mz,0,.17,.22,.8,.8);hb.ball(.05,0x3a3140,0,.22,.33,.7);hb.box(.06,.012,.01,0x6e4e38,0,.1,.33);
    hb.cyl(.2,.2,0xffffff,0,.6,-.02);hb.ball(.26,0xffffff,0,.76,-.02,.62);
    ab.forEach(a=>{a.cyl(.1,.5,fur,0,-.24,0);a.ball(.11,0x6e4e38,0,-.52,0)})}
  const body=bb.mesh(M.vc,kr,true);const head=new T.Group();head.position.y=1.48;kr.add(head);hb.mesh(M.vc,head,true);
  const arms=[-1,1].map((s,i)=>{const g=new T.Group();g.position.set(s*(o.kind==='person'?.37:.42),1.32,0);kr.add(g);ab[i].mesh(M.vc,g,true);g.rotation.z=s*.12;return g});
  const cv=document.createElement('canvas');cv.width=512;cv.height=230;const tex=new T.CanvasTexture(cv);
  const bub=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));bub.scale.set(2.1,.94,1);bub.position.set(o.x,G0+FL+2.75,o.z);bub.visible=false;bub.renderOrder=5;root.add(bub);
  body.userData.shop={type:'keeper',k:o.id};PICK.push(body);
  const k={id:o.id,o,root:kr,head,arms,body,bub,sayT:0,waveT:0,hopT:0,near:false,greetT:-99,chatT:8+Math.random()*6,work:0,
    say(text,dur){text=String(text).replace(/\{dog\}/g,nm());bubTexDraw(cv.getContext('2d'),cv.width,cv.height,text);tex.needsUpdate=true;bub.visible=true;k.sayT=dur||Math.max(3,text.length*.075)},
    line(list){k.say(list[(Math.random()*list.length)|0])},wave(){k.waveT=1.6},hop(){k.hopT=.7},
    update(dt,time,px,pz){const dx=px-o.x,dz=pz-o.z,d=Math.hypot(dx,dz);
      if(d<7.5&&!k.near){k.near=true;if(NOW-k.greetT>30){k.greetT=NOW;const S=G.S,sh=ensureShops(S);if(!sh.met[o.id]){sh.met[o.id]=1;k.say(o.first,5)}else k.line(o.greet);k.wave()}}
      if(d>11)k.near=false;
      if(k.near&&k.sayT<=0&&NOW>k.chatT){k.chatT=NOW+14+Math.random()*10;k.line(o.chat)}
      if(k.sayT>0){k.sayT-=dt;if(k.sayT<=0)bub.visible=false}
      const want=d<12?clamp(angD(kr.rotation.y,Math.atan2(dx,dz)),-1,1):Math.sin(time*.4)*.3;head.rotation.y=lerp(head.rotation.y,want,1-Math.exp(-dt*4));
      head.rotation.z=k.sayT>0?Math.sin(time*5)*.06:lerp(head.rotation.z,0,dt*3);head.rotation.x=k.sayT>0?Math.sin(time*7)*.04:0;
      body.scale.y=1+Math.sin(time*2.2)*.012;head.position.y=1.48+Math.sin(time*2.2)*.012;
      if(k.hopT>0){k.hopT-=dt;kr.position.y=G0+FL+Math.abs(Math.sin(k.hopT/.7*PI*2))*.12}else kr.position.y=G0+FL;
      const working=!k.near&&k.waveT<=0;k.work=lerp(k.work,working?1:0,dt*2);
      if(k.waveT>0){k.waveT-=dt;arms[1].rotation.z=lerp(arms[1].rotation.z,2.5+Math.sin(time*11)*.35,dt*10);arms[1].rotation.x=0}
      else{arms[1].rotation.z=lerp(arms[1].rotation.z,.12,dt*5);arms[1].rotation.x=-k.work*(.7+Math.sin(time*5)*.25)}
      arms[0].rotation.x=-k.work*(.7+Math.sin(time*5+PI)*.25);arms[0].rotation.z=-.12}};
  return k}
const mabel=makeKeeper({id:'mabel',kind:'person',x:NPX+3.0,z:FZ+8.9,ry:PI,
  first:'Hello, hello! I\'m Mabel. Welcome to Nest & Paw!',
  greet:['Welcome back, dear!','Ooh, is that {dog}? What a sweetheart.','Have a wander. Everything here is for nesting.','Back for another look?'],
  chat:['That snuggle cave sells out every winter.','A good bed makes for happy naps.','The goldfish don\'t need walks. Easy friends.','Click anything you like the look of.','Rugs make for happy paws.','The catalogue on the counter lets you arrange your home.','{dog} would look very regal in the four-poster.']});
const bun=makeKeeper({id:'bun',kind:'bear',x:BKX-.5,z:FZ+7.6,ry:PI,
  first:'Fresh from the oven! I\'m Bun. Welcome to The Barkery.',
  greet:['Hello, {dog}! I saved you a sniff.','Fresh batch just out!','Mind the crumbs, they\'re the best bit.','Ah, my favourite customers.'],
  chat:['Pupcakes have yoghurt frosting. No sugar, all wag.','The tart is peanut butter and banana.','Birthday? Say no more.','Bone cookies are three coins. A bargain for a crunch.','The pup table outside has the best view.','I knead the dough with my paws. Very traditional.']});
const KEEPERS=[mabel,bun];

/* ───────────────── UI: look card (camera close-up browsing) ───────────────── */
function css(){if(document.getElementById('shCss'))return;const s=document.createElement('style');s.id='shCss';s.textContent=`
#shCard{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:62;width:min(560px,calc(100vw - 20px));padding:12px 16px 14px;box-sizing:border-box;color:#3a3140;font-family:Nunito,system-ui,sans-serif}
#shCard .shHead{display:flex;align-items:baseline;gap:10px}
#shCard h2{margin:0;font:700 34px/1.05 Caveat,cursive}
#shCard .shCount{margin-left:auto;font:800 12px Nunito,sans-serif;color:#7a6e74}
#shCard p{margin:3px 0 4px;font-size:14px;line-height:1.35;color:#5d5260}
#shCard .shFx{font:800 12.5px Nunito,sans-serif;color:#3f7e8a;margin:0 0 9px}
#shCard .shRow{display:flex;gap:8px;align-items:center}
#shCard button{appearance:none;border:1px solid rgba(70,55,50,.16);background:#fffaf2;color:#3a3140;font:800 14px Nunito,sans-serif;border-radius:14px;min-height:44px;padding:0 14px;cursor:pointer}
#shCard button:hover{background:#fff}
#shCard .shBuy{flex:1;background:#d8634f;color:#fff;border-color:#d8634f}
#shCard .shBuy:hover{background:#c95744}
#shCard .shBuy[disabled]{background:#e9ddd0;color:#7a6e74;border-color:transparent;cursor:default}
#shCard .shNav{width:44px;padding:0;font-size:22px;line-height:1}
#shSheet{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 40px);overflow:auto;padding:16px 18px 18px;color:#3a3140;font-family:Nunito,system-ui,sans-serif;box-sizing:border-box}
#shSheet h2{margin:0 40px 2px 0;font:700 36px/1.05 Caveat,cursive}
#shSheet h3{margin:12px 0 6px;font:800 11.5px Nunito,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#7a6e74}
#shSheet .plRow{display:flex;flex-wrap:wrap;gap:8px}
#shSheet .plIt{appearance:none;border:1px solid rgba(70,55,50,.16);background:#fffaf2;color:#3a3140;font:800 13.5px Nunito,sans-serif;border-radius:14px;min-height:44px;padding:6px 12px;display:flex;align-items:center;gap:8px;cursor:pointer;text-align:left}
#shSheet .plIt.on{border-color:#3f7e8a;background:rgba(63,126,138,.15)}
#shSheet .plIt small{display:block;font:700 11.5px Nunito,sans-serif;color:#7a6e74}
#shSheet .sw{width:18px;height:18px;border-radius:50%;flex:none}
#shSheet .plX{position:absolute;right:8px;top:8px;width:44px;height:44px;border-radius:50%;border:0;background:transparent;font:700 26px Nunito,sans-serif;color:#7a6e74;cursor:pointer}
.shTabs{display:flex;gap:8px;margin:6px 0 2px}.shTabs .plIt{flex:1;justify-content:center}
.shNote{font-size:13px;color:#7a6e74;margin:8px 0 0}
.plIt.shWarn{border-color:#d8634f !important;color:#b8423a !important}`;document.head.appendChild(s)}
const el=(tag,txt,cls,parent)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e};
let mySheet=null,myKey=null;
function closeMySheet(){if(!mySheet)return;mySheet.remove();mySheet=null;window.removeEventListener('keydown',myKey,true);G.lockInput(false)}
function sheet(title,sub){closeLook();let body=null;try{body=G.sheet(title,sub)}catch(e){body=null}if(body)return body;
  css();closeMySheet();mySheet=el('div',null,'panel');mySheet.id='shSheet';el('h2',title,null,mySheet);if(sub)el('p',sub,'shNote',mySheet);
  const x=el('button','×','plX',mySheet);x.type='button';x.onclick=closeMySheet;body=el('div',null,null,mySheet);document.body.appendChild(mySheet);G.lockInput(true);
  myKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMySheet()}};window.addEventListener('keydown',myKey,true);return body}
function closeSheet(){try{G.closeSheet()}catch(e){}closeMySheet()}
function swBtn(row,color,label,small,onClick,on){const b=el('button',null,'plIt',row);b.type='button';const s=el('span',null,'sw',b);s.style.background=color;
  const tx=el('span',null,null,b);tx.appendChild(document.createTextNode(label));if(small)el('small',small,null,tx);if(on)b.classList.add('on');b.onclick=onClick;return b}

let LK=null;
function openLook(kind,i){closeSheet();closeLook();css();const list=kind==='decor'?NPD:TRD;const card=el('div',null,'panel');card.id='shCard';card.setAttribute('role','dialog');document.body.appendChild(card);
  LK={kind,list,i:0,card,spinT:0};G.lockInput(true);
  LK.key=e=>{const k=e.key;if(k==='Escape'){e.preventDefault();e.stopPropagation();closeLook()}else if(k==='ArrowLeft'||k==='a'||k==='A'){e.stopPropagation();focusLook(LK.i-1)}else if(k==='ArrowRight'||k==='d'||k==='D'){e.stopPropagation();focusLook(LK.i+1)}
    else if(k==='Enter'){e.preventDefault();e.stopPropagation();const b=card.querySelector('.shBuy');b&&!b.disabled&&b.click()}};
  window.addEventListener('keydown',LK.key,true);focusLook(i||0)}
function unspin(){if(!LK)return;const e=LK.list[LK.i];if(e&&e.obj&&e.baseRy!=null&&!e.hang)e.obj.rotation.y=e.baseRy}
function focusLook(i){if(!LK)return;unspin();const n=LK.list.length;LK.i=((i%n)+n)%n;LK.spinT=0;const e=LK.list[LK.i],c=e.cam();G.camHold(c.pos,c.look);renderLook()}
function renderLook(){if(!LK)return;const card=LK.card,e=LK.list[LK.i],S=G.S;card.textContent='';
  const hd=el('div',null,'shHead',card);
  if(LK.kind==='decor'){const it=ITEM[e.id],d=ensureDecor(S),owned=d.owned.includes(it.id);el('h2',it.name,null,hd);el('span',`${KIND_LABEL[it.kind]} · ${LK.i+1} / ${LK.list.length}`,'shCount',hd);
    el('p',it.blurb.replace(/\{dog\}/g,nm()),null,card);const fx=it.fx?it.fx.replace(/\{dog\}/g,nm()):(it.kind==='wall'?'Hangs on a wall at home.':it.kind==='rug'?'Replaces the round living-room rug.':'Goes in a free spot at home.');el('div',fx,'shFx',card);
    const row=el('div',null,'shRow',card);const pv=el('button','‹','shNav',row);pv.type='button';pv.setAttribute('aria-label','Previous item');pv.onclick=()=>focusLook(LK.i-1);
    const buy=el('button',owned?'Owned · arrange home':`Buy · ${it.price} coins`,'shBuy',row);buy.type='button';buy.onclick=()=>{if(owned){closeLook();npSheet('arrange')}else buyDecor(it.id)};
    const nx=el('button','›','shNav',row);nx.type='button';nx.setAttribute('aria-label','Next item');nx.onclick=()=>focusLook(LK.i+1);
    const dn=el('button','Done',null,row);dn.type='button';dn.onclick=closeLook}
  else{const t=TREAT[e.id];el('h2',t.name,null,hd);el('span',`${LK.i+1} / ${LK.list.length}`,'shCount',hd);el('p',t.blurb,null,card);el('div',boostText(t)+(t.party?' · party!':''),'shFx',card);
    const row=el('div',null,'shRow',card);const pv=el('button','‹','shNav',row);pv.type='button';pv.onclick=()=>focusLook(LK.i-1);
    const buy=el('button',`Buy for ${nm()} · ${t.price} coins`,'shBuy',row);buy.type='button';buy.disabled=!!EAT;buy.onclick=()=>{closeLook();serveTreat(t.id)};
    const nx=el('button','›','shNav',row);nx.type='button';nx.onclick=()=>focusLook(LK.i+1);const dn=el('button','Done',null,row);dn.type='button';dn.onclick=closeLook}}
function closeLook(){if(!LK)return;unspin();window.removeEventListener('keydown',LK.key,true);LK.card.remove();LK=null;try{G.camRelease()}catch(e){}if(!EAT||!EAT.cam)G.lockInput(false)}

/* ───────────────── Nest & Paw: buying + arranging ───────────────── */
function freeSlotFor(id,d){const it=ITEM[id];const cands=SLOT_ORDER.filter(s=>SLOTS[s].kind===it.kind&&!(it.tall&&SLOTS[s].noTall));
  const empty=cands.find(s=>!d.placed[s]);if(empty)return empty;if(it.kind==='bed'||it.kind==='rug')return cands[0];return null}
function placeIn(slot,id){const d=ensureDecor(G.S);for(const s of Object.keys(d.placed))if(d.placed[s]===id)delete d.placed[s];if(id)d.placed[slot]=id;else delete d.placed[slot];computeFx(d);try{G.refreshHome()}catch(e){console.error(e)}}
function buyDecor(id){const it=ITEM[id],d=ensureDecor(G.S);if(d.owned.includes(id))return;if(!G.spend(it.price,it.name.toLowerCase()))return;
  d.owned.push(id);const slot=freeSlotFor(id,d);if(slot)placeIn(slot,id);else{computeFx(d);try{G.refreshHome()}catch(e){}}
  G.sfx('chime');const e=NPD.find(x=>x.id===id);if(e){const p=e.obj.getWorldPosition(new T.Vector3());p.y+=.6;G.emit('spark',p,8,{size:.16,spread:.7,up:.8})}
  mabel.line(['Lovely choice! I\'ll have it sent round to yours.','Ooh, that will look smashing at home.','Delivered by teatime, dear.','{dog} is going to love that.']);mabel.hop();
  G.toast(slot?`${it.name} is on its way home · ${SLOTS[slot].label.toLowerCase()}`:`${it.name} is yours · arrange it from Mabel's catalogue`);
  if(it.kind==='bed')G.moment('decor-bed',`You brought home a ${it.name.toLowerCase()}. ${nm()} tested it immediately.`);
  else G.moment('decor-first',`The first thing you bought for home at Nest & Paw: a ${it.name.toLowerCase()}.`);
  renderLook()}
function npSheet(tab){const body=sheet('Nest & Paw',`Things to make home cosier for ${nm()}.`);if(!body)return;
  const draw=(tb)=>{body.textContent='';const S=G.S,d=ensureDecor(S);const tabs=el('div',null,'shTabs',body);
    [['shop','Shop'],['arrange','Arrange home']].forEach(([k,l])=>{const b=el('button',l,'plIt',tabs);b.type='button';if(k===tb)b.classList.add('on');b.onclick=()=>draw(k)});
    if(tb==='shop'){for(const kind of['bed','rug','floor','wall']){el('h3',KIND_LABEL[kind],null,body);const row=el('div',null,'plRow',body);
        DECOR.filter(i=>i.kind===kind).forEach(it=>{const placed=Object.values(d.placed).includes(it.id),own=d.owned.includes(it.id);
          swBtn(row,it.sw,it.name,own?(placed?'In your home':'Owned'):`${it.price} coins`,()=>{const idx=NPD.findIndex(x=>x.id===it.id);openLook('decor',idx<0?0:idx)},own)})}
      el('p','Tap anything to take a closer look in the shop.','shNote',body)}
    else{if(!d.owned.length){el('p','Nothing to arrange yet. Pick something from the Shop tab first.','shNote',body);return}
      for(const slot of SLOT_ORDER){const s=SLOTS[slot],opts=d.owned.filter(id=>ITEM[id].kind===s.kind&&!(ITEM[id].tall&&s.noTall));if(!opts.length)continue;
        el('h3',s.label,null,body);const row=el('div',null,'plRow',body);
        swBtn(row,'transparent',s.kind==='bed'?'Old bed':s.kind==='rug'?'Old rug':'Empty',null,()=>{placeIn(slot,null);G.sfx('chime');draw('arrange')},!d.placed[slot]).querySelector('.sw').style.boxShadow='inset 0 0 0 2px rgba(0,0,0,.15)';
        opts.forEach(id=>{const it=ITEM[id];const where=Object.keys(d.placed).find(k=>d.placed[k]===id);
          swBtn(row,it.sw,it.name,where&&where!==slot?`now: ${SLOTS[where].label.toLowerCase()}`:null,()=>{placeIn(slot,id);G.sfx('chime');draw('arrange')},d.placed[slot]===id)})}
      el('h3','Return an item (half back)',null,body);const row=el('div',null,'plRow',body);
      d.owned.forEach(id=>{const it=ITEM[id],back=Math.floor(it.price/2);let armed=false;const b=swBtn(row,it.sw,it.name,`+${back} coins`,()=>{
        if(!armed){armed=true;b.classList.add('shWarn');b.querySelector('small').textContent=`tap again to return (+${back})`;return}
        d.owned=d.owned.filter(x=>x!==id);for(const k of Object.keys(d.placed))if(d.placed[k]===id)delete d.placed[k];computeFx(d);try{G.refreshHome()}catch(e){}
        G.earn(back,`returned the ${it.name.toLowerCase()}`);draw('arrange')})});
      el('p','Changes show up next time you are home.','shNote',body)}};
  draw(tab||'shop')}

/* ───────────────── The Barkery: treats + eating ───────────────── */
let EAT=null;const _wp=new T.Vector3();
function bkSheet(){const body=sheet('The Barkery',`Fresh treats for ${nm()}, eaten at the pup table outside.`);if(!body)return;const row=el('div',null,'plRow',body);
  TREATS.forEach(t=>swBtn(row,t.sw,`${t.name} · ${t.price}`,boostText(t)+(t.party?' · party!':''),()=>{closeSheet();serveTreat(t.id)}));
  const lk=el('button','Look in the treat case','plIt',body);lk.type='button';lk.style.marginTop='10px';lk.onclick=()=>{closeSheet();openLook('treat',0)}}
function serveTreat(id){const t=TREAT[id],S=G.S;if(!t)return;
  if(EAT){G.toast(`${nm()} is still eating!`);return}
  const st=G.dogState?G.dogState():'';if(G.dogBusy()&&st!=='scriptHold'){G.toast(`${nm()} is busy right now.`);return}
  const dp=G.dogPos();if(Math.hypot(dp.x-SEAT.x,dp.z-SEAT.z)>35){G.toast(`Bring ${nm()} along first!`);return}
  if(S.need.full>=96&&!t.party){G.toast(`${nm()} is stuffed. Maybe after a walk!`);return}
  if(!G.spend(t.price,t.name.toLowerCase()))return;
  const mesh=new T.Mesh(treatGeo(id),M.vc);mesh.castShadow=true;const sc=t.party?1.6:1.8;mesh.scale.setScalar(sc);mesh.position.copy(PLATE);mesh.rotation.y=PI;root.add(mesh);
  let flame=null;if(t.party){flame=new T.Mesh(flameGeo,M.glow);flame.position.set(PLATE.x,PLATE.y+CAKE_FLAME_Y*sc,PLATE.z);root.add(flame)}
  EAT={id,t0:NOW,mesh,flame,sc,cam:false,hats:[]};G.emit('spark',PLATE.clone().setY(PLATE.y+.2),6,{size:.14,spread:.5,up:.6});G.sfx('chime');
  bun.say(t.party?`Happy birthday, {dog}! Cake's on the pup table!`:`One ${t.name.toLowerCase()}, coming right up! It's on the pup table outside.`);bun.hop();
  if(t.party)party();
  G.dogScript({type:'goto',x:SEAT.x,z:SEAT.z,speed:3.4,then:()=>eatPhase(t)})}
function eatPhase(t){if(!EAT)return;EAT.cam=true;G.lockInput(true);G.camHold(V(TBL.x+1.55,G0+.95,TBL.z+.55),V(TBL.x-.05,G0+.42,TBL.z-.42));
  const rig=G.dog();let prev=0,bites=0;const bitesN=Math.max(3,Math.round(t.dur*.66));
  runPhases([
    {dur:.7,tick:(el,dt,D,t2)=>{D.x=lerp(D.x,SEAT.x,dt*6);D.z=lerp(D.z,SEAT.z,dt*6);D.yaw+=angD(D.yaw,0)*Math.min(1,dt*8);D.spd=0;sitPose(t2);t2.wag=1.3;t2.wsp=16;t2.ear=.6;t2.np=.2;t2.hp=.2},
      end:()=>{if(EAT&&EAT.flame){EAT.flame.visible=false;G.emit('dust',EAT.flame.position.clone(),3,{size:.12,up:.4,g:0,life:.8})}}},
    {dur:t.dur,tick:(el,dt,D,t2)=>{D.x=lerp(D.x,SEAT.x,dt*6);D.z=lerp(D.z,SEAT.z,dt*6);D.spd=0;sitPose(t2);const c=Math.sin(el*4.4);t2.np=.7+.55*Math.max(0,c);t2.hp=.25+.25*Math.max(0,c);
      t2.wag=1.3;t2.wsp=17;t2.eye=.6;t2.ear=.25;
      if(prev<.85&&c>=.85&&EAT){bites++;try{G.sfx('crunch')}catch(e){}if(rig&&rig.mouth){rig.mouth.getWorldPosition(_wp);G.emit('crumb',_wp,3,{size:.06,up:.7,g:-3,life:.7})}
        const k=Math.max(.15,1-bites/bitesN);EAT.mesh.scale.setScalar(EAT.sc*k);if(bites>=bitesN)EAT.mesh.visible=false}prev=c},
      anim:(r,dt,time)=>{r.tail.rotation.z=Math.sin(time*19)*.95;r.head.rotation.z=Math.sin(time*9)*.07}},
    {dur:1.4,tick:(el,dt,D,t2)=>{sitPose(t2);t2.np=-.1;t2.hp=-.25;t2.tng=1;t2.wag=1.5;t2.wsp=22;t2.ear=.7;t2.eye=.45},anim:(r,dt,time)=>{r.tail.rotation.z=Math.sin(time*22)*1;r.tongue.visible=true}},
  ],()=>finishEat(t))}
function finishEat(t){const S=G.S,sh=ensureShops(S);for(const[k,v]of Object.entries(t.boost))S.need[k]=cl100((S.need[k]||0)+v);G.bond(t.bond,'treat');
  sh.treats[t.id]=(sh.treats[t.id]|0)+1;if(t.party)sh.cakes++;
  try{const rig=G.dog();rig.head.getWorldPosition(_wp);_wp.y+=.3;G.emit('heart',_wp,3,{size:.17,up:.6,life:1.5})}catch(e){}
  G.toast(`${nm()} loved the ${t.name.toLowerCase()}! ${boostText(t)}`);
  G.moment('barkery-first',`${nm()}'s first treat from The Barkery: a ${t.name.toLowerCase()}. Crumbs everywhere.`);
  bun.line(['Crumbs mean they liked it!','Come back any time, {dog}.','Clean plate! A true connoisseur.']);
  endEat(false)}
function endEat(force){if(!EAT)return;const e=EAT;EAT=null;if(e.mesh.parent)e.mesh.parent.remove(e.mesh);if(e.flame&&e.flame.parent)e.flame.parent.remove(e.flame);
  try{G.camRelease()}catch(x){}if(!LK)G.lockInput(false);try{G.dogFree()}catch(x){}
  if(e.hats.length)later(force?0:9,()=>e.hats.forEach(h=>h.parent&&h.parent.remove(h)));if(LK)renderLook()}
/* party */
const CONF_N=110,confG=new T.PlaneGeometry(.07,.045),conf=new T.InstancedMesh(confG,new T.MeshBasicMaterial({side:T.DoubleSide}),CONF_N);conf.frustumCulled=false;conf.visible=false;root.add(conf);
const CP=[],dummy=new T.Object3D(),CC=[0xd8634f,0xf3c95a,0x3f7e8a,0xf2a3b5,0x8f78a8,0xf6efe2];
for(let i=0;i<CONF_N;i++){CP.push({p:new T.Vector3(),v:new T.Vector3(),r:new T.Euler(),w:new T.Vector3()});conf.setColorAt(i,new T.Color(CC[i%CC.length]))}if(conf.instanceColor)conf.instanceColor.needsUpdate=true;
let confT=0,partyT=0;
function confetti(x,y,z){conf.visible=true;confT=4.5;CP.forEach(c=>{c.p.set(x+(Math.random()-.5)*.4,y,z+(Math.random()-.5)*.4);c.v.set((Math.random()-.5)*3.4,2.5+Math.random()*3.5,(Math.random()-.5)*3.4);c.r.set(Math.random()*6,Math.random()*6,Math.random()*6);c.w.set(Math.random()*9,Math.random()*9,Math.random()*9)})}
function partyHat(rig,y){if(!rig||!rig.head)return null;const b=Bld();b.add(b.g.CONE,0xd8634f,0,.13,0,.09,.26,.09);b.add(b.g.TOR,0xf3c95a,0,.04,0,.088,.088,.15,-PI/2);
  for(let i=0;i<4;i++)b.ball(.018,0xf6efe2,Math.cos(i*1.7)*.05,.08+i*.035,Math.sin(i*1.7)*.05+.02,1,1,b.g.SPL);b.ball(.035,0xf3c95a,0,.27,0);
  const h=b.mesh(M.vc,null,true);h.position.set(0,y||.15,-.01);h.rotation.z=-.18;h.userData.acc=0;rig.head.add(h);return h}
function party(){confetti(TBL.x,G0+.5,TBL.z);later(.7,()=>confetti(TBL.x-.6,G0+1.8,TBL.z+.4));partyT=8;G.sfx('chime');later(.4,()=>G.sfx('bark'));
  const h=partyHat(G.dog());if(h&&EAT)EAT.hats.push(h);
  const pal=G.pal&&G.pal();if(pal){try{pal.celebrate();later(1.6,()=>pal.celebrate&&pal.celebrate());later(3.4,()=>pal.celebrate&&pal.celebrate());
    const h2=partyHat(pal.dog);if(h2&&EAT)EAT.hats.push(h2)}catch(e){console.error(e)}}
  KEEPERS.forEach(k=>{k.wave();k.hop()});later(1.2,()=>mabel.say('Happy birthday, {dog}!',3.5));
  G.moment('barkery-birthday',`A birthday party at The Barkery: confetti, one candle, and ${nm()} in a paper hat${pal?' with a best friend at their side':''}.`)}

/* ───────────────── picking ───────────────── */
const rayHits=[];
G.onPick((ray)=>{const p=G.player;if(Math.hypot(p.x-23,p.z-66)>32)return false;rayHits.length=0;
  const hits=ray.intersectObjects(PICK.concat([shellMesh,innerMesh]),true);if(!hits.length||hits[0].distance>18)return false;
  let o=hits[0].object;if(o===innerMesh)return false;while(o&&!(o.userData&&o.userData.shop))o=o.parent;if(!o)return false;const s=o.userData.shop;
  if(s.type==='wall')return false;
  if(s.type==='decor'){if(LK&&LK.kind==='decor')focusLook(s.idx);else openLook('decor',s.idx);return true}
  if(s.type==='treat'){if(LK&&LK.kind==='treat')focusLook(s.idx);else openLook('treat',s.idx);return true}
  if(s.type==='book'){mabel.say('Have a browse, dear. You can arrange your home in there too.');npSheet('shop');return true}
  if(s.type==='keeper'){const k=s.k==='mabel'?mabel:bun;k.line(k.o.chat);k.wave();if(k===mabel)npSheet('shop');else bkSheet();return true}
  return false});

/* ───────────────── places ───────────────── */
places.push({id:'np',name:'Nest & Paw',x:NPX,z:FZ-1.6,r:2.4,prompt:'Window-shop at Nest & Paw'});
places.push({id:'np_desk',name:'Nest & Paw counter',noLabel:true,x:NPX+3.0,z:FZ+6.8,r:1.7,prompt:'Talk to Mabel · catalogue & arrange home'});
places.push({id:'bk',name:'The Barkery',x:BKX,z:FZ-1.6,r:2.4,prompt:()=>EAT?`${nm()} is enjoying a treat`:'Order a treat at The Barkery'});
places.push({id:'bk_case',name:'Barkery treat case',noLabel:true,x:BKX-.5,z:FZ+4.7,r:1.8,prompt:'Look in the treat case'});
function interact(id){try{
  if(id==='np')openLook('decor',0);
  else if(id==='np_desk'){mabel.line(['What can I find for you?','The catalogue has everything, dear.']);npSheet('shop')}
  else if(id==='bk'){if(!EAT)bkSheet()}
  else if(id==='bk_case')openLook('treat',0)}catch(e){console.error('shops interact',e)}}

/* ───────────────── per-frame ───────────────── */
function update(dt,time){NOW+=dt;
  for(let i=timers.length-1;i>=0;i--)if(NOW>=timers[i].t){const f=timers[i].fn;timers.splice(i,1);try{f()}catch(e){console.error(e)}}
  const p=G.player,near=Math.hypot(p.x-23,p.z-62)<45;
  if(near)for(const k of KEEPERS)k.update(dt,NOW,p.x,p.z);
  if(LK){const e=LK.list[LK.i];LK.spinT+=dt;if(e&&e.obj&&!e.hang&&!e.wall&&(LK.kind==='decor'||e.spin))e.obj.rotation.y=(e.baseRy||0)+Math.sin(LK.spinT*.9)*.9}
  const pulse=partyT>0?6:1.6;if(partyT>0)partyT-=dt;const a=.78+.22*Math.sin(NOW*pulse),bb2=.78+.22*Math.sin(NOW*pulse+PI);M.glowA.color.setScalar(a);M.glowB.color.setScalar(bb2);
  const fl=1+Math.sin(NOW*23)*.12+Math.sin(NOW*37)*.08;caseFlame.scale.set(1,fl,1);if(EAT&&EAT.flame)EAT.flame.scale.set(1,fl,1);
  if(confT>0){confT-=dt;for(let i=0;i<CONF_N;i++){const c=CP[i];c.v.y-=4.2*dt;c.v.multiplyScalar(1-dt*1.2);if(c.v.y<-.9)c.v.y=-.9;c.p.addScaledVector(c.v,dt);if(c.p.y<G0+.02){c.p.y=G0+.02;c.v.set(0,0,0)}
      else{c.r.x+=c.w.x*dt;c.r.y+=c.w.y*dt;c.r.z+=c.w.z*dt}dummy.position.copy(c.p);dummy.rotation.copy(c.r);const s=confT<1?confT:1;dummy.scale.setScalar(s);dummy.updateMatrix();conf.setMatrixAt(i,dummy.matrix)}
    conf.instanceMatrix.needsUpdate=true;if(confT<=0)conf.visible=false}
  if(EAT&&NOW-EAT.t0>40){console.warn('shops: treat timed out');endEat(true)}}

/* ───────────────── hooks for index.html ───────────────── */
window.SHOP_HOOKS={homeIdle,napJoy:()=>{const d=G.S.decor;return d&&d.fx?d.fx.napJoy||0:0},arrange:()=>npSheet('arrange'),shop:()=>npSheet('shop'),
  decorFx:()=>(G.S.decor&&G.S.decor.fx)||null};
return{boxes,circles,places,update,interact}}});
})();
