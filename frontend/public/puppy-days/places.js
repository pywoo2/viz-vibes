/* places.js — venues: Market street (A: groomer, boutique, café), Fountain plaza (B: fountain, flower cart, photo booth), Agility yard (C).
   Defines window.buildPlaces(scene, H, G) → {boxes, circles, buildings, places, update, interact, dressDog, needsDress, closeSheet, openSheet}
   Save keys: S.acc, S.accOwned, S.groom, S.cafe, S.fountain, S.wishes, S.flowers, S.photos, S.agilityBest, S.agilityRuns */
(function(){
'use strict';
const STAGE=['shy strangers','curious about each other','friendly','buddies','best friends','inseparable'];
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const COLLARS=[['red','Red',0xd2504a,0],['teal','Teal',0x3f7e8a,12],['mustard','Mustard',0xd9a83a,12],['lilac','Lilac',0xb39ad6,12],
  ['forest','Forest green',0x4f7a4a,14],['navy','Navy',0x2f3f6a,14],['rose','Rose pink',0xe58fa6,14],['sky','Sky blue',0x8fc3e0,14],['ink','Midnight',0x3a3140,16]];
const COLLAR={};COLLARS.forEach(c=>COLLAR[c[0]]=c[2]);
const ITEMS=[...COLLARS.map(([id,n,c,p])=>({id,slot:'collar',name:n+' collar',lv:0,p,sw:hex(c)})),
  {id:'bandana',slot:'neck',name:'Coral bandana',lv:0,p:18,sw:'#d8634f'},
  {id:'scarf',slot:'neck',name:'Cosy scarf',lv:0,p:24,sw:'#c2453a',season:'winter'},
  {id:'bowtie',slot:'neck',name:'Bow tie',lv:3,p:30,sw:'#2f5f8a'},
  {id:'crown',slot:'head',name:'Flower crown',lv:1,p:28,sw:'#f2a3b5',season:'spring'},
  {id:'beanie',slot:'head',name:'Knitted beanie',lv:0,p:26,sw:'#d9a83a',season:'winter'},
  {id:'sunhat',slot:'head',name:'Straw sun hat',lv:0,p:30,sw:'#e8cf8a',season:'summer'},
  {id:'beret',slot:'head',name:'Tiny beret',lv:2,p:32,sw:'#b8423a'},
  {id:'specs',slot:'face',name:'Round specs',lv:0,p:34,sw:'#3a3140'},
  {id:'shades',slot:'face',name:'Sunglasses',lv:1,p:38,sw:'#2a2a33',season:'summer'},
  {id:'raincoat',slot:'body',name:'Yellow raincoat',lv:1,p:48,sw:'#f3c95a',season:'autumn'},
  {id:'cape',slot:'body',name:'Velvet cape',lv:2,p:55,sw:'#6a4a9a'},
  {id:'star',slot:'tag',name:'Star tag',lv:4,p:40,sw:'#e8c45a'}];
const ITEM={};ITEMS.forEach(i=>ITEM[i.id]=i);
const SLOTS=[['collar','Collars'],['neck','Neckwear'],['head','Hats'],['face','Glasses'],['body','Coats & capes'],['tag','Tags']];
const FLOWERS={rose:{n:'Roses',one:'rose',c:0xd2504a,mid:0x8a2a30},sunflower:{n:'Sunflowers',one:'sunflower',c:0xf3c95a,mid:0x7a4a2a},
  tulip:{n:'Tulips',one:'tulip',c:0xf2a3b5,mid:0xe07a95},lavender:{n:'Lavender',one:'lavender sprig',c:0xb39ad6,mid:0x8a6ab8},daisy:{n:'Daisies',one:'daisy',c:0xf6f0e4,mid:0xf3c95a}};
const FLOWER_PRICE=4,PHOTO_PRICE=5,MAX_PHOTOS=8;
const WISHES=['More sunny walks','That they always feel safe','Many years together','A pocket that never runs out of treats','That every puddle is a good puddle'];
const season=()=>{try{return window.Seasons&&Seasons.current?Seasons.current():null}catch(e){return null}};
const today=()=>new Date().toDateString();

/* ───────── home decor: flowers in a vase on the sill, framed photos on top of the shelf ───────── */
const photoTex={};
(window.HOME_DECOR=window.HOME_DECOR||[]).push(function(group,S,H,G){
  const T=THREE,PI=Math.PI;
  const fl=S.flowers&&S.flowers.home;
  if(fl&&FLOWERS[fl.k]){const age=(Date.now()-fl.t)/864e5;if(age<7){const f=FLOWERS[fl.k],wilt=age>4;
    const g=new T.Group();g.position.set(1.95,1.16,-4.84);group.add(g);
    H.mk(new T.CylinderGeometry(.075,.06,.2,14),H.toon({color:0x9fc9d0}),0,.1,0,g);
    for(let i=0;i<5;i++){const a=i*1.26,lean=.22+(i%2)*.1,st=H.mk(new T.CylinderGeometry(.006,.006,.3,4),H.M(0x5a8a4a),Math.cos(a)*.03,.32,Math.sin(a)*.03,g);st.rotation.set(Math.sin(a)*lean,0,-Math.cos(a)*lean);
      const tip=new T.Vector3(Math.cos(a)*.03+Math.cos(a)*Math.sin(lean)*.15,.32+Math.cos(lean)*.15-(wilt?.06:0),Math.sin(a)*.03+Math.sin(a)*Math.sin(lean)*.15);
      const b=H.mk(H.ICO,H.M(wilt?0x9a7a6a:f.c),tip.x,tip.y,tip.z,g);b.scale.setScalar(fl.k==='sunflower'?.055:.042);
      if(fl.k==='sunflower'||fl.k==='daisy'){const c=H.mk(H.SPH,H.M(f.mid),tip.x,tip.y+.012,tip.z,g);c.scale.setScalar(.022)}}}}
  const ph=(S.photos||[]).slice(-3);
  ph.forEach((p,i)=>{try{if(!photoTex[p.t]){photoTex[p.t]=new T.TextureLoader().load(p.src)}
    const g=new T.Group();g.position.set(3.32+i*.48,2.2,-4.62);g.rotation.set(-.12,(i-1)*-.12,0);group.add(g);
    H.mk(new T.BoxGeometry(.42,.36,.03),H.M(0x5a4334),0,.19,0,g);
    const pm=new T.Mesh(new T.PlaneGeometry(.38,.32),H.toon({map:photoTex[p.t]}));pm.position.set(0,.19,.017);g.add(pm);
    const leg=H.mk(new T.BoxGeometry(.03,.3,.02),H.M(0x5a4334),0,.14,-.08,g);leg.rotation.x=.4}catch(e){}});
});

window.buildPlaces=function(scene,H,G){
const T=THREE,PI=Math.PI,TAU=PI*2,M=H.M,G0=.06;
const BX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,16),SPH=H.SPH,ICO=H.ICO;
const POT=new T.CylinderGeometry(1,.75,1,12),BOWL=new T.CylinderGeometry(1,.55,1,24);
const boxes=[],circles=[],buildings=[],timers=[],rr=H.rng(4242);
const bx=(w,h,d,m,x,y,z,p)=>{const o=H.mk(BX,m,x,y,z,p);o.scale.set(w,h,d);return o};
const cy=(r,h,m,x,y,z,p,g)=>{const o=H.mk(g||CYL,m,x,y,z,p);o.scale.set(r,h,r);return o};
const ball=(r,m,x,y,z,p,g)=>{const o=H.mk(g||SPH,m,x,y,z,p);o.scale.setScalar(r);return o};
const grp=(x,z,p,ry)=>{const g=new T.Group();g.position.set(x,0,z);if(ry)g.rotation.y=ry;(p||scene).add(g);return g};
const solid=(minX,maxX,minZ,maxZ,h)=>boxes.push({minX,maxX,minZ,maxZ,h});
const later=(t,fn)=>timers.push({t,fn});
const nm=()=>(G.S&&G.S.name)||'your pup';
const cl=v=>Math.max(0,Math.min(100,v));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const V=(x,y,z)=>new T.Vector3(x,y,z);
const pick=a=>a[(Math.random()*a.length)|0];
const angD=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d};
const dogHead=()=>{const d=G.dogPos();return V(d.x,d.y+.9,d.z)};
const faceP=(x,z)=>{const p=G.player;return Math.atan2(p.x-x,p.z-z)};
function textTex(w,h,draw){const t=H.canvasTex(w,h,draw);
  if(document.fonts&&document.fonts.load)document.fonts.load('700 40px Caveat').then(()=>{const c=t.image.getContext('2d');c.clearRect(0,0,w,h);draw(c,w,h);t.needsUpdate=true}).catch(()=>{});return t}
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
const signTex=(text,bg,fg,w=512,h=160,size=88)=>textTex(w,h,(c,W,Hh)=>{c.fillStyle=fg;rrect(c,0,0,W,Hh,26);c.fill();c.fillStyle=bg;rrect(c,9,9,W-18,Hh-18,20);c.fill();
  c.fillStyle=fg;c.font=`700 ${size}px Caveat, cursive`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,W/2,Hh/2+5)});
const stripes=(a,b,n)=>H.canvasTex(128,16,(c,W,Hh)=>{for(let i=0;i<n;i++){c.fillStyle=i%2?b:a;c.fillRect(i*W/n,0,W/n+1,Hh)}});
const GABLE=(()=>{const s=new T.Shape();s.moveTo(-1,0);s.lineTo(1,0);s.lineTo(0,1);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);g.rotateY(PI/2);return g})();
const HEMI=new T.SphereGeometry(1,16,8,0,TAU,0,PI/2),TAPER=new T.CylinderGeometry(.8,1,1,14),DOME=new T.SphereGeometry(1,16,8,0,TAU,0,PI/2);
const PICK_M=new T.MeshBasicMaterial({visible:false}),picks=[];
function pickBox(w,h,d,x,y,z,p,data){const o=new T.Mesh(BX,PICK_M);o.scale.set(w,h,d);o.position.set(x,y,z);o.userData.pick=data;o.userData.keep=1;p.add(o);picks.push(o);return o}

/* merge static meshes under root into a few meshes (plain colours → one vertex-coloured mesh; textured/special → one per material) */
const VC=H.toon({vertexColors:true});
function bake(root){
  root.updateMatrixWorld(true);
  const inv=new T.Matrix4().copy(root.matrixWorld).invert(),nmx=new T.Matrix3(),v=new T.Vector3(),B=new Map(),rm=[];
  root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material))return;
    for(let p=o;p&&p!==root;p=p.parent)if(p.userData.keep)return;
    const mt=o.material,g=o.geometry;if(!g||!g.attributes.position||!g.attributes.normal)return;
    const plain=mt.isMeshToonMaterial&&!mt.map&&!mt.transparent&&mt.visible!==false&&!(mt.emissive&&mt.emissive.getHex())&&!(mt.userData&&mt.userData.season)&&mt.side===T.FrontSide&&!mt.vertexColors;
    const key=plain?'vc':mt.uuid;if(!B.has(key))B.set(key,{mat:plain?VC:mt,parts:[],vc:plain,cast:false});const b=B.get(key);
    b.parts.push({g,m:new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),c:plain?mt.color:null});if(o.castShadow)b.cast=true;rm.push(o)});
  rm.forEach(o=>o.parent&&o.parent.remove(o));
  for(const b of B.values()){let nv=0,ni=0;for(const p of b.parts){const c=p.g.attributes.position.count;nv+=c;ni+=p.g.index?p.g.index.count:c}
    const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),C=b.vc?new Float32Array(nv*3):null,I=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
    let ov=0,oi=0;
    for(const p of b.parts){const g=p.g,pa=g.attributes.position,na=g.attributes.normal,ua=g.attributes.uv;nmx.getNormalMatrix(p.m);
      for(let i=0;i<pa.count;i++){const j=(ov+i)*3;v.fromBufferAttribute(pa,i).applyMatrix4(p.m);P[j]=v.x;P[j+1]=v.y;P[j+2]=v.z;
        v.fromBufferAttribute(na,i).applyMatrix3(nmx).normalize();N[j]=v.x;N[j+1]=v.y;N[j+2]=v.z;
        if(ua){U[(ov+i)*2]=ua.getX(i);U[(ov+i)*2+1]=ua.getY(i)}if(C){C[j]=p.c.r;C[j+1]=p.c.g;C[j+2]=p.c.b}}
      if(g.index){for(let i=0;i<g.index.count;i++)I[oi+i]=g.index.getX(i)+ov;oi+=g.index.count}else{for(let i=0;i<pa.count;i++)I[oi+i]=ov+i;oi+=pa.count}
      ov+=pa.count}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setAttribute('normal',new T.BufferAttribute(N,3));geo.setAttribute('uv',new T.BufferAttribute(U,2));
    if(C)geo.setAttribute('color',new T.BufferAttribute(C,3));geo.setIndex(new T.BufferAttribute(I,1));geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,b.mat);mesh.castShadow=b.cast;mesh.receiveShadow=true;root.add(mesh)}}

/* little toy-like townsfolk */
function person(o){
  const g=new T.Group(),m2=(geo,c,x,y,z,p,sx,sy,sz)=>{const m=H.mk(geo,M(c),x,y,z,p);m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);return m};
  const torso=new T.Group();g.add(torso);
  m2(TAPER,o.top,0,1.12,0,torso,.2,.56,.15);m2(SPH,o.top,0,1.39,0,torso,.2,.07,.14);m2(SPH,o.bottom,0,.86,0,torso,.2,.1,.15);
  if(o.apron){m2(BX,o.apron,0,1.0,.15,torso,.3,.48,.02);m2(BX,o.apron,0,1.27,.135,torso,.18,.12,.02)}
  m2(CYL,o.skin,0,1.45,0,torso,.055,.1,.055);
  const head=new T.Group();head.position.set(0,1.6,0);g.add(head);
  m2(SPH,o.skin,0,0,0,head,.15,.16,.15);for(const s of[-1,1]){m2(SPH,0x3a3140,s*.055,.015,.137,head,.019);m2(SPH,0xe89a8a,s*.085,-.04,.115,head,.032,.02,.02)}
  m2(SPH,o.skin,0,-.02,.152,head,.026);
  const hc=m2(HEMI,o.hair,0,.015,-.012,head,.165,.17,.168);hc.rotation.x=-.38;m2(SPH,o.hair,0,-.03,-.07,head,.15,.15,.1);
  if(o.bun)m2(SPH,o.hair,0,.13,-.11,head,.065);
  if(o.hat==='straw'){m2(CYL,0xe8cf8a,0,.13,0,head,.29,.012,.29);m2(TAPER,0xe8cf8a,0,.19,-.01,head,.14,.11,.14);m2(CYL,o.band||0xd8634f,0,.15,-.01,head,.142,.022,.142)}
  if(o.hat==='knit'){const k=m2(HEMI,o.hatC||0x3f7e8a,0,.04,-.01,head,.172,.17,.172);k.rotation.x=-.2;m2(SPH,0xf6efe2,0,.21,-.05,head,.045)}
  if(o.hat==='band'){const b=m2(new T.TorusGeometry(1,.12,6,18),o.hatC||0xf2a3b5,0,.06,0,head,.163);b.rotation.x=PI/2-.4}
  const arms=[-1,1].map(s=>{const a=new T.Group();a.position.set(s*.25,1.38,0);g.add(a);m2(CYL,o.top,0,-.25,0,a,.052,.5,.052);m2(SPH,o.skin,0,-.54,0,a,.058);a.rotation.z=s*.08;return a});
  const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.09,.84,0);g.add(l);m2(CYL,o.bottom,0,-.4,0,l,.066,.8,.066);m2(SPH,o.shoe||0x4a3a30,0,-.8,.04,l,.07,.05,.11);return l});
  [torso,head,...arms,...legs].forEach(bake);
  return {g,head,arms,legs,torso,ph:Math.random()*6,look:0,wave:0}}
function npcLook(n,dt,tx,tz,range){const p=n.g.position,dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);let want=0;
  if(d<(range||6))want=clamp(angD(n.g.rotation.y,Math.atan2(dx,dz)),-1.1,1.1);n.look+=(want-n.look)*Math.min(1,dt*4);n.head.rotation.y=n.look}
function npcIdle(n,dt,time){n.torso.scale.y=1+Math.sin(time*1.7+n.ph)*.012;n.head.position.y=1.6+Math.sin(time*1.7+n.ph)*.006;
  if(n.wave>0){n.wave-=dt;n.arms[1].rotation.z=2.5+Math.sin(time*11)*.35}else n.arms[1].rotation.z+=(.08-n.arms[1].rotation.z)*Math.min(1,dt*6);n.arms[0].rotation.z+=(-.08-n.arms[0].rotation.z)*Math.min(1,dt*6)}
function npcWalk(n,dt,sp){n.ph+=dt*sp*5.5;const s=Math.sin(n.ph)*.5*Math.min(1,sp);n.legs[0].rotation.x=s;n.legs[1].rotation.x=-s;n.arms[0].rotation.x=-s*.8;n.arms[1].rotation.x=s*.8}

// shared materials
const mGlass=H.toon({color:0xc4dfe2,emissive:0x23363a}),mWarm=H.toon({color:0xf7dba0,emissive:0x5a3a12});
const mClear=H.toon({color:0xdff0f2,transparent:true,opacity:.25,depthWrite:false});
const mIron=M(0x3a3140),mPot=M(0xc4704a),mLeaf=M(0x6f9a55),mLeaf2=M(0x88ad62),mStone=M(0xd9cdb8),mStone2=M(0xe9e0cf),mWhite=M(0xf6f0e4),mWood=M(0x9a6b47);
mLeaf.userData.season=mLeaf2.userData.season='leaf'; // seasons.js recolours these
function plant(x,z,p,s=1,fl){cy(.32*s,.5*s,mPot,x,G0+.25*s,z,p,POT);ball(.42*s,mLeaf,x,G0+.72*s,z,p,ICO);ball(.28*s,mLeaf2,x+.12*s,G0+.92*s,z-.05,p,ICO);
  if(fl)for(let k=0;k<3;k++)ball(.09*s,M(fl),x+Math.cos(k*2.1)*.3*s,G0+.95*s,z+Math.sin(k*2.1)*.3*s,p,ICO);circles.push({x,z,r:.35*s})}

/* ───────── accessories (geometry shared by the dog and the boutique displays) ───────── */
let AG=null;
function accGeo(){if(AG)return AG;const s=new T.Shape();for(let i=0;i<10;i++){const a=PI/2+i*PI/5,r=i%2?.45:1;i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r)}s.closePath();
  const star=new T.ExtrudeGeometry(s,{depth:.35,bevelEnabled:false});star.translate(0,0,-.17);
  return AG={cone3:new T.ConeGeometry(1,1,3),cone4:new T.ConeGeometry(1,1,4),band:new T.TorusGeometry(.133,.03,6,18),star,scarf:new T.TorusGeometry(.14,.045,8,20),
    cuff:new T.TorusGeometry(.2,.035,6,22),hband:new T.TorusGeometry(.14,.02,6,20),ring:new T.TorusGeometry(.048,.009,6,18),lens:new T.CircleGeometry(.045,18),
    shell:new T.SphereGeometry(1,20,10,0,TAU,0,PI*.56),cape:new T.SphereGeometry(1,20,8,0,TAU,0,PI*.36),capeCol:new T.TorusGeometry(.14,.03,6,18)}}
const knitTex=H.canvasTex(64,64,(c,w,h)=>{c.fillStyle='#d9a83a';c.fillRect(0,0,w,h);c.fillStyle='#c48f28';for(let x=0;x<w;x+=8)for(let y=0;y<h;y+=8){c.beginPath();c.moveTo(x,y);c.lineTo(x+4,y+6);c.lineTo(x+8,y);c.fill()}c.fillStyle='#f6efe2';c.fillRect(0,40,w,8)});
const mKnit=H.toon({map:knitTex}),mScarf=H.toon({map:stripes('#c2453a','#f6efe2',10)}),mLens=H.toon({color:0xcfe8f0,transparent:true,opacity:.35,depthWrite:false});
const mGold=H.toon({color:0xf3c95a,emissive:0x5a4510});
function tagO(o,p){o.userData.acc=1;o.traverse(c=>{c.castShadow=true;c.userData.acc=1});p.add(o);return o}
function accBuild(id,R){const g=accGeo();
  if(id==='bandana'){const o=new T.Group(),m=M(0xd8634f);const b=H.mk(g.band,m,0,.02,0,o);b.rotation.x=PI/2+.25;
    const t=H.mk(g.cone3,m,0,-.08,.12,o);t.scale.set(.15,.17,.05);t.rotation.set(-.35,0,PI);ball(.03,m,0,-.01,.145,o);tagO(o,R.neck)}
  if(id==='bowtie'){const o=new T.Group(),m=M(0x2f5f8a);for(const s of[-1,1]){const w=H.mk(g.cone4,m,s*.045,-.005,.145,o);w.scale.set(.045,.08,.03);w.rotation.z=s*PI/2}ball(.024,mWhite,0,-.005,.155,o);tagO(o,R.neck)}
  if(id==='scarf'){const o=new T.Group();const b=H.mk(g.scarf,mScarf,0,.03,0,o);b.rotation.x=PI/2+.25;
    const t1=bx(.08,.22,.03,mScarf,.07,-.1,.13,o);t1.rotation.set(-.3,0,.18);const t2=bx(.075,.17,.03,mScarf,-.01,-.08,.14,o);t2.rotation.set(-.35,0,-.2);tagO(o,R.neck)}
  if(id==='star'){const o=H.mk(g.star,mGold,0,-.065,.135);o.scale.setScalar(.045);tagO(o,R.neck)}
  if(id==='crown'){const o=new T.Group();o.position.set(0,.13,-.01);o.rotation.x=-.2;const cols=[0xf2a3b5,0xf3c95a,0xf6f0e4];
    for(let i=0;i<8;i++){const a=i/8*TAU;ball(.036,M(cols[i%3]),Math.cos(a)*.15,0,Math.sin(a)*.15,o,ICO);ball(.023,mLeaf,Math.cos(a+.39)*.155,-.01,Math.sin(a+.39)*.155,o,ICO)}tagO(o,R.head)}
  if(id==='beret'){const o=new T.Group();o.position.set(.03,.18,-.02);o.rotation.z=-.28;ball(1,M(0xb8423a),0,0,0,o).scale.set(.175,.05,.175);cy(.012,.05,M(0xb8423a),0,.05,0,o);tagO(o,R.head)}
  if(id==='beanie'){const o=new T.Group();o.position.set(0,.07,-.015);o.rotation.x=-.3;H.mk(HEMI,mKnit,0,0,0,o).scale.set(.2,.2,.2);
    const c=H.mk(g.cuff,M(0xf6efe2),0,.01,0,o);c.rotation.x=PI/2;ball(.055,M(0xf6efe2),0,.21,0,o,ICO);tagO(o,R.head)}
  if(id==='sunhat'){const o=new T.Group();o.position.set(0,.155,-.01);o.rotation.x=-.18;const m=M(0xe8cf8a);cy(.3,.014,m,0,0,0,o);cy(.135,.11,m,0,.06,0,o,TAPER);
    const b=H.mk(g.hband,M(0xd8634f),0,.025,0,o);b.rotation.x=PI/2;ball(.035,M(0xf2a3b5),.12,.035,.06,o,ICO);ball(.03,M(0xf6f0e4),.09,.035,.1,o,ICO);tagO(o,R.head)}
  if(id==='specs'||id==='shades'){const o=new T.Group(),fm=M(id==='shades'?0x24232b:0x3a3140);
    for(const s of[-1,1]){H.mk(g.ring,fm,s*.085,.045,.192,o);H.mk(g.lens,id==='shades'?M(0x34323c):mLens,s*.085,.045,.19,o);const a=bx(.012,.012,.17,fm,s*.142,.05,.11,o);a.rotation.y=s*.25}
    bx(.04,.012,.012,fm,0,.05,.2,o);tagO(o,R.head)}
  if(id==='raincoat'){const o=new T.Group(),m=M(0xf3c95a);H.mk(g.shell,m,0,.03,.24,o).scale.set(.275,.265,.455);ball(1,m,0,.23,.42,o).scale.set(.14,.09,.11);
    for(let k=0;k<3;k++)bx(.06,.022,.022,M(0x8a5a3a),.27,.0,.12+k*.13,o);tagO(o,R.body)}
  if(id==='cape'){const o=new T.Group(),m=M(0x6a4a9a);H.mk(g.cape,m,0,.04,.22,o).scale.set(.28,.272,.45);const c=H.mk(g.capeCol,m,0,.2,.52,o);c.rotation.x=PI/2+.45;
    ball(.032,mGold,0,.15,.67,o);const f=bx(.36,.02,.24,m,0,.1,-.18,o);f.rotation.x=1;const t=bx(.36,.025,.03,M(0xf3c95a),0,.0,-.24,o);t.rotation.x=1;tagO(o,R.body)}}
function flowerBuild(k,R){const f=FLOWERS[k];if(!f)return;const o=new T.Group();o.position.set(.11,0,.07);o.rotation.set(0,.9,0);
  if(k==='lavender'){for(let i=0;i<5;i++)ball(.016,M(f.c),0,-.04+i*.022,0,o,ICO)}
  else{for(let i=0;i<5;i++){const a=i/5*TAU;ball(.024,M(f.c),Math.cos(a)*.028,Math.sin(a)*.028,0,o,ICO)}ball(.019,M(f.mid),0,0,.012,o,ICO)}
  ball(1,mLeaf2,-.035,-.035,0,o,ICO).scale.set(.03,.012,.018);tagO(o,R.neck)}
function spaBuild(R,coatC){const o=new T.Group();o.position.set(0,.18,-.02);ball(1,M(coatC),0,0,0,o,ICO).scale.set(.075,.065,.075);
  for(const s of[-1,1]){const w=H.mk(accGeo().cone4,M(0xf2a3b5),s*.045,.06,-.01,o);w.scale.set(.04,.07,.025);w.rotation.z=s*PI/2}ball(.022,M(0xd8634f),0,.06,-.01,o);tagO(o,R.head)}

/* a ceramic dog bust/mannequin with the same head/neck/body frames as the dog rig */
const mCer=M(0xf1e4d2),mCer2=M(0xe3d2bb);
function mannequin(x,y,z,p,kind,sc){const root=new T.Group();root.position.set(x,y,z);root.scale.setScalar(sc||1);p.add(root);const R={};
  const headAt=(par,hx,hy,hz)=>{const h=new T.Group();h.position.set(hx,hy,hz);par.add(h);ball(1,mCer,0,0,0,h).scale.set(.19,.18,.19);ball(1,mCer,0,-.05,.15,h).scale.set(.105,.085,.12);
    ball(.038,mIron,0,-.015,.265,h);for(const s of[-1,1]){ball(.03,mIron,s*.085,.04,.15,h);const e=new T.Group();e.position.set(s*.15,.1,-.01);h.add(e);ball(1,mCer2,0,-.1,0,e).scale.set(.045,.13,.09)}return h};
  if(kind==='head'){cy(.12,.1,mWood,0,.05,0,root);ball(1,mCer,0,.16,0,root).scale.set(.12,.12,.1);R.head=headAt(root,0,.32,.02);R.neck=new T.Group()}
  else if(kind==='neck'){cy(.12,.1,mWood,0,.05,0,root);const n=new T.Group();n.position.set(0,.18,0);root.add(n);ball(1,mCer,0,.06,0,n).scale.set(.13,.16,.13);
    const c=H.mk(new T.TorusGeometry(.125,.022,8,20),mCer2,0,.02,0,n);c.rotation.x=PI/2+.25;R.neck=n;R.head=headAt(n,0,.17,.06)}
  else{cy(.025,.3,mIron,0,.15,.2,root);cy(.16,.03,mWood,0,.015,.2,root);const b=new T.Group();b.position.set(0,.44,-.22);root.add(b);
    ball(1,mCer,0,.02,.24,b).scale.set(.25,.24,.43);ball(1,mCer,0,.02,.5,b).scale.set(.19,.2,.16);
    const n=new T.Group();n.position.set(0,.14,.55);b.add(n);ball(1,mCer,0,.06,0,n).scale.set(.13,.16,.13);R.body=b;R.neck=n;R.head=headAt(n,0,.17,.06)}
  return R}

/* ───────── A: Market street ───────── */
const A=new T.Group();scene.add(A);
const FZ=-57.5,DEP=11,W=10;
function shop(o){
  const g=grp(o.x,FZ,A),fl=o.floors,Ht=fl*4.0+.3,wall=M(o.col),trim=M(o.trim);
  bx(W,Ht,DEP,wall,0,Ht/2,-DEP/2,g);
  bx(W+.2,.45,.3,trim,0,.25,.05,g);
  for(let f=1;f<fl;f++)bx(W+.2,.16,.3,trim,0,f*4.0+.15,.05,g);
  bx(W+.5,.3,.7,trim,0,Ht+.1,-.05,g);
  H.mk(GABLE,M(o.roof),0,Ht+.25,-DEP/2,g).scale.set(W+.6,o.roofH,DEP/2+.4);
  bx(.8,1.8,.8,M(0xb58a6e),W*.3,Ht+1.6,-DEP*.62,g);
  for(let f=1;f<fl;f++)for(const wx of[-3.2,0,3.2]){const y=f*4.0+2;
    bx(1.3,1.7,.12,trim,wx,y,.04,g);bx(1.05,1.4,.16,mGlass,wx,y,.05,g);bx(1.5,.12,.35,trim,wx,y-.9,.12,g);
    if(rr()<.55){bx(1.2,.25,.3,M(o.roof),wx,y-.72,.3,g);for(let k=-1;k<=1;k++)ball(.17,k?mLeaf:M(o.flower),wx+k*.38,y-.52,.32,g,ICO)}}
  if(o.window){bx(o.window[1]+.3,2.5,.12,trim,o.window[0],2.05,.04,g);bx(o.window[1],2.2,.16,o.winMat||mGlass,o.window[0],2.05,.05,g);bx(.08,2.2,.2,trim,o.window[0],2.05,.06,g)}
  bx(1.7,3.4,.12,trim,o.door,1.75,.04,g);bx(1.4,3.1,.16,M(o.doorCol),o.door,1.6,.06,g);ball(.07,M(0xe8c45a),o.door+.48,1.55,.16,g);bx(1.7,.12,.5,mStone,o.door,G0+.06,.25,g);
  const aw=H.toon({map:stripes(o.awn[0],o.awn[1],12)});
  bx(W-.6,.05,1.6,aw,0,3.85,.75,g).rotation.x=.42;bx(W-.6,.28,.04,aw,0,3.38,1.48,g);
  for(const s of[-1.3,1.3]){bx(.08,.08,1.6,mIron,s,5.25,.8,g);bx(.03,.2,.03,mIron,s,5.12,1.5,g)}
  const sm=H.toon({map:signTex(o.sign,o.signBg,o.signFg)});
  H.mk(BX,[trim,trim,trim,trim,sm,sm],0,4.6,1.5,g).scale.set(3.2,1,.1);
  solid(o.x-W/2,o.x+W/2,FZ-DEP,FZ+.15,Ht);
  buildings.push({minX:o.x-W/2,maxX:o.x+W/2,minZ:FZ-DEP,maxZ:FZ,color:o.hex,label:o.sign});
  return g;
}
shop({x:-34,floors:2,roofH:2.4,col:0x9cc3d5,hex:'#9cc3d5',trim:0xf4ede0,roof:0x5d7f9a,flower:0xf3c95a,awn:['#3f7e8a','#f4ede0'],sign:'Suds & Bubbles',signBg:'#f4ede0',signFg:'#3f7e8a',door:3,doorCol:0x3f7e8a,window:[-1.6,5]});
const gB=shop({x:-23,floors:3,roofH:2.8,col:0xe6b3ae,hex:'#e6b3ae',trim:0xf6efe2,roof:0x8a5a6a,flower:0xf2a3b5,awn:['#d8634f','#f6efe2'],sign:'Wag & Co.',signBg:'#f6efe2',signFg:'#d8634f',door:2.6,doorCol:0x8a5a6a});
shop({x:-12,floors:2,roofH:2.2,col:0xead39a,hex:'#ead39a',trim:0xf6efe2,roof:0x9b5a3c,flower:0xd8634f,awn:['#6f9a6a','#f6efe2'],sign:'Corner Café',signBg:'#6b4a3a',signFg:'#f6efe2',door:3,doorCol:0x6b4a3a,window:[-1.5,5.4],winMat:mWarm});

// groomer: raised tiled wash tub + hose + towels
const TUB={x:-35.5,z:-55.6};
const tile=H.toon({map:H.canvasTex(64,32,(c,w,h)=>{c.fillStyle='#e7f1f0';c.fillRect(0,0,w,h);c.strokeStyle='#8fb9bd';c.lineWidth=2;
  for(let x=0;x<=w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<=h;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}})});
bx(2,.44,1.3,tile,TUB.x,G0+.22,TUB.z,A);bx(1.8,.02,1.1,M(0xcfe8f0),TUB.x,.51,TUB.z,A);
for(const s of[-1,1]){bx(2.12,.08,.12,mWhite,TUB.x,.54,TUB.z+s*.62,A);bx(.12,.08,1.3,mWhite,TUB.x+s*1.0,.54,TUB.z,A)}
for(let k=0;k<7;k++)ball(.1+rr()*.08,mWhite,TUB.x-.8+rr()*1.6,.53,TUB.z+(k%2?.42:-.42),A);
bx(.16,.2,.2,M(0xb8b8b8),-37.4,1.05,FZ+.08,A);
H.mk(new T.TubeGeometry(new T.CatmullRomCurve3([V(-37.4,1,-57.36),V(-37.5,.12,-57),V(-37.1,.09,-56.1),V(-36.7,.3,-55.3),V(-36.4,.62,-55.1)]),24,.035,6),M(0x5a9a6a),0,0,0,A);
ball(.06,M(0xb8b8b8),-36.4,.64,-55.1,A);
bx(.8,.5,.6,mWood,-30.2,G0+.25,-56.8,A);[0x3f7e8a,0xf2a3b5,0xf6f0e4].forEach((c,i)=>bx(.6,.12,.45,M(c),-30.2,.37+i*.12,-56.8,A));
// price board by the tub
{const pm=H.toon({map:textTex(200,150,(c,w,h)=>{c.fillStyle='#f4ede0';c.fillRect(0,0,w,h);c.strokeStyle='#3f7e8a';c.lineWidth=8;c.strokeRect(4,4,w-8,h-8);c.fillStyle='#3f7e8a';c.textAlign='center';
  c.font='700 34px Caveat, cursive';c.fillText('Bath · 3',w/2,52);c.fillText('Spa day · 18',w/2,96);c.font='700 22px Caveat, cursive';c.fillStyle='#d8634f';c.fillText('towels included!',w/2,130)})});
 const g=grp(-33.6,-56.9,A,-.25);for(const s of[-1,1])cy(.03,1.2,mIron,s*.32,.6,0,g);H.mk(BX,[mWhite,mWhite,mWhite,mWhite,pm,mWhite],0,1.05,0,g).scale.set(.8,.6,.04);circles.push({x:-33.6,z:-56.9,r:.35})}
// boutique: bay window with a mannequin dog
{const L=-2,bw=4.4,mm=M(0xf1e4d2),mt=M(0x8a5a6a);
 bx(bw+.2,1,1,mWhite,L,.5,.5,gB);bx(bw+.3,.16,1.1,mt,L,2.66,.5,gB);bx(bw,1.56,.04,M(0xfbead8),L,1.8,.04,gB);
 bx(bw,1.56,.03,mClear,L,1.8,.98,gB);for(const s of[-1,1])bx(.03,1.56,.95,mClear,L+s*bw/2,1.8,.5,gB);
 for(const s of[-1,0,1])bx(.08,1.56,.08,mt,L+s*bw/2,1.8,.98,gB);
 cy(.42,.05,mWood,L-.6,1.03,.5,gB);const bd=ball(1,mm,L-.6,1.42,.5,gB);bd.scale.set(.34,.2,.19);
 ball(.15,mm,L-.22,1.62,.5,gB);ball(.075,mm,L-.07,1.58,.5,gB);for(const s of[-1,1])ball(1,mm,L-.27,1.68,.5+s*.11,gB).scale.set(.05,.1,.04);
 for(const[a,b]of[[-.85,.42],[-.85,.58],[-.35,.42],[-.35,.58]])cy(.045,.32,mm,L+a,1.2,b,gB);
 const bn=H.mk(new T.ConeGeometry(1,1,3),M(0xd8634f),L-.3,1.42,.5,gB);bn.scale.set(.12,.16,.06);bn.rotation.set(0,PI/2,PI);
 [0xd8634f,0x3f7e8a,0xf3c95a].forEach((c,i)=>ball(.08,M(c),L+.9+i*.32,1.1,.55,gB));bx(.3,.3,.3,M(0x9cc3d5),L+1.6,1.17,.35,gB);
 solid(-27.3,-22.7,FZ,FZ+1,2.7);}
// boutique: display table with busts + mannequins, collar peg board, try-on mirror
const DISP=new T.Group();A.add(DISP);
{const tz=-56.1;bx(4.5,.06,.74,M(0xf6efe2),-25,.8,tz,DISP);bx(4.4,.74,.66,M(0x8a5a6a),-25,.4,tz,DISP);bx(2.3,.26,.3,M(0xe6b3ae),-26.05,.96,tz-.2,DISP);
 const heads=['beanie','sunhat','crown','beret','specs','shades'];
 heads.forEach((id,i)=>{const x=-27.0+i*.46,R=mannequin(x,.83,tz+.18,DISP,'head',.85);accBuild(id,R);pickBox(.42,.6,.42,x,1.1,tz+.18,DISP,{kind:'item',id})});
 ['bandana','scarf','bowtie'].forEach((id,i)=>{const x=-26.8+i*.75,R=mannequin(x,1.09,tz-.2,DISP,'neck',.85);accBuild(id,R);pickBox(.42,.6,.42,x,1.4,tz-.2,DISP,{kind:'item',id})});
 ['raincoat','cape'].forEach((id,i)=>{const x=-24.0+i*.78,R=mannequin(x,.83,tz+.05,DISP,'body',.78);accBuild(id,R);pickBox(.6,.8,.75,x,1.2,tz+.05,DISP,{kind:'item',id})});
  const pegM=H.toon({map:textTex(256,64,(c,w,h)=>{c.fillStyle='#f6efe2';c.fillRect(0,0,w,h);c.fillStyle='#d8634f';c.font='700 40px Caveat, cursive';c.textAlign='center';c.fillText('try before you buy!',w/2,44)})});
 H.mk(BX,[mWhite,mWhite,mWhite,mWhite,pegM,mWhite],-25,.55,tz+.375,DISP).scale.set(1.6,.32,.02);
 solid(-27.3,-22.7,-56.5,-55.7,1.2);
 // collar pegs on the wall between bay window and door
 const pg=grp(-21.95,FZ+.06,DISP);bx(1.0,1.0,.05,M(0xd9b99a),0,1.6,0,pg);bx(1.06,.06,.08,mWood,0,2.12,0,pg);
 COLLARS.forEach(([id,,c],i)=>{const r=(i/3)|0,k=i%3,x=-.3+k*.3,y=1.92-r*.3;cy(.012,.08,mIron,x,y+.06,.05,pg).rotation.x=PI/2;
   const t=H.mk(new T.TorusGeometry(.09,.018,6,16),M(c),x,y-.02,.06,pg);t.rotation.x=.2;pickBox(.22,.24,.12,-21.95+x,y,FZ+.16,DISP,{kind:'item',id})});
 const st=H.mk(accGeo().star,mGold,0,1.2,.07,pg);st.scale.setScalar(.07);pickBox(.22,.22,.12,-21.95,1.2,FZ+.16,DISP,{kind:'item',id:'star'});}
const MIR={x:-28.4,z:-56.85,dx:-28.4,dz:-55.75};
{const g=grp(MIR.x,MIR.z,A);const fr=M(0xc9a25a);cy(.22,.05,mWood,0,.03,0,g);cy(.03,.5,fr,0,.3,0,g);
 const oval=H.mk(new T.TorusGeometry(1,.06,8,28),fr,0,1.1,0,g);oval.scale.set(.42,.62,.6);
 const sil=H.toon({map:H.canvasTex(64,96,(c,w,h)=>{const gr=c.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#e8f2f4');gr.addColorStop(.45,'#bcd3d8');gr.addColorStop(.5,'#f4fafb');gr.addColorStop(.6,'#bcd3d8');gr.addColorStop(1,'#9fbcc4');c.fillStyle=gr;c.fillRect(0,0,w,h)}),emissive:0x1a2a2e});
 const glass=H.mk(new T.CircleGeometry(1,28),sil,0,1.1,.01,g);glass.scale.set(.4,.6,1);circles.push({x:MIR.x,z:MIR.z,r:.3})}
// café terrace: three tables, umbrella, coffee cart with a barista, chalkboard menu
const TZ=-55.3,mChair=M(0x6f9a6a),TABLES=[-16.2,-13.2,-10.4].map(x=>({x,folk:null,dog:false}));
for(const tb of TABLES){const tx=tb.x;cy(.5,.05,mWhite,tx,.8,TZ,A);cy(.05,.72,mIron,tx,.44,TZ,A);cy(.25,.04,mIron,tx,G0+.02,TZ,A);
  cy(.06,.1,mWhite,tx+.15,.88,TZ-.1,A);ball(.02,M(0xf2a3b5),tx-.12,.9,TZ+.12,A,ICO);cy(.025,.08,mClear,tx-.12,.86,TZ+.12,A);
  for(const s of[-1,1]){const cx=tx+s*.85;bx(.42,.06,.42,mChair,cx,.5,TZ,A);bx(.05,.45,.42,mChair,cx+s*.21,.75,TZ,A);cy(.03,.44,mIron,cx,.28,TZ,A)}
  circles.push({x:tx,z:TZ,r:.6})}
cy(.035,2.3,mWhite,-13.2,1.2,TZ,A);H.mk(new T.ConeGeometry(1,1,16),H.toon({map:stripes('#d8634f','#f6efe2',16)}),-13.2,2.45,TZ,A).scale.set(1.5,.5,1.5);ball(.07,mWhite,-13.2,2.75,TZ,A);
const CART={x:-8.0,z:-56.3};
{const g=grp(CART.x,CART.z,A);const signM=H.toon({map:signTex('coffee & pup cups','#f6efe2','#6b4a3a',512,140,64)});
 bx(1.5,.9,.7,mWood,0,.5,0,g);bx(1.58,.06,.78,M(0x6b4a3a),0,.98,0,g);H.mk(BX,[mWood,mWood,mWood,mWood,signM,mWood],0,.6,.36,g).scale.set(1.3,.4,.02);
 for(const s of[-1,1]){cy(.17,.05,mIron,s*.55,.17,.37,g).rotation.x=PI/2;cy(.03,1.6,mIron,s*.72,1.75,-.32,g)}
 bx(.36,.34,.3,M(0xb8b8b8),-.42,1.18,-.12,g);bx(.38,.05,.32,M(0xd8634f),-.42,1.37,-.12,g);cy(.03,.08,mIron,-.42,1.06,.06,g);cy(.04,.05,mWhite,-.42,1.03,.12,g);
 for(let k=0;k<4;k++)cy(.05,.075,mWhite,.12,1.05+k*.07,-.18,g,POT);
 cy(.2,.02,mWhite,.45,1.02,0,g);H.mk(DOME,mClear,.45,1.03,0,g).scale.setScalar(.19);for(const s of[-1,1])bx(.11,.03,.045,M(0xc49a5a),.45+s*.05,1.06,s*.04,g);
 const aw=H.toon({map:stripes('#6f9a6a','#f6efe2',10)});bx(1.75,.04,1.0,aw,0,2.5,0,g).rotation.x=.22;bx(1.75,.2,.03,aw,0,2.3,.48,g);
 solid(CART.x-.82,CART.x+.82,FZ,CART.z+.42,1.2)}
const MENU={x:-6.95,z:-55.5};
const menuCv=document.createElement('canvas');menuCv.width=256;menuCv.height=320;const menuTex=new T.CanvasTexture(menuCv);
{const g=grp(MENU.x,MENU.z,A,-.35),mm=H.toon({map:menuTex});for(const s of[1,-1]){const b=H.mk(BX,[mWood,mWood,mWood,mWood,s>0?mm:mWood,s>0?mWood:mm],0,.72,s*.2,g);b.scale.set(.82,1.3,.05);b.rotation.x=s*.16}
 pickBox(.9,1.4,.5,MENU.x,.75,MENU.z,A,{kind:'cafe'});circles.push({x:MENU.x,z:MENU.z,r:.35})}
[[-38.6,0xf3c95a],[-29.5,0],[-18.4,0xf2a3b5],[-16.9,0],[-6.6,0xd8634f]].forEach(([x,f])=>plant(x,-56.9,A,1,f||0));
// string lights: zig-zag between poles at the kerb and the facades
const lightMats=[0xffe2a0,0xffc4a8,0xfff3c8].map(c=>new T.MeshBasicMaterial({color:c})),lightBase=lightMats.map(m=>m.color.clone());
{const P=[];[-38.5,-33.25,-28,-23,-18,-12.75,-7.5].forEach((x,i)=>P.push(i%2?[x,FZ+.1,3.7]:[x,-52.9,3.1]));
 P.forEach(p=>{if(p[1]>-53){cy(.06,3.15,mIron,p[0],1.6,p[1],A);ball(.1,mIron,p[0],3.2,p[1],A);circles.push({x:p[0],z:p[1],r:.15})}});
 const pts=[],bulbs=[[],[],[]];let n=0;
 for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];for(let s=0;s<=12;s++){if(i&&!s)continue;const t=s/12,p=V(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t-.45*Math.sin(PI*t),a[1]+(b[1]-a[1])*t);pts.push(p);if(s%2)bulbs[n++%3].push(p)}}
 A.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x3a3140})));
 const d=new T.Object3D(),bg=new T.SphereGeometry(.07,8,6);
 bulbs.forEach((list,k)=>{const im=new T.InstancedMesh(bg,lightMats[k],list.length);im.frustumCulled=false;list.forEach((p,i)=>{d.position.copy(p).y-=.06;d.updateMatrix();im.setMatrixAt(i,d.matrix)});A.add(im)});}
// groomer bubbles (animated, not frozen)
const bubMat=H.toon({color:0xe8f6ff,transparent:true,opacity:.45,depthWrite:false});
const bubbles=[0,1,2,3,4].map(i=>{const m=ball(.08+i*.025,bubMat,TUB.x,1,TUB.z,scene);m.castShadow=false;m.userData.ph=i*.21;return m});

/* ───────── B: Fountain plaza ───────── */
const PX=69,PZ=23,B=new T.Group();scene.add(B);
const pave=H.canvasTex(512,512,(c,w)=>{c.fillStyle='#e3d6c1';c.fillRect(0,0,w,w);const r=H.rng(7);c.strokeStyle='rgba(120,95,70,.22)';c.lineWidth=2;
  for(let R=20;R<256;R+=22){c.beginPath();c.arc(256,256,R,0,TAU);c.stroke();const n=Math.max(6,R/10|0),o=r();for(let k=0;k<n;k++){const a=(k+o)/n*TAU;c.beginPath();c.moveTo(256+Math.cos(a)*R,256+Math.sin(a)*R);c.lineTo(256+Math.cos(a)*(R+22),256+Math.sin(a)*(R+22));c.stroke()}}
  c.fillStyle='rgba(216,99,79,.12)';c.beginPath();c.arc(256,256,150,0,TAU);c.arc(256,256,128,0,TAU,true);c.fill()});
cy(15,.05,H.toon({map:pave}),PX,.085,PZ,B);
const ripple=H.canvasTex(128,128,c=>{c.fillStyle='#9fd4e6';c.fillRect(0,0,128,128);const r=H.rng(11);c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2.5;
  for(let k=0;k<14;k++){const R=10+r()*54,a=r()*TAU;c.beginPath();c.arc(64,64,R,a,a+.5+r()*.6);c.stroke()}});
ripple.center.set(.5,.5);
const mWater=H.toon({map:ripple,transparent:true,opacity:.92});mWater.userData.season='water';
cy(3.2,.56,mStone,PX,.34,PZ,B);const rim=H.mk(new T.TorusGeometry(3.12,.17,6,36),mStone2,PX,.62,PZ,B);rim.rotation.x=PI/2;
cy(2.98,.03,mWater,PX,.645,PZ,B);cy(.5,.5,mStone,PX,.85,PZ,B);cy(.28,1,mStone,PX,1.2,PZ,B);
H.mk(BOWL,mStone2,PX,1.55,PZ,B).scale.set(1.45,.32,1.45);cy(1.32,.03,mWater,PX,1.7,PZ,B);
cy(.18,.7,mStone,PX,2,PZ,B);H.mk(BOWL,mStone2,PX,2.4,PZ,B).scale.set(.75,.22,.75);cy(.66,.03,mWater,PX,2.5,PZ,B);
ball(.14,mStone,PX,2.68,PZ,B);ball(.07,mStone2,PX,2.85,PZ,B);
circles.push({x:PX,z:PZ,r:3.4});buildings.push({minX:PX-3.2,maxX:PX+3.2,minZ:PZ-3.2,maxZ:PZ+3.2,color:'#9fd4e6',label:'Fountain'});
const NDR=40,drops=new T.InstancedMesh(SPH,H.toon({color:0xe3f4fa}),NDR),dmy=new T.Object3D();drops.frustumCulled=false;scene.add(drops);
function bench(x,z,ry){const g=grp(x,z,B,ry);bx(2,.08,.5,mWood,0,.48,0,g);bx(2,.36,.06,mWood,0,.82,-.24,g);
  for(const s of[-.85,.85]){bx(.08,.44,.45,mIron,s,.26,0,g);bx(.06,.4,.06,mIron,s,.75,-.24,g)}
  const ax=Math.cos(ry),az=-Math.sin(ry);for(const s of[-.55,.55])circles.push({x:x+ax*s,z:z+az*s,r:.5})}
for(const a of[PI/4,3*PI/4,5*PI/4,7*PI/4]){const x=PX+Math.cos(a)*8.5,z=PZ+Math.sin(a)*8.5;bench(x,z,Math.atan2(PX-x,PZ-z))}
for(let k=0;k<4;k++){const a=k*PI/2,x=PX+Math.cos(a)*12,z=PZ+Math.sin(a)*12;cy(1.1,.6,mStone,x,.36,z,B,POT);ball(.8,mLeaf,x,.95,z,B,ICO);ball(.55,mLeaf2,x+.3,1.2,z-.2,B,ICO);
  for(let f=0;f<5;f++)ball(.12,M([0xf2a3b5,0xf3c95a,0xf6f0e4][f%3]),x+Math.cos(f*1.3)*.75,1.15+(f%2)*.2,z+Math.sin(f*1.3)*.75,B,ICO);circles.push({x,z,r:1.2})}
// wishing coins resting in the fountain (persisted spots)
const WATER=[{y:.665,r0:.55,r1:2.9},{y:1.72,r0:.32,r1:1.25},{y:2.52,r0:.2,r1:.6}];
const coinMat=H.toon({color:0xe8c45a,emissive:0x4a3810}),coinGeo=new T.CylinderGeometry(.07,.07,.014,12);
const coinIM=new T.InstancedMesh(coinGeo,coinMat,40);coinIM.count=0;coinIM.frustumCulled=false;scene.add(coinIM);
function drawCoins(){const f=G.S&&G.S.fountain,sp=(f&&f.spots)||[];coinIM.count=Math.min(40,sp.length);
  sp.slice(-40).forEach((s,i)=>{dmy.position.set(PX+s[0],WATER[s[2]|0].y,PZ+s[1]);dmy.rotation.set((i%3-1)*.06,i*1.7,0);dmy.scale.setScalar(1);dmy.updateMatrix();coinIM.setMatrixAt(i,dmy.matrix)});
  dmy.rotation.set(0,0,0);coinIM.instanceMatrix.needsUpdate=true}
// pigeons
const mPig=M(0x9a9aa6),mPigH=M(0x7d8796),mBeak=M(0xd9a83a);
const pigeons=[];for(let i=0;i<7;i++){const a=i*.9+rr()*.4,R=5+rr()*5.5,hx=PX+Math.cos(a)*R,hz=PZ+Math.sin(a)*R;
  const g=grp(hx,hz,scene,rr()*TAU);g.position.y=G0;ball(1,mPig,0,.11,0,g,ICO).scale.set(.12,.1,.17);const h=ball(.07,mPigH,0,.21,.12,g);ball(.025,mBeak,0,.2,.19,g);
  pigeons.push({g,h,hx,hz,tx:hx,tz:hz,st:0,t:0,hop:1,hd:rr()*2,ph:rr()*6,vx:0,vy:0,vz:0,fx:0,fy:0,fz:0})}
let lastWhoosh=-9;
const loc=(o,lx,lz)=>({x:o.x+lx*Math.cos(o.ry)+lz*Math.sin(o.ry),z:o.z-lx*Math.sin(o.ry)+lz*Math.cos(o.ry)});
// flower cart
const FC={x:59.8,z:32.2};FC.ry=Math.atan2(PX-FC.x,PZ-FC.z);
{const g=grp(FC.x,FC.z,B,FC.ry),wd=M(0x7a8f5a),sm=H.toon({map:signTex("Rosa's flowers",'#f6efe2','#6f9a55',512,130,70)});
 bx(1.8,.5,.8,wd,0,.75,0,g);bx(1.9,.06,.9,mWood,0,1.02,0,g);H.mk(BX,[wd,wd,wd,wd,sm,wd],0,.75,.41,g).scale.set(1.5,.36,.02);
 for(const s of[-1,1]){const w=H.mk(new T.TorusGeometry(.36,.04,6,18),mWood,s*.95,.38,0,g);w.rotation.y=PI/2;bx(.03,.66,.03,mWood,s*.95,.38,0,g);bx(.03,.03,.66,mWood,s*.95,.38,0,g);cy(.06,.08,mIron,s*.95,.38,0,g).rotation.z=PI/2}
 for(const s of[-1,1]){bx(.04,.04,.7,mWood,s*.5,.62,-.72,g)}
 const keys=Object.keys(FLOWERS);keys.forEach((k,i)=>{const x=-.72+i*.36,f=FLOWERS[k];cy(.13,.24,M(0x9aa4a8),x,1.17,.05,g,POT);
   for(let j=0;j<6;j++){const a=j*1.05+i,r=.06+(j%2)*.04;const b=ball(k==='sunflower'?.065:.05,M(f.c),x+Math.cos(a)*r,1.4+(j%3)*.05,.05+Math.sin(a)*r,g,ICO);if(k==='lavender')b.scale.set(.03,.07,.03)}
   ball(.07,mLeaf2,x,1.32,.05,g,ICO);pickBox(.34,.5,.34,0,0,0,B,{kind:'florist'}).position.set(loc(FC,x,.05).x,1.35,loc(FC,x,.05).z)});
 for(const s of[-1,1])cy(.03,1.45,mWood,s*.85,1.75,-.38,g);const aw=H.toon({map:stripes('#f2a3b5','#f6efe2',12)});bx(2.0,.04,1.2,aw,0,2.5,0,g).rotation.x=.25;bx(2,.22,.03,aw,0,2.27,.58,g);
 [[-.6,0],[.6,0]].forEach(([lx,lz])=>{const p=loc(FC,lx,lz);circles.push({x:p.x,z:p.z,r:.55})})}
// photo booth
const BO={x:59.6,z:13.6};BO.ry=Math.atan2(PX-BO.x,PZ-BO.z);
const BOOTH=grp(BO.x,BO.z,B,BO.ry);
const BACKDROPS={
  garden:{n:'Garden',draw:(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#cfe6ee');g.addColorStop(1,'#f6efe2');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#9cbf74';c.beginPath();c.ellipse(60,h,140,90,0,0,TAU);c.fill();c.fillStyle='#88ad62';c.beginPath();c.ellipse(210,h+10,130,100,0,0,TAU);c.fill();
    const r=H.rng(3);for(let i=0;i<40;i++){c.fillStyle=['#f2a3b5','#f3c95a','#f6f0e4','#d8634f'][i%4];c.beginPath();c.arc(r()*w,h*.68+r()*h*.32,3+r()*4,0,TAU);c.fill()}}},
  seaside:{n:'Seaside',draw:(c,w,h)=>{c.fillStyle='#d9eef2';c.fillRect(0,0,w,h);c.fillStyle='#f3c95a';c.beginPath();c.arc(190,70,30,0,TAU);c.fill();for(let i=0;i<5;i++){c.fillStyle=i%2?'#5fa3b0':'#3f7e8a';c.fillRect(0,140+i*14,w,14)}c.fillStyle='#ecd9b0';c.fillRect(0,210,w,h-210);
    c.strokeStyle='#f6efe2';c.lineWidth=3;for(let i=0;i<6;i++){c.beginPath();c.arc(20+i*45,150+(i%2)*20,10,PI,0);c.stroke()}}},
  starry:{n:'Starry night',draw:(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#2b2f55');g.addColorStop(1,'#5a4c7a');c.fillStyle=g;c.fillRect(0,0,w,h);const r=H.rng(9);
    for(let i=0;i<60;i++){c.fillStyle='rgba(255,243,200,'+(.4+r()*.6)+')';c.beginPath();c.arc(r()*w,r()*h,.8+r()*2,0,TAU);c.fill()}c.fillStyle='#fff3c8';c.beginPath();c.arc(70,60,26,0,TAU);c.fill();c.fillStyle='#2b2f55';c.beginPath();c.arc(82,52,22,0,TAU);c.fill()}},
  hearts:{n:'Hearts',draw:(c,w,h)=>{c.fillStyle='#f7d9df';c.fillRect(0,0,w,h);for(let y=0;y<6;y++)for(let x=0;x<6;x++){const px=x*48+(y%2)*24,py=y*48+10;c.fillStyle=(x+y)%2?'#e8869a':'#f2a3b5';c.beginPath();c.moveTo(px,py+14);
    c.bezierCurveTo(px-14,py+4,px-8,py-8,px,py);c.bezierCurveTo(px+8,py-8,px+14,py+4,px,py+14);c.fill()}}}};
const bdTex={};for(const k in BACKDROPS)bdTex[k]=H.canvasTex(256,256,BACKDROPS[k].draw);
const backdrop=new T.Mesh(new T.PlaneGeometry(1.7,1.75),H.toon({map:bdTex.garden}));backdrop.position.set(0,1.25,-.7);backdrop.userData.keep=1;BOOTH.add(backdrop);
{const g=BOOTH,wc=M(0x3f7e8a),tr=M(0xf6efe2),sm=H.toon({map:signTex('Photo booth','#f6efe2','#d8634f',512,130,78)}),pm=H.toon({map:signTex('5 coins · 1 print','#3f7e8a','#f6efe2',512,110,60)});
 bx(1.9,.06,1.6,M(0x8a5a6a),0,.03,0,g);bx(1.9,2.3,.08,wc,0,1.15,-.76,g);for(const s of[-1,1])bx(.08,2.3,1.6,wc,s*.91,1.15,0,g);
 bx(2.1,.14,1.8,tr,0,2.36,0,g);H.mk(BX,[tr,tr,tr,tr,sm,tr],0,2.66,.72,g).scale.set(1.7,.42,.06);
 H.mk(BX,[wc,pm,wc,wc,wc,wc],.955,1.3,.2,g).scale.set(.02,.3,.95);
 bx(1.5,.08,.45,mWood,0,.44,-.42,g);bx(1.5,.4,.05,mWood,0,.22,-.2,g);
 cy(.02,1.8,mIron,0,2.15,.76,g).rotation.z=PI/2;const cu=M(0xd8634f);for(let k=0;k<4;k++)bx(.13,1.9,.05,cu,.42+k*.12,1.2,.74+(k%2)*.04,g);
 bx(.22,.16,.16,mIron,0,2.08,.7,g);cy(.05,.06,M(0x6a8a9a),0,2.08,.79,g).rotation.x=PI/2;
 [[-.6,-.76],[0,-.76],[.6,-.76],[-.91,-.45],[.91,-.45],[-.91,.4],[.91,.4]].forEach(([lx,lz])=>{const p=loc(BO,lx,lz);circles.push({x:p.x,z:p.z,r:.3})});
 const pp=loc(BO,0,.3);pickBox(1.6,2.2,.4,0,0,0,B,{kind:'photo'}).position.set(pp.x,1.2,pp.z)}

/* ───────── C: Agility yard ───────── */
const CX=-69,CZ=23,C=new T.Group();scene.add(C);
const FX0=-85.5,FX1=-52.5,FZ0=6.5,FZ1=39.5,GZ0=19.5,GZ1=26.5;
const grass=H.canvasTex(256,256,(c,w)=>{c.fillStyle='#9cbf74';c.fillRect(0,0,w,w);const r=H.rng(21);
  for(let k=0;k<70;k++){c.fillStyle=r()<.5?'#8fb468':'#a8c97f';c.beginPath();c.arc(r()*w,r()*w,4+r()*14,0,TAU);c.fill()}
  for(let k=0;k<9;k++){c.fillStyle='rgba(205,180,138,.55)';c.beginPath();c.ellipse(r()*w,r()*w,10+r()*22,6+r()*10,r()*3,0,TAU);c.fill()}});
bx(33,.04,33,H.toon({map:grass,userData:{season:'lawn'}}),CX,.08,CZ,C);
const mFence=M(0xf3ecdf),posts=[];
function fence(x0,z0,x1,z1){const len=Math.hypot(x1-x0,z1-z0),ax=Math.abs(x1-x0)>.01;
  for(const h of[.35,.62])bx(ax?len:.08,.08,ax?.08:len,mFence,(x0+x1)/2,h,(z0+z1)/2,C);
  const n=Math.round(len/2);for(let k=0;k<=n;k++)posts.push([x0+(x1-x0)*k/n,z0+(z1-z0)*k/n]);
  solid(Math.min(x0,x1)-.2,Math.max(x0,x1)+.2,Math.min(z0,z1)-.2,Math.max(z0,z1)+.2,.8)}
fence(FX0,FZ0,FX1,FZ0);fence(FX0,FZ1,FX1,FZ1);fence(FX0,FZ0,FX0,FZ1);fence(FX1,FZ0,FX1,GZ0);fence(FX1,GZ1,FX1,FZ1);
{const im=new T.InstancedMesh(BX,mFence,posts.length);im.frustumCulled=false;im.castShadow=true;posts.forEach((p,i)=>{dmy.position.set(p[0],.42,p[1]);dmy.scale.set(.14,.78,.14);dmy.updateMatrix();im.setMatrixAt(i,dmy.matrix)});C.add(im)}
for(const z of[GZ0,GZ1]){cy(.1,2.7,mWood,FX1,1.35,z,C);circles.push({x:FX1,z,r:.2})}
{const sm=H.toon({map:signTex('Agility Yard','#f6efe2','#3f7e8a',512,110,70)});H.mk(BX,[sm,sm,mWood,mWood,mWood,mWood],FX1,2.55,CZ,C).scale.set(.12,.9,7.6)}
const mBar=M(0xd8634f),mBlue=M(0x3f7e8a);
function jump(x,z,ang){const g=grp(x,z,C,ang);for(const s of[-1,1]){bx(.1,.95,.1,mWhite,s*.9,.5,0,g);bx(.12,.05,.5,mBlue,s*.9,.1,0,g)}
  const b=cy(.04,1.8,mBar,0,.48,0,g);b.rotation.z=PI/2}
function hoop(x,z,ang){const g=grp(x,z,C,ang);for(const s of[-1,1]){bx(.1,1.6,.1,mBlue,s*.85,.85,0,g);bx(.12,.05,.6,mBlue,s*.85,.1,0,g)}bx(1.8,.1,.1,mBlue,0,1.65,0,g);
  H.mk(new T.TorusGeometry(.42,.11,8,20),M(0x3a3436),0,.88,0,g);for(const s of[-1,1])bx(.02,.38,.02,mIron,s*.3,1.45,0,g)}
const dir=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const START={x:-58,z:14};
const COURSE=[{x:-64,z:14,jump:true},{x:-71,z:14,jump:true},{x:-75.5,z:14.6},{x:-78.5,z:16.5,jump:true},{x:-80.5,z:20}];
for(let i=0;i<6;i++)COURSE.push({x:-80+(i%2?.6:-.6),z:22+i*1.6});
COURSE.push({x:-79.6,z:32.6},{x:-75,z:35},{x:-69,z:35},{x:-63.4,z:31,jump:true},{x:-57,z:26});
let COURSE_LEN=0;{let p=START;for(const q of COURSE){COURSE_LEN+=Math.hypot(q.x-p.x,q.z-p.z);p=q}}
jump(-64,14,PI/2);jump(-71,14,PI/2);hoop(-78.5,16.5,dir(COURSE[2],COURSE[3]));jump(-63.4,31,dir(COURSE[13],COURSE[15]));
for(let i=0;i<6;i++){cy(.045,1.1,i%2?mWhite:mBar,-80,.6,22+i*1.6,C);bx(.2,.04,.2,mBlue,-80,.1,22+i*1.6,C)}
{const mt=H.toon({color:0x5b9bb0,side:T.DoubleSide}),tg=new T.CylinderGeometry(.85,.85,4.2,14,1,true,0,PI);
 const t=H.mk(tg,mt,-72,.1,35,C);t.rotation.z=PI/2;
 for(const s of[-1,1]){const r=H.mk(new T.TorusGeometry(.85,.07,6,14,PI),mBar,-72+s*2.1,.1,35,C);r.rotation.y=PI/2}}
const mFlag=[H.toon({color:0xd8634f,side:T.DoubleSide}),H.toon({color:0x3f7e8a,side:T.DoubleSide})];
const FLAG=(()=>{const s=new T.Shape();s.moveTo(0,0);s.lineTo(.55,-.18);s.lineTo(0,-.36);s.closePath();return new T.ShapeGeometry(s)})();
for(const[x,z,k]of[[-58,12.6,1],[-58,15.4,1],[-57,24.6,0],[-57,27.4,0]]){cy(.035,1.7,mWhite,x,.9,z,C);H.mk(FLAG,mFlag[k],x,1.72,z,C)}
const boardCv=document.createElement('canvas');boardCv.width=256;boardCv.height=160;const boardTex=new T.CanvasTexture(boardCv);
function drawBoard(){const c=boardCv.getContext('2d'),S=G.S||{};c.fillStyle='#34393a';c.fillRect(0,0,256,160);c.strokeStyle='#9a6b47';c.lineWidth=10;c.strokeRect(5,5,246,150);
  c.fillStyle='#f6efe2';c.textAlign='center';c.font='700 34px Caveat, cursive';c.fillText('Best time',128,48);
  c.fillStyle='#f3c95a';c.font='700 52px Caveat, cursive';c.fillText(S.agilityBest?S.agilityBest.toFixed(1)+' s':'—',128,100);
  c.fillStyle='#cfc6bb';c.font='700 24px Caveat, cursive';c.fillText('runs: '+(S.agilityRuns||0),128,138);boardTex.needsUpdate=true}
drawBoard();
{const bm=H.toon({map:boardTex});for(const s of[-1,1])cy(.07,2.2,mWood,-62+s*1.1,1.1,38.6,C);H.mk(BX,[mWood,mWood,mWood,mWood,bm,mWood],-62,1.75,38.6,C).scale.set(2.4,1.5,.1)}

// freeze + merge static scenery (C is left exactly as it was)
try{bake(A)}catch(e){console.error('bake A',e)}
try{bake(B)}catch(e){console.error('bake B',e)}
[A,B,C].forEach(r=>r.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false}));
BOOTH.updateMatrixWorld(true);

/* ───────── NPCs ───────── */
const npcs=[];
function addNpc(o,x,z,ry){const n=person(o);n.g.position.set(x,0,z);n.g.rotation.y=ry;scene.add(n.g);n.home={x,z,ry};npcs.push(n);circles.push({x,z,r:.3});return n}
const PIP=addNpc({skin:0xf0c6a8,hair:0x8a4a3a,top:0x9cc3d5,bottom:0x3f5f7a,apron:0x3f7e8a,bun:1,hat:'band',hatC:0xf2a3b5},-37.25,-55.0,1.75);
const JUNO=addNpc({skin:0xc58a62,hair:0x2a2224,top:0xf6efe2,bottom:0x4a3a30,apron:0x6b4a3a,hat:'knit',hatC:0x6f9a6a},CART.x,CART.z-.78,0);
const ROSA=(()=>{const p=loc(FC,.2,-.95);return addNpc({skin:0xe8b896,hair:0xc9783a,top:0xf2a3b5,bottom:0x6f9a55,apron:0x88ad62,hat:'straw',band:0x6f9a55},p.x,p.z,FC.ry)})();
// café townsfolk who come and go
const FOLK=[{skin:0xf0c6a8,hair:0x3a2a22,top:0xb39ad6,bottom:0x3a3140},{skin:0x9a6a4a,hair:0x1e1a1a,top:0xd9a83a,bottom:0x5d7f9a,hat:'knit',hatC:0xd8634f},{skin:0xf6d6bc,hair:0xd9b77a,top:0x6f9a6a,bottom:0x7a5a4a,bun:1}]
  .map(o=>{const n=person(o);n.g.visible=false;scene.add(n.g);const mug=new T.Group();cy(.045,.09,M(0x3f7e8a),0,0,0,mug);n.arms[1].add(mug);mug.position.set(0,-.6,.05);mug.visible=false;n.mug=mug;
    return {n,st:'off',t:8+Math.random()*20,path:[],tb:null,sitT:0}});

/* ───────── runtime props ───────── */
const coin=cy(.07,.015,coinMat,0,0,0,scene);coin.visible=false;
let busyUntil=0,lastTime=0,boardDirty=true,lastDg=null,preview=null;
const busy=()=>lastTime<busyUntil,setBusy=s=>{busyUntil=s?lastTime+s:0};
const ndc=new T.Vector2(),RAY=new T.Raycaster(),tmpV=new T.Vector3(),tmpV2=new T.Vector3();
function rayAt(x,y){ndc.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);RAY.setFromCamera(ndc,G.cam);return RAY}
function planeHitY(ray,y){const o=ray.ray.origin,d=ray.ray.direction;if(Math.abs(d.y)<1e-4)return null;const t=(y-o.y)/d.y;return t>0?o.clone().addScaledVector(d,t):null}
function planeHitZ(ray,z){const o=ray.ray.origin,d=ray.ray.direction;if(Math.abs(d.z)<1e-4)return null;const t=(z-o.z)/d.z;return t>0?o.clone().addScaledVector(d,t):null}

/* ───────── UI: sheet, HUD, pointer capture, overlays ───────── */
let sheet=null,onKey=null,sheetClose=null;
function el(tag,txt,cls,parent){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e}
function btn(txt,cls,parent,fn){const b=el('button',txt,cls||'plBtn',parent);b.type='button';if(fn)b.onclick=fn;return b}
function css(){if(document.getElementById('plCss'))return;const s=el('style');s.id='plCss';s.textContent=`
#plSheet{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 40px);overflow:auto;padding:16px 18px 18px;color:#3a3140;font-family:Nunito,system-ui,sans-serif;box-sizing:border-box}
#plSheet h2{margin:0 40px 2px 0;font:700 36px/1.05 Caveat,cursive}
#plSheet .plSub{color:#7a6e74;font-size:13.5px;margin:0 0 6px}
#plSheet h3{margin:12px 0 6px;font:800 11.5px Nunito,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#7a6e74}
#plSheet .plRow{display:flex;flex-wrap:wrap;gap:8px}
#plSheet .plIt{appearance:none;border:1px solid rgba(70,55,50,.16);background:#fffaf2;color:#3a3140;font:800 13.5px Nunito,sans-serif;border-radius:14px;min-height:44px;padding:6px 12px;display:flex;align-items:center;gap:8px;cursor:pointer;text-align:left}
#plSheet .plIt:hover{background:#fff}
#plSheet .plIt.on{border-color:#3f7e8a;background:rgba(63,126,138,.15);color:#24545d}
#plSheet .plIt[disabled]{cursor:default;opacity:.62;background:rgba(255,250,242,.5)}
#plSheet .plIt small{display:block;font:700 11.5px Nunito,sans-serif;color:#7a6e74}
#plSheet .plIt small.ins{color:#d8634f}
#plSheet .sw{width:18px;height:18px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 2px rgba(0,0,0,.08)}
#plSheet .plX{position:absolute;right:8px;top:8px;width:44px;height:44px;border-radius:50%;border:0;background:transparent;font:700 26px Nunito,sans-serif;color:#7a6e74;cursor:pointer}
#plSheet .plX:hover{background:rgba(216,99,79,.1);color:#d8634f}
#plSheet .plWish{width:100%;justify-content:center;font:700 26px Caveat,cursive;min-height:52px;margin-top:8px}
#plSheet .plSkip{appearance:none;border:0;background:none;color:#7a6e74;font:700 13px Nunito,sans-serif;margin:8px auto 0;display:block;cursor:pointer;min-height:40px}
#plSheet .plFoot{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:14px;flex-wrap:wrap}
#plSheet .plTot{font:700 22px Caveat,cursive}
#plSheet .plSay{font:700 21px/1.15 Caveat,cursive;color:#5a4c58;margin:4px 0 2px}
#plSheet .plGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
#plSheet .plGrid button{appearance:none;border:0;padding:0;background:none;cursor:pointer;border-radius:6px}
#plSheet img{width:100%;display:block;border-radius:4px;box-shadow:0 3px 10px rgba(60,40,30,.18)}
.plBtn{appearance:none;border:1px solid rgba(70,55,50,.16);background:#fffaf2;color:#3a3140;font:800 13.5px Nunito,sans-serif;border-radius:14px;min-height:42px;padding:6px 14px;cursor:pointer}
.plBtn:hover{background:#fff}.plBtn.pri{background:#3f7e8a;color:#fff;border-color:#3f7e8a}.plBtn.coral{background:#d8634f;color:#fff;border-color:#d8634f}
#plHud{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:62;padding:10px 16px 12px;width:min(420px,calc(100vw - 24px));box-sizing:border-box;font-family:Nunito,system-ui,sans-serif;color:#3a3140;text-align:center}
#plHud.bot{top:auto;bottom:14px}
#plHud .hT{font:700 28px/1 Caveat,cursive}
#plHud .steps{display:flex;gap:6px;justify-content:center;margin:7px 0 2px;flex-wrap:wrap}
#plHud .steps span{font:800 11px Nunito,sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:3px 9px;border-radius:99px;background:rgba(58,49,64,.07);color:#8a7e84}
#plHud .steps span.on{background:#3f7e8a;color:#fff}#plHud .steps span.done{background:rgba(63,126,138,.18);color:#24545d}
#plHud .bar{height:10px;border-radius:99px;background:rgba(58,49,64,.1);overflow:hidden;margin:7px 0 4px}
#plHud .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#f3c95a,#d8634f);border-radius:99px;transition:width .12s}
#plHud .cap{font:700 21px/1.15 Caveat,cursive;min-height:24px;color:#5a4c58}
#plHud .cap.big{font-size:64px;line-height:1;color:#d8634f}
#plHud .hint{font-size:12.5px;color:#7a6e74;margin-top:2px}
#plHud .btns{display:flex;gap:8px;justify-content:center;margin-top:8px;flex-wrap:wrap}
#plHud .btns:empty{display:none}
#plCap{position:fixed;inset:0;z-index:58;touch-action:none}
#plMirror{position:fixed;inset:0;z-index:57;pointer-events:none;background:radial-gradient(ellipse 30% 40% at 50% 45%,transparent 96%,#e7c57a 97%,#b58a3e 99.5%,#8a6530 101%,rgba(246,239,226,.97) 102%)}
#plMirror:after{content:'';position:absolute;left:35%;top:12%;width:9%;height:50%;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0));transform:rotate(18deg);border-radius:40%}
#plSplat{position:fixed;inset:0;z-index:59;pointer-events:none}
#plSplat i{position:absolute;border-radius:50%;background:radial-gradient(circle at 35% 35%,rgba(255,255,255,.75),rgba(140,195,224,.5) 55%,rgba(110,170,210,.28));transition:opacity 1.6s ease-in,transform 1.6s ease-in}
#plFlash{position:fixed;inset:0;z-index:63;background:#fff;pointer-events:none;opacity:0;transition:opacity .6s}`;document.head.appendChild(s)}
function openSheet(title,sub,onClose){css();closeSheet(true);sheet=el('div',null,'panel');sheet.id='plSheet';sheet.setAttribute('role','dialog');sheetClose=onClose||null;
  el('h2',title,null,sheet);if(sub)el('p',sub,'plSub',sheet);const x=el('button','×','plX',sheet);x.type='button';x.setAttribute('aria-label','Close');x.onclick=()=>closeSheet();
  const body=el('div',null,null,sheet);document.body.appendChild(sheet);G.lockInput(true);
  onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSheet()}};window.addEventListener('keydown',onKey,true);return body}
function closeSheet(silent){if(!sheet)return;sheet.remove();sheet=null;window.removeEventListener('keydown',onKey,true);G.lockInput(!!act);const f=sheetClose;sheetClose=null;if(f&&silent!==true)try{f()}catch(e){console.error(e)}}
let hud=null;
function hudOpen(o){css();hudClose();hud=el('div',null,'panel',document.body);hud.id='plHud';if(o.bottom)hud.classList.add('bot');
  hud._t=el('div',o.title||'','hT',hud);if(o.steps){hud._s=el('div',null,'steps',hud);o.steps.forEach(s=>el('span',s,null,hud._s))}
  if(o.bar){hud._b=el('div',null,'bar',hud);hud._bi=el('i',null,null,hud._b)}hud._c=el('div',o.cap||'','cap',hud);hud._h=el('div',o.hint||'','hint',hud);hud._bt=el('div',null,'btns',hud);hudBtns(o.buttons||[])}
function hudClose(){if(hud){hud.remove();hud=null}}
function hudBtns(list){if(!hud)return;hud._bt.textContent='';list.forEach(b=>btn(b.t,'plBtn'+(b.cls?' '+b.cls:''),hud._bt,b.fn))}
function hudStep(i){if(!hud||!hud._s)return;[...hud._s.children].forEach((s,k)=>{s.className=k<i?'done':k===i?'on':''})}
function hudBar(k){if(hud&&hud._bi)hud._bi.style.width=Math.round(clamp(k,0,1)*100)+'%'}
function hudCap(t,big){if(!hud)return;hud._c.textContent=t;hud._c.classList.toggle('big',!!big)}
function hudHint(t){if(hud)hud._h.textContent=t}
function hudShow(v){if(hud)hud.style.display=v?'':'none'}
const ptr={x:0,y:0,down:false,acc:0,click:null,moved:false};let capEl=null;
function capOn(cursor){css();capOff();capEl=el('div',null,null,document.body);capEl.id='plCap';capEl.style.cursor=cursor||'default';
  capEl.addEventListener('pointerdown',e=>{e.preventDefault();ptr.down=true;ptr.x=e.clientX;ptr.y=e.clientY;ptr.click={x:e.clientX,y:e.clientY};ptr.moved=true;try{capEl.setPointerCapture(e.pointerId)}catch(_){}});
  capEl.addEventListener('pointermove',e=>{ptr.acc+=Math.hypot(e.clientX-ptr.x,e.clientY-ptr.y)*(ptr.down?1:0);ptr.x=e.clientX;ptr.y=e.clientY;ptr.moved=true});
  const up=()=>{ptr.down=false};capEl.addEventListener('pointerup',up);capEl.addEventListener('pointercancel',up);ptr.down=false;ptr.acc=0;ptr.click=null}
function capOff(){if(capEl){capEl.remove();capEl=null}ptr.down=false;ptr.click=null}
function overlay(id,on){let o=document.getElementById(id);if(on&&!o){css();o=el('div',null,null,document.body);o.id=id}if(!on&&o)o.remove();return o}
function splat(n){const o=overlay('plSplat',true);for(let i=0;i<n;i++){const d=el('i',null,null,o),s=30+Math.random()*90;Object.assign(d.style,{left:Math.random()*100+'vw',top:Math.random()*90+'vh',width:s+'px',height:s*(.8+Math.random()*.4)+'px'})}
  setTimeout(()=>{[...o.children].forEach(d=>{d.style.opacity=0;d.style.transform='translateY(40px) scale(.8)'})},700);clearTimeout(splat.t);splat.t=setTimeout(()=>overlay('plSplat',false),2500)}
function flash(){const o=overlay('plFlash',true);o.style.transition='none';o.style.opacity=1;void o.offsetWidth;o.style.transition='opacity .7s';o.style.opacity=0;setTimeout(()=>overlay('plFlash',false),900)}

/* ───────── activity framework (one venue mini-game at a time) ───────── */
let act=null;
function actKey(e){if(e.key==='Escape'&&act&&!sheet){e.preventDefault();e.stopPropagation();try{act.cancel&&act.cancel()}catch(err){console.error(err);finish()}}}
function begin(a){act=a;G.lockInput(true);window.addEventListener('keydown',actKey,true);capOn('default');return a}
function finish(){capOff();hudClose();tools.forEach(t=>t.visible=false);overlay('plMirror',false);G.camRelease();window.removeEventListener('keydown',actKey,true);act=null;if(!sheet)G.lockInput(false)}
const live=a=>act===a;
function dogHold(o){const st={done:false,o};
  G.dogScript({type:'drive',look:!!o.look,tick(dt,D,t,time){const k=1-Math.exp(-dt*8);D.x+=(o.x-D.x)*k;D.z+=(o.z-D.z)*k;D.y+=((o.y||0)-D.y)*k;D.spd=0;
    if(o.yaw!=null)D.yaw+=angD(D.yaw,o.yaw)*k;if(o.pose)o.pose(t,time,D);return st.done},anim:o.anim,then:()=>{}});return st}
function hop(x1,z1,y1,dur,peak,then,yaw){const D0=G.dogPos(),x0=D0.x,z0=D0.z,y0=D0.y||0;let k=0;const wy=yaw!=null?yaw:Math.atan2(x1-x0,z1-z0);
  G.dogScript({type:'drive',tick(dt,D,t){k=Math.min(1,k+dt/dur);D.x=x0+(x1-x0)*k;D.z=z0+(z1-z0)*k;D.y=y0+(y1-y0)*k+Math.sin(k*PI)*peak;D.spd=0;D.yaw+=angD(D.yaw,wy)*Math.min(1,dt*12);
    t.l=[-.9,-.9,.7,.7];t.ear=1;return k>=1},then:()=>{then&&then()}})}
const SIT=t=>{t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.3};
const dogFar=(x,z,r)=>{const d=G.dogPos();return Math.hypot(d.x-x,d.z-z)>r};
function needDog(){if(G.dogBusy&&G.dogBusy()){G.toast(`${nm()} is busy right now.`);return false}return true}

/* 3D tools for the bath */
const tools=[];
const showerG=new T.Group();{const ch=M(0xc9ced2);const h=cy(.075,.035,ch,0,0,0,showerG);h.rotation.x=PI/2;const f=cy(.06,.01,M(0x8a9298),0,0,.02,showerG);f.rotation.x=PI/2;
  const hd=cy(.022,.26,ch,0,-.08,-.12,showerG);hd.rotation.x=-.6+PI/2}
const towelG=new T.Group();{const tm=H.toon({map:stripes('#f6efe2','#3f7e8a',6)});bx(.46,.05,.32,tm,0,0,0,towelG).rotation.x=PI/2;bx(.46,.08,.06,M(0xf6efe2),0,-.17,.02,towelG)}
const dryerG=new T.Group();{const pk=M(0xf2a3b5);const b=cy(.075,.2,pk,0,0,0,dryerG);b.rotation.x=PI/2;const n=cy(.045,.1,M(0xb8b8b8),0,0,.14,dryerG);n.rotation.x=PI/2;bx(.05,.18,.06,pk,0,-.12,-.03,dryerG)}
[showerG,towelG,dryerG].forEach(t=>{t.visible=false;t.traverse(o=>{o.castShadow=false});scene.add(t);tools.push(t)});
const FOAM_G=new T.IcosahedronGeometry(1,1),mFoam=H.toon({color:0xfbfdff});
const puffs=[];for(let i=0;i<16;i++){const m=new T.Mesh(SPH,bubMat);m.visible=false;m.castShadow=false;scene.add(m);puffs.push({m,t:9,v:V(0,0,0),s:.05})}
let puffI=0;function puff(p,n){for(let k=0;k<(n||1);k++){const q=puffs[puffI++%puffs.length];q.m.position.copy(p).add(tmpV.set((Math.random()-.5)*.2,(Math.random())*.1,(Math.random()-.5)*.2));q.t=0;q.s=.025+Math.random()*.05;q.v.set((Math.random()-.5)*.3,.4+Math.random()*.5,(Math.random()-.5)*.3);q.m.visible=true}}

/* ───────── accessories on the dog ───────── */
function ensureAcc(){const S=G.S;if(!S.acc||typeof S.acc!=='object')S.acc={};const a=S.acc;if(!COLLAR[a.collar])a.collar='red';
  for(const k of['neck','head','face','body','tag','flower'])if(a[k]===undefined)a[k]=null;
  if(!Array.isArray(S.accOwned)){S.accOwned=['red'];for(const k of['collar','neck','head','tag'])if(a[k]&&ITEM[a[k]]&&!S.accOwned.includes(a[k]))S.accOwned.push(a[k])}
  return a}
const owns=id=>id==='red'||(G.S&&Array.isArray(G.S.accOwned)&&G.S.accOwned.includes(id));
const inSeason=it=>!!it.season&&season()===it.season;
const price=it=>inSeason(it)?Math.round(it.p*.75):it.p;
const coatHex=()=>{try{const S=G.S,k=S.coat&&typeof S.coat==='object'?S.coat.coat:S.coat;return(window.DOG_COATS&&DOG_COATS[k]&&DOG_COATS[k].b)||0xd9a066}catch(e){return 0xd9a066}};
const isFluffy=()=>{const g=G.S&&G.S.groom;return!!(g&&g.fluffyUntil>Date.now())};
function fluff(dg,f){try{const sc=(o,x,y,z)=>{if(!o.userData.s0)o.userData.s0=o.scale.clone();const s=o.userData.s0;o.scale.set(s.x*x,s.y*y,s.z*z)};
  dg.body.children.forEach(c=>{if(c.isMesh||c.userData.acc)sc(c,1+.13*f,1+.15*f,1+.07*f)});
  if(dg.tail)sc(dg.tail,1+.55*f,1+.1*f,1+.55*f);(dg.ears||[]).forEach(e=>sc(e,1+.22*f,1+.08*f,1+.22*f))}catch(e){}}
function dressDog(dg){if(!dg||!dg.neck||!dg.head)return;lastDg=dg;api.needsDress=false;
  const acc=Object.assign({},G.S?ensureAcc():{collar:'red'});if(preview)acc[preview.slot]=preview.id;
  for(const p of[dg.neck,dg.head,dg.body])if(p)for(let i=p.children.length-1;i>=0;i--)if(p.children[i].userData.acc)p.remove(p.children[i]);
  for(const c of dg.neck.children){if(c.geometry&&c.geometry.type==='TorusGeometry')c.material=M(COLLAR[acc.collar]||COLLAR.red);
    if(c.isMesh&&Math.abs(c.position.z-.13)<.015&&Math.abs(c.position.y+.04)<.015)c.visible=acc.tag!=='star'}
  const R={neck:dg.neck,head:dg.head,body:dg.body};
  for(const k of['neck','head','face','body','tag'])if(acc[k])try{accBuild(acc[k],R)}catch(e){console.error(e)}
  if(acc.flower)try{flowerBuild(acc.flower,R)}catch(e){}
  const fl=isFluffy();if(fl)try{spaBuild(R,coatHex())}catch(e){}
  fluff(dg,fl?1:0);wasFluffy=fl}
let wasFluffy=false;
function redress(){api.needsDress=true;if(lastDg)dressDog(lastDg)}
function equip(it){const acc=ensureAcc();if(it.slot==='collar')acc.collar=it.id;else acc[it.slot]=acc[it.slot]===it.id?null:it.id;
  redress();G.sfx('chime');if(acc[it.slot]===it.id){G.emit('spark',dogHead(),4,{size:.16,spread:.4});
    if(it.slot!=='collar'||it.id!=='red')G.moment('first-accessory',`${nm()} left Wag & Co. wearing a ${it.name.toLowerCase()} and kept glancing back to see if you noticed.`)}}

/* ───────── Suds & Bubbles: hands-on bath ───────── */
const GL=k=>({scrub:[`${nm()} closes their eyes. This is the life.`,'A bubble lands on a nose. Ah… ah… CHOO!',`${nm()} now looks like a very small cloud.`,`${nm()} tries to eat a bubble. It does not go well.`,'Pip: "Ooh, someone found the itchy spot."','Pip: "Don\'t forget behind the ears!"'],
  rinse:[`${nm()} is trying to bite the water.`,'Pip: "Mind the eyes!"','The foam slides off in big soggy sheets.',`${nm()} gives you a look of deep betrayal.`,'Wet dogs are 40% smaller. Science.'],
  towel:['Towel burrito!',`${nm()} wiggles happily inside the towel.`,'Static! One ear is now sticking straight up.','Pip: "Gentle circles, like polishing a teapot."'],
  blow:[`${nm()}'s ears flap like little flags.`,'Fluff level rising…',`${nm()} leans into the warm air, eyes shut.`,'Pip: "Ooh, look at that volume."']}[k]||[]);
function groomSheet(){const S=G.S,clean=S.need.clean>92;
  const body=openSheet('Suds & Bubbles',`Pip is rolling up her sleeves. You have ${G.coins()} coins.`);
  el('p',clean?`"${nm()} is already squeaky clean! A spa day, maybe?"`:`"Hop in, ${nm()}! You scrub, I'll supervise."`,'plSay',body);
  const row=el('div',null,'plRow',body);
  const b1=el('button',null,'plIt',row);b1.type='button';el('span',null,'sw',b1).style.background='#9cc3d5';const t1=el('span',null,null,b1);t1.appendChild(document.createTextNode('Bath · 3 coins'));el('small','Scrub, rinse, towel, shake',null,t1);
  if(clean)b1.disabled=true;else b1.onclick=()=>{closeSheet();groomStart(false)};
  const b2=el('button',null,'plIt',row);b2.type='button';el('span',null,'sw',b2).style.background='#f2a3b5';const t2=el('span',null,null,b2);t2.appendChild(document.createTextNode('Spa day · 18 coins'));el('small','+ fancy blow-dry. Extra fluffy for a while',null,t2);
  b2.onclick=()=>{closeSheet();groomStart(true)}}
function groomStart(spa){if(!needDog())return;const pr=spa?18:3;if(!G.spend(pr,spa?'a spa day':'a bath'))return;
  const a=begin({name:'groom',spa,phase:'walk',k:0,foam:[],cells:new Set(),capT:0,kick:0,sneeze:0,rub:0,blowing:false,lines:{},toolP:null,initFoam:0,update:groomUpd,cancel:()=>groomEnd(a,true)});
  a.steps=spa?['scrub','rinse','towel','blow']:['scrub','rinse','towel'];
  hudOpen({title:spa?'Spa day':'Bath time',steps:a.steps.map(s=>s==='blow'?'Blow-dry':s[0].toUpperCase()+s.slice(1)).concat('Shake'),bar:true,cap:`${nm()} hops into the tub…`,hint:'',buttons:[{t:'Stop',fn:()=>groomEnd(a,true)}]});
  G.camHold(V(TUB.x+.25,1.62,TUB.z+2.45),V(TUB.x,.92,TUB.z));PIP.wave=1.5;
  if(dogFar(TUB.x,TUB.z,14))G.setDog(TUB.x+1.2,TUB.z+2.4);
  G.dogScript({type:'goto',x:TUB.x+.4,z:TUB.z+1.3,speed:2.6,then:()=>{if(!live(a))return;G.sfx('splash');
    hop(TUB.x,TUB.z,.5,.55,.55,()=>{if(!live(a))return;G.emit('drop',V(TUB.x,.7,TUB.z),10,{size:.12,spread:.8,up:1});
      a.hold=dogHold({x:TUB.x,z:TUB.z,y:.5,yaw:PI/2,pose:(t,time)=>{SIT(t);t.wag=a.phase==='rinse'?.2:.5+a.k*.8;t.wsp=10;if(a.phase==='rinse')t.ear=-.4;if(a.phase==='towel'||a.phase==='blow')t.eye=.35},anim:(rig,dt,time)=>groomAnim(a,rig,dt,time)});
      groomPhase(a,'scrub')},PI/2)}})}
function groomPhase(a,ph){a.phase=ph;a.k=0;a.capT=1.5;const i=a.steps.indexOf(ph);hudStep(i<0?a.steps.length:i);hudBar(0);tools.forEach(t=>t.visible=false);
  const n=nm();
  if(ph==='scrub'){hudCap(`${n} sits in the tub, looking hopeful.`);hudHint(`Drag over ${n} to lather up the shampoo.`);capEl&&(capEl.style.cursor='grab')}
  if(ph==='rinse'){a.initFoam=a.foam.length||1;hudCap('All lathered up! Now rinse.');hudHint('Hold and drag the shower over the suds.');showerG.visible=true;capEl&&(capEl.style.cursor='none')}
  if(ph==='towel'){hudCap('Squeaky clean. And very, very wet.');hudHint(`Rub ${n} dry: drag the towel back and forth over them.`);towelG.visible=true;capEl&&(capEl.style.cursor='none')}
  if(ph==='blow'){hudCap('Time for the fancy blow-dry.');hudHint(`Hold the dryer on ${n}. Watch the fluff grow.`);dryerG.visible=true;capEl&&(capEl.style.cursor='none')}
  if(ph==='shake'){hudStep(a.steps.length);hudBar(1);capEl&&(capEl.style.cursor='default');hudHint('');hudCap(`${n} hops out of the tub…`);
    hop(TUB.x+.3,TUB.z+1.35,0,.5,.6,()=>{if(!live(a))return;G.sfx('splash');
      G.dogScript({type:'pose',x:TUB.x+.3,z:TUB.z+1.35,y:0,yaw:faceP(TUB.x+.3,TUB.z+1.35),pose:'shake',dur:1.4,then:()=>{if(live(a))groomEnd(a,false)}});
      for(let k=0;k<5;k++)later(.05+k*.22,()=>G.emit('drop',dogHead(),10,{size:.13,spread:1.2,up:1.3}));
      later(.35,()=>{if(live(a)){splat(14);hudCap(`…and then ${n} shakes. On everything. On everyone.`)}});later(1.1,()=>{if(live(a))hudCap('Pip: "Every. Single. Time."')})})}}
function groomAnim(a,rig,dt,time){
  if(a.phase==='scrub'){const b=Math.min(1,a.k*1.6);rig.eyes.forEach(e=>e.scale.y=.034*Math.max(.15,1-b*.8));rig.head.rotation.z+=Math.sin(time*1.3)*.14*b}
  if(a.kick>0){a.kick-=dt;rig.legs[2].rotation.x=-.9+Math.sin(time*34)*.55}
  if(a.sneeze>0){a.sneeze-=dt;const s=a.sneeze;rig.head.rotation.x+=s>.3?-(.75-s)*.9:.55*(s/.3);if(s<.3&&!a.sneezed){a.sneezed=1;G.emit('drop',dogHead(),6,{size:.07,spread:.6,up:.4});G.sfx('bark')}}else a.sneezed=0;
  if(a.phase==='rinse'&&a.toolP&&showerG.visible){rig.root.updateMatrixWorld();const l=rig.root.worldToLocal(tmpV2.copy(a.toolP));
    rig.neck.rotation.y=clamp(Math.atan2(l.x,l.z),-1,1);rig.head.rotation.x=clamp(-(l.y-.9)*.8,-.6,.6);rig.tongue.visible=ptr.down&&Math.sin(time*10)>.3}
  if(a.phase==='towel'&&a.rub>0){a.rub=Math.max(0,a.rub-dt*2);rig.body.rotation.z+=Math.sin(time*16)*.09*a.rub;rig.ears.forEach((e,i)=>e.rotation.z+=Math.sin(time*13+i)*.5*a.rub);if(a.k>.5)rig.ears[0].rotation.x-=.9}
  if(a.phase==='blow'&&a.blowing){rig.ears.forEach((e,i)=>{e.rotation.x+=Math.sin(time*26+i*2)*.45-.5;e.rotation.z+=Math.sin(time*19+i)*.3})}}
function dogPart(o,dg){for(let p=o;p;p=p.parent){if(p===dg.head||p===dg.neck||p===dg.body)return p;if(p===dg.root)return dg.root}return dg.root}
function groomUpd(dt,time){const a=act,dg=G.dog();if(!dg)return;
  if(a.capT>0)a.capT-=dt;
  const say=()=>{if(a.capT<=0){const L=GL(a.phase);if(!L.length)return;a.li=(a.li||0)+1;hudCap(L[(a.li*7+((Math.random()*3)|0))%L.length]);a.capT=3.2}};
  for(const f of a.foam){const s=f.userData.s;if(f.userData.g<1){f.userData.g=Math.min(1,f.userData.g+dt*5);f.scale.setScalar(s*f.userData.g)}}
  if(a.phase==='scrub'&&ptr.down&&ptr.moved){ptr.moved=false;const lx=a.lx==null?ptr.x:a.lx,ly=a.ly==null?ptr.y:a.ly,steps=clamp(Math.ceil(Math.hypot(ptr.x-lx,ptr.y-ly)/14),1,12);a.lx=ptr.x;a.ly=ptr.y;
   for(let si=1;si<=steps;si++){const r=rayAt(lx+(ptr.x-lx)*si/steps,ly+(ptr.y-ly)*si/steps),h=r.intersectObject(dg.root,true)[0];
    if(h){const part=dogPart(h.object,dg);if(part===dg.head&&Math.random()<.03&&a.sneeze<=0)a.sneeze=.75;
      if((part===dg.head||part===dg.neck)&&Math.random()<.04&&a.kick<=0){a.kick=1;hudCap('Behind the ears! A back leg starts thumping.');a.capT=2.5}
      const lp=part.worldToLocal(h.point.clone()),key=part.uuid+':'+Math.round(lp.x/.085)+','+Math.round(lp.y/.085)+','+Math.round(lp.z/.085);
      const isNew=!a.cells.has(key);a.cells.add(key);a.k=Math.min(1,a.k+(isNew?1/26:.002));
      if(a.foam.length<160&&(isNew||Math.random()<.5)){const m=new T.Mesh(FOAM_G,mFoam);m.position.copy(lp);m.userData.s=.035+Math.random()*.045;m.userData.g=0;m.userData.foam=1;m.scale.setScalar(.001);m.castShadow=false;part.add(m);a.foam.push(m)}
      if(Math.random()<.5)puff(h.point,1);if(Math.random()<.08)G.sfx('lap');say();hudBar(a.k);
      if(a.k>=1&&!a.next){a.next=1;G.sfx('chime');later(.7,()=>{if(live(a)){a.next=0;groomPhase(a,'rinse')}})}}}}
  if(!ptr.down){a.lx=a.ly=null}
  const r=rayAt(ptr.x,ptr.y),pp=planeHitZ(r,TUB.z+.55);
  if(pp){pp.y=Math.max(.62,pp.y);a.toolP=pp}
  const dogC=V(TUB.x,.85,TUB.z);
  if(a.phase==='rinse'&&a.toolP){showerG.position.copy(a.toolP).y+=.12;showerG.lookAt(dogC);
    if(ptr.down){a.sprT=(a.sprT||0)-dt;if(a.sprT<=0){a.sprT=.05;G.emit('drop',showerG.position,1,{size:.06,spread:.3,up:-.6,g:-6,life:.45});const tp=planeHitZ(r,TUB.z+.15);if(tp)G.emit('drop',tp,2,{size:.07,spread:.5,up:.4,g:-5,life:.5})}
      if(Math.random()<dt*2)G.sfx('splash');
      for(let i=a.foam.length-1;i>=0;i--){const f=a.foam[i];f.getWorldPosition(tmpV);if(r.ray.distanceSqToPoint(tmpV)<.06){f.userData.s-=dt*.3;f.scale.setScalar(Math.max(.001,f.userData.s));
        if(f.userData.s<.008){f.parent&&f.parent.remove(f);a.foam.splice(i,1);if(Math.random()<.4)puff(tmpV,1)}}}
      say()}
    a.k=1-a.foam.length/a.initFoam;hudBar(a.k);
    if(a.foam.length<=Math.max(4,a.initFoam*.06)&&!a.next){a.next=1;a.foam.forEach(f=>f.parent&&f.parent.remove(f));a.foam.length=0;hudBar(1);G.sfx('chime');later(.6,()=>{if(live(a)){a.next=0;groomPhase(a,'towel')}})}}
  if(a.phase==='towel'&&a.toolP){towelG.position.copy(a.toolP);towelG.lookAt(G.cam.position);towelG.rotateZ(Math.sin(time*14)*.25*a.rub);
    if(ptr.down&&ptr.acc>0){const h=r.intersectObject(dg.root,true)[0];if(h){a.k=Math.min(1,a.k+ptr.acc*.0015);a.rub=Math.min(1,a.rub+ptr.acc*.01);if(Math.random()<.25)G.emit('drop',h.point,1,{size:.06,spread:.6,up:.3,g:-4,life:.5});say()}}
    ptr.acc=0;hudBar(a.k);
    if(a.k>=1&&!a.next){a.next=1;G.sfx('chime');later(.5,()=>{if(live(a)){a.next=0;groomPhase(a,a.spa?'blow':'shake')}})}}
  if(a.phase==='blow'&&a.toolP){dryerG.position.copy(a.toolP).y+=.05;dryerG.lookAt(dogC);a.blowing=false;
    if(ptr.down){const h=r.intersectObject(dg.root,true)[0];a.blowing=!!h;dryerG.getWorldPosition(tmpV);tmpV.add(tmpV2.subVectors(dogC,dryerG.position).normalize().multiplyScalar(.18));
      if(Math.random()<.5)G.emit('dust',tmpV,1,{size:.14,spread:.4,up:.1,g:0,life:.45});
      if(h){a.k=Math.min(1,a.k+dt/4.2);fluff(dg,a.k);say();if(Math.random()<dt*3)G.sfx('whoosh')}}
    hudBar(a.k);if(a.k>=1&&!a.next){a.next=1;G.sfx('chime');G.emit('spark',dogHead(),8,{size:.16,spread:.6});later(.6,()=>{if(live(a)){a.next=0;groomPhase(a,'shake')}})}}}
function groomEnd(a,cancel){if(!live(a))return;const S=G.S,n=nm();
  a.foam.forEach(f=>f.parent&&f.parent.remove(f));a.foam.length=0;
  const gs=S.groom=S.groom||{baths:0,spas:0,fluffyUntil:0};
  if(cancel){const done=a.steps.indexOf(a.phase);if(done>0)S.need.clean=cl(S.need.clean+20*done);G.toast(`${n} hops out, half-bathed and a bit confused.`);
    G.dogFree();if(G.dogPos().y>.2)G.setDog(TUB.x+.4,TUB.z+1.3);redress()}
  else{S.need.clean=100;S.need.joy=cl(S.need.joy+(a.spa?16:10));gs.baths=(gs.baths|0)+1;G.bond(a.spa?4:3,a.spa?'spa day':'bath');
    if(a.spa){gs.spas=(gs.spas|0)+1;gs.fluffyUntil=Date.now()+40*60e3;G.moment('first-spa',`${n}'s first spa day: a full blow-dry at Suds & Bubbles. They came out twice the size and would not stop admiring their own tail.`)}
    G.moment('first-bath',`${n}'s first bath at Suds & Bubbles. Bubbles everywhere, then one enormous shake that soaked you both.`);
    G.emit('heart',dogHead(),4);G.emit('spark',dogHead(),6,{size:.16,spread:.6});G.toast(a.spa?`${n} is clean and spectacularly fluffy!`:`${n} is fluffy and clean!`);G.dogFree();redress()}
  finish()}

/* ───────── Wag & Co.: 3D displays, mirror try-on, buying ───────── */
const MIRROR_SAY=()=>[`${nm()} tilts their head at the very handsome dog in the mirror.`,`${nm()} gives the mirror a polite sniff.`,'A tiny boof at the reflection. Who is THAT?',`${nm()} holds very still, like a model.`,`${nm()}'s tail starts going. That's a yes.`];
function itemSub(it){const S=G.S,acc=ensureAcc(),lv=G.level();if(owns(it.id))return acc[it.slot]===it.id?'Wearing · tap to take off':'Yours · tap to wear';
  if(lv<it.lv)return`Unlocks when you're ${STAGE[it.lv]}`;return inSeason(it)?`In season · ${price(it)} coins (was ${it.p})`:`${it.p} coins · try it on`}
function boutique(inMirror){const S=G.S;ensureAcc();
  const body=openSheet('Wag & Co.',`Little somethings for ${nm()}. Try anything on at the mirror. You have ${G.coins()} coins.`,inMirror?()=>{if(act&&act.name==='mirror')hudShow(true)}:null);
  if(inMirror)hudShow(false);
  const draw=()=>{body.textContent='';const acc=ensureAcc(),lv=G.level();
    for(const[slot,label]of SLOTS){el('h3',label,null,body);const row=el('div',null,'plRow',body);
      for(const it of ITEMS.filter(i=>i.slot===slot)){const b=el('button',null,'plIt',row);b.type='button';el('span',null,'sw',b).style.background=it.sw;const tx=el('span',null,null,b);tx.appendChild(document.createTextNode(it.name));
        const sub=el('small',itemSub(it),inSeason(it)&&!owns(it.id)?'ins':null,tx);
        if(!owns(it.id)&&lv<it.lv){b.disabled=true;continue}
        if(owns(it.id)){if(acc[slot]===it.id)b.classList.add('on');b.setAttribute('aria-pressed',acc[slot]===it.id);b.onclick=()=>{equip(it);if(act&&act.name==='mirror'){preview=null;redress()}draw()}}
        else b.onclick=()=>{closeSheet(true);if(inMirror)hudShow(true);tryOn(it)}}}};
  draw()}
function mirrorCam(it){const close=it.slot!=='body';
  if(close)G.camHold(V(MIR.x,.98,MIR.z+.1),V(MIR.dx,.84,MIR.dz-.2));else G.camHold(V(MIR.x+.25,1.05,MIR.z+.12),V(MIR.dx,.55,MIR.dz))}
function tryOn(it){if(!G.S)return;if(act&&act.name!=='mirror')return;const lv=G.level();
  if(!owns(it.id)&&lv<it.lv){G.toast(`${it.name}: unlocks when you're ${STAGE[it.lv]}.`);return}
  let a=act;
  if(!a){if(!needDog())return;
    a=begin({name:'mirror',update:mirrorUpd,cancel:()=>mirrorEnd(a)});overlay('plMirror',true);
    if(dogFar(MIR.dx,MIR.dz,14))G.setDog(MIR.dx+1,MIR.dz+1.5);
    G.dogScript({type:'goto',x:MIR.dx,z:MIR.dz,speed:2.6,then:()=>{if(!live(a))return;a.here=1;
      a.hold=dogHold({x:MIR.dx,z:MIR.dz,yaw:PI,pose:(t,time)=>{SIT(t);t.wag=a.wag||.7;t.wsp=a.wag>1?16:10;t.ear=.3;if(a.wag>1)t.tng=1},anim:(rig,dt,time)=>{rig.head.rotation.z+=Math.sin(time*1.1)*.2;if(a.spin>0){a.spin-=dt}}});
      mirrorSay(a);if(Math.random()<.6)later(1.2,()=>{if(live(a))G.sfx('bark')})}})}
  a.it=it;preview=owns(it.id)?null:{slot:it.slot,id:it.id};if(owns(it.id)){const acc=ensureAcc();if(acc[it.slot]!==it.id){acc[it.slot]=it.id;}}redress();
  mirrorCam(it);mirrorTray(a);if(a.here)mirrorSay(a)}
function mirrorSay(a){a.say=(a.say||0)+1;if(hud){const L=MIRROR_SAY();hudCap(L[(a.say*3)%L.length])}}
function mirrorTray(a,bought){const it=a.it,n=nm();
  hudOpen({bottom:true,title:it.name,cap:bought?`Sold! ${n} does a proud little wiggle.`:'',hint:bought?'It\'s theirs now. Wear it home?':owns(it.id)?`${n} already owns this.`:`${inSeason(it)?'In season: ':''}${price(it)} coins · you have ${G.coins()}`,
    buttons:bought||owns(it.id)?[{t:'Wear it home',cls:'pri',fn:()=>mirrorEnd(a)},{t:'Keep browsing',fn:()=>boutique(true)}]
      :[{t:`Buy & wear · ${price(it)}`,cls:'pri',fn:()=>mirrorBuy(a)},{t:'Try something else',fn:()=>boutique(true)},{t:'Not today',fn:()=>mirrorEnd(a)}]});
  if(a.here)mirrorSay(a)}
function mirrorBuy(a){const it=a.it,S=G.S;if(!G.spend(price(it),it.name.toLowerCase()))return;ensureAcc();if(!S.accOwned.includes(it.id))S.accOwned.push(it.id);
  const acc=ensureAcc();acc[it.slot]=it.id;preview=null;redress();G.sfx('chime');G.emit('spark',dogHead(),8,{size:.16,spread:.5});G.emit('heart',dogHead(),2);a.wag=1.6;later(1.5,()=>{a.wag=.8});
  if(it.slot!=='collar'||it.id!=='red')G.moment('first-accessory',`${nm()} left Wag & Co. wearing a ${it.name.toLowerCase()} and kept glancing back to see if you noticed.`);
  G.bond(1,'new look');mirrorTray(a,true)}
function mirrorUpd(dt,time){}
function mirrorEnd(a){if(!live(a))return;preview=null;redress();if(sheet)closeSheet(true);G.dogFree();finish()}
function onPickDisplay(d){if(d.kind==='item'){const it=ITEM[d.id];if(!it)return;if(owns(it.id)&&!act){equip(it);G.toast(ensureAcc()[it.slot]===it.id?`${nm()} is wearing the ${it.name.toLowerCase()}.`:`Took off the ${it.name.toLowerCase()}.`);return}tryOn(it)}}

/* ───────── Corner Café: barista, menu, a table for two ───────── */
const SPECIAL={summer:{id:'pupsicle',n:'Pupsicle',d:'frozen yoghurt on a stick'},winter:{id:'broth',n:'Warm bone broth',d:'a steaming little bowl'},autumn:{id:'muffin',n:'Pumpkin pup-muffin',d:'warm and spiced'},spring:{id:'pupcake',n:'Carrot pupcake',d:'with a cream cheese swirl'}};
const special=()=>SPECIAL[season()]||SPECIAL.spring;
const CAFE_DOG=()=>[{id:'pupcup',n:'Pup cup',p:4,d:'whipped cream in a tiny cup'},{id:'biscuit',n:'Doggy biscuit',p:3,d:'bone-shaped, extra crunchy'},Object.assign({p:6},special())];
const CAFE_YOU=[{id:'coffee',n:'Coffee',p:4,d:'a flat white'},{id:'cocoa',n:'Cocoa',p:4,d:'with tiny marshmallows'}];
function drawMenu(){const c=menuCv.getContext('2d'),w=256,h=320;c.fillStyle='#34393a';c.fillRect(0,0,w,h);c.strokeStyle='#9a6b47';c.lineWidth=12;c.strokeRect(6,6,w-12,h-12);
  c.fillStyle='#f6efe2';c.textAlign='center';c.font='700 44px Caveat, cursive';c.fillText('Menu',w/2,52);c.strokeStyle='rgba(246,239,226,.5)';c.lineWidth=2;c.beginPath();c.moveTo(60,62);c.lineTo(196,62);c.stroke();
  let y=96;const row=(t,p,col)=>{c.textAlign='left';c.fillStyle=col||'#f6efe2';c.font='700 26px Caveat, cursive';c.fillText(t,24,y);c.textAlign='right';c.fillStyle='#f3c95a';c.fillText(p,w-24,y);y+=32};
  c.textAlign='left';c.fillStyle='#9fd4e6';c.font='700 20px Caveat, cursive';c.fillText('for pups',24,y-6);y+=20;
  CAFE_DOG().forEach((it,i)=>row(it.n,it.p+'¢',i===2?'#f2a3b5':null));y+=4;c.fillStyle='#9fd4e6';c.font='700 20px Caveat, cursive';c.textAlign='left';c.fillText('for humans',24,y-6);y+=20;
  CAFE_YOU.forEach(it=>row(it.n,it.p+'¢'));menuTex.needsUpdate=true}
let menuSeason;
const FOOD={};
function food(id){if(FOOD[id])return FOOD[id];const g=new T.Group();g.visible=false;scene.add(g);
  const plate=()=>cy(.1,.012,mWhite,0,.006,0,g);
  if(id==='pupcup'){cy(.06,.1,mWhite,0,.05,0,g);cy(.062,.025,M(0xd8634f),0,.04,0,g);g.userData.cream=ball(.065,mWhite,0,.11,0,g)}
  else if(id==='biscuit'){plate();const b=new T.Group();b.position.y=.03;g.add(b);bx(.12,.03,.035,M(0xc49a5a),0,0,0,b);for(const s of[-1,1])for(const t of[-1,1])ball(.024,M(0xc49a5a),s*.06,0,t*.018,b);g.userData.bite=b}
  else if(id==='pupsicle'){plate();const p=bx(.07,.13,.035,M(0xf2a3b5),0,.04,0,g);p.rotation.z=1.3;const s=bx(.012,.07,.012,M(0xe8cf8a),.1,.025,0,g);s.rotation.z=1.3;g.userData.bite=p}
  else if(id==='broth'){cy(.08,.05,mWhite,0,.03,0,g,BOWL);cy(.07,.005,M(0xb07a4a),0,.05,0,g);g.userData.steam=1}
  else if(id==='muffin'){plate();cy(.045,.05,M(0xc4704a),0,.035,0,g,TAPER);g.userData.bite=ball(.05,M(0xd98a3a),0,.07,0,g)}
  else if(id==='pupcake'){plate();cy(.045,.05,M(0xe8cf8a),0,.035,0,g,TAPER);g.userData.bite=ball(.048,mWhite,0,.07,0,g);const c=H.mk(new T.ConeGeometry(.012,.05,6),M(0xd8834a),0,.12,0,g);c.rotation.z=.4}
  else if(id==='coffee'||id==='cocoa'){cy(.05,.1,M(0x3f7e8a),0,.05,0,g);const h=H.mk(new T.TorusGeometry(.03,.008,6,12),M(0x3f7e8a),.055,.05,0,g);cy(.046,.004,M(id==='coffee'?0x8a5a3a:0x6b3a2a),0,.098,0,g);
    if(id==='cocoa')for(let k=0;k<3;k++)bx(.018,.012,.018,mWhite,Math.cos(k*2)*.02,.103,Math.sin(k*2)*.02,g);else ball(1,M(0xf6efe2),0,.1,0,g).scale.set(.02,.004,.026);g.userData.steam=1}
  g.traverse(o=>{o.castShadow=false});return FOOD[id]=g}
let cream=null,creamT=0;
function cafeSheet(){const S=G.S;let dogPick=null,youPick=null;
  const body=openSheet('Corner Café',`Juno leans over the cart. You have ${G.coins()} coins.`);
  el('p',`"Morning, you two! What can I get ${nm()}?"`,'plSay',body);
  const rows={};const tot=el('div',null,'plTot');
  const mk2=(label,list,get,set)=>{el('h3',label,null,body);const row=el('div',null,'plRow',body);rows[label]=row;
    list.forEach(it=>{const b=el('button',null,'plIt',row);b.type='button';const tx=el('span',null,null,b);tx.appendChild(document.createTextNode(`${it.n} · ${it.p}`));el('small',it.d,null,tx);
      b.onclick=()=>{set(get()===it?null:it);[...row.children].forEach(c=>c.classList.remove('on'));if(get()===it)b.classList.add('on');upd()}})};
  mk2(`For ${nm()}`,CAFE_DOG(),()=>dogPick,v=>dogPick=v);mk2('For you',CAFE_YOU,()=>youPick,v=>youPick=v);
  const foot=el('div',null,'plFoot',body);foot.appendChild(tot);const go=btn('Order','plBtn pri',foot);
  const upd=()=>{const t=(dogPick?dogPick.p:0)+(youPick?youPick.p:0);tot.textContent=t?`Total: ${t} coins`:'Pick something tasty';go.disabled=!t};upd();
  go.onclick=()=>{const t=(dogPick?dogPick.p:0)+(youPick?youPick.p:0);if(!t)return;if(dogPick&&!needDog())return;if(!G.spend(t,'the café'))return;closeSheet(true);cafeRun(dogPick,youPick)}}
function cafeRun(dIt,yIt){const tb=TABLES.find(t=>!t.folk)||TABLES[0];tb.dog=true;
  const a=begin({name:'cafe',tb,dIt,yIt,phase:'order',t:0,extra:0,update:cafeUpd,cancel:()=>cafeEnd(a)});
  hudOpen({title:'Corner Café',cap:'Juno gets to work. The machine hisses.',hint:'',buttons:[{t:'Head off',fn:()=>cafeEnd(a)}]});
  G.camHold(V(CART.x-1.6,1.5,CART.z+2.6),V(CART.x,1.1,CART.z));JUNO.busy=2.4;
  const items=[dIt&&food(dIt.id),yIt&&food(yIt.id)].filter(Boolean);a.items=items;
  later(1.6,()=>{if(!live(a))return;items.forEach((f,i)=>{f.position.set(CART.x-.2+i*.3,1.01,CART.z+.2);f.scale.setScalar(1);f.visible=true;if(f.userData.cream)f.userData.cream.scale.setScalar(.065);if(f.userData.bite)f.userData.bite.visible=true});G.sfx('chime');hudCap('"Here you go! Grab any table."');JUNO.wave=1.2});
  const cx=tb.x+.85;
  if(dIt){if(dogFar(cx,TZ,14))G.setDog(cx+.6,TZ+1.8);
    later(2.2,()=>{if(!live(a))return;G.dogScript({type:'goto',x:cx,z:TZ+1.0,speed:2.4,then:()=>{if(!live(a))return;hop(cx,TZ,.53,.5,.45,()=>{if(!live(a))return;
      a.hold=dogHold({x:cx,z:TZ,y:.53,yaw:-PI/2,pose:(t,time)=>{SIT(t);t.wag=.9;t.wsp=12;if(a.phase==='enjoy'&&a.eating){t.np=.5+Math.sin(time*7)*.18;t.hp=.25;t.tng=dIt.id==='pupcup'?1:0}},anim:(rig,dt,time)=>{if(a.phase==='enjoy'&&!a.eating)rig.head.rotation.z+=Math.sin(time*1.4)*.15}})},-PI/2)}})})}
  later(2.6,()=>{if(!live(a))return;a.phase='sit';G.camHold(V(tb.x-.88,1.17,TZ+.04),V(tb.x+.75,.98,TZ));
    const spots=[V(tb.x+.33,.83,TZ+.04),V(tb.x-.4,.83,TZ+.14)];
    a.fly=items.map((f,i)=>({f,from:f.position.clone(),to:i===0&&dIt?spots[0]:spots[1],k:-i*.25}));
    hudCap(dIt?`${nm()} hops up onto the chair like a regular.`:'You settle in with your drink.')});
  later(4.4,()=>{if(!live(a))return;a.phase='enjoy';a.t=0;cafeEffects(a)})}
function cafeEffects(a){const S=G.S,n=nm(),d=a.dIt,y=a.yIt;const c=S.cafe=S.cafe||{visits:0,day:'',today:0};if(c.day!==today()){c.day=today();c.today=0}c.visits++;c.today++;
  if(d){const fx={pupcup:[4,12],biscuit:[12,6]}[d.id]||[8,15];S.need.full=cl(S.need.full+fx[0]);S.need.joy=cl(S.need.joy+fx[1]);if(d.id==='pupsicle')S.need.water=cl(S.need.water+10)}
  if(c.today<=3)G.bond(d&&y?3:2,'café');
  G.moment('first-cafe',`First pup cup at Corner Café. ${n} sat so politely, then got whipped cream right up to the eyebrows.`);
  if(y&&d)G.moment('cafe-for-two',`A table for two at Corner Café: ${y.n.toLowerCase()} for you, ${d.n.toLowerCase()} for ${n}. Neither of you was in any hurry.`);
  const L=d?{pupcup:[`${n} sniffs the pup cup suspiciously…`,'…then dives in nose-first.','Slurp. Slurp. Slurrrp.',`${n} looks up. There is cream on their eyebrows.`],
    biscuit:[`${n} holds the biscuit very carefully.`,'CRUNCH.','Crumbs. Everywhere. Juno pretends not to see.',`${n} checks under the table for any crumbs that got away.`]}[d.id]||[`${n} has never seen a ${d.n.toLowerCase()} before.`,'Careful sniff… careful lick…','Gone in four bites.',`${n} sighs a big happy sigh.`]:['You sip slowly and watch the street.','A pigeon lands on the next table, thinks better of it.',`Somewhere, ${n} is probably napping.`];
  a.lines=L;a.li=0;hudCap(L[0]);
  hudBtns([{t:'Stay a little longer',fn:()=>{if(a.extra<1){a.extra++;a.t-=7;G.S.need.joy=cl(G.S.need.joy+3);hudCap('No rush. The sun is warm on the table.');hudBtns([{t:'Head off',fn:()=>cafeEnd(a)}])}}},{t:'Head off',fn:()=>cafeEnd(a)}])}
function cafeUpd(dt,time){const a=act;
  if(a.fly)for(const q of a.fly){if(q.k>=1)continue;q.k=Math.min(1,q.k+dt*1.3);if(q.k<0)continue;const e=q.k*q.k*(3-2*q.k);q.f.position.lerpVectors(q.from,q.to,e).y+=Math.sin(e*PI)*.5;if(q.k>=1)q.f.position.copy(q.to)}
  if(a.phase!=='enjoy')return;a.t+=dt;const d=a.dIt;
  const li=Math.min(a.lines.length-1,(a.t/2.4)|0);if(li!==a.li){a.li=li;hudCap(a.lines[li])}
  a.eating=d&&a.t>1.3&&a.t<6.5;
  if(a.eating){a.snd=(a.snd||0)-dt;if(a.snd<=0){a.snd=.7;G.sfx(d.id==='biscuit'?'crunch':'lap');const f=FOOD[d.id];if(f){f.getWorldPosition(tmpV);tmpV.y+=.08;G.emit(d.id==='biscuit'||d.id==='muffin'?'crumb':'heart',tmpV,d.id==='biscuit'?3:1,{size:.06,spread:.4,up:.4,g:-3,life:.6})}}
    const f=FOOD[d.id],k=clamp((a.t-1.3)/5.2,0,1);if(f){if(f.userData.cream)f.userData.cream.scale.setScalar(.065*(1-k*.85));if(f.userData.bite){f.userData.bite.scale.setScalar(Math.max(.05,1-k));if(k>.97)f.userData.bite.visible=false}}}
  for(const f of a.items||[])if(f.userData.steam&&f.visible&&Math.random()<dt*2.5){f.getWorldPosition(tmpV);tmpV.y+=.14;G.emit('dust',tmpV,1,{size:.08,spread:.1,up:.25,g:.05,life:1.2})}
  if(a.t>11)cafeEnd(a)}
function cafeEnd(a){if(!live(a))return;a.tb.dog=false;(a.items||[]).forEach(f=>f.visible=false);
  if(a.dIt&&a.phase==='enjoy'&&a.dIt.id==='pupcup'){const dg=G.dog();if(dg){if(cream&&cream.parent)cream.parent.remove(cream);cream=new T.Mesh(ICO,mWhite);cream.scale.set(.035,.025,.03);cream.position.set(0,.03,.27);dg.head.add(cream);creamT=90}}
  G.dogFree();const d=G.dogPos();if(d.y>.2)G.setDog(a.tb.x+.85,TZ+1);if(a.phase==='enjoy')G.toast(a.dIt?`${nm()} licks their lips all the way home.`:'Lovely café break.');finish()}
// townsfolk at the café tables
function folkUpd(dt,time){const p=G.player;if(!p||Math.abs(p.x+12)>45||Math.abs(p.z+56)>40)return;
  for(const f of FOLK){const n=f.n;
    if(f.st==='off'){f.t-=dt;if(f.t<=0){const tb=TABLES.filter(t=>!t.folk&&!t.dog);if(!tb.length||TABLES.filter(t=>t.folk).length>=2||Math.random()<.3){f.t=10+Math.random()*15;continue}
        const t=pick(tb);t.folk=f;f.tb=t;const west=Math.random()<.5,sx=west?-20.5:-5.2,cx=t.x-.85;f.path=[V(sx,0,-53.6),V(cx,0,-53.6),V(cx,0,TZ+.75)];f.st='in';f.pi=1;
        n.g.position.copy(f.path[0]);n.g.visible=true;n.g.scale.setScalar(.01);f.fade=0;n.mug.visible=false;n.legs.forEach(l=>l.rotation.x=0);n.g.position.y=0}}
    else if(f.st==='in'||f.st==='out'){f.fade=Math.min(1,f.fade+dt*3);const tgt=f.path[f.pi],pos=n.g.position,dx=tgt.x-pos.x,dz=tgt.z-pos.z,d=Math.hypot(dx,dz),sp=1.15;
      n.g.rotation.y+=angD(n.g.rotation.y,Math.atan2(dx,dz))*Math.min(1,dt*8);
      if(d<.05){f.pi++;if(f.pi>=f.path.length){if(f.st==='in'){f.st='sit';f.sitT=35+Math.random()*40;f.tb.folk=f}else{f.st='off';f.t=15+Math.random()*30;n.g.visible=false;if(f.tb&&f.tb.folk===f)f.tb.folk=null;f.tb=null}}}
      else{const s=Math.min(d,sp*dt);pos.x+=dx/d*s;pos.z+=dz/d*s;npcWalk(n,dt,sp)}
      const endFade=f.st==='out'&&f.pi===f.path.length-1?clamp(Math.hypot(f.path[f.pi].x-pos.x,f.path[f.pi].z-pos.z)/1.2,0,1):1;n.g.scale.setScalar(Math.max(.01,Math.min(f.fade,endFade)))}
    else if(f.st==='sit'){const cx=f.tb.x-.85,pos=n.g.position;pos.x+=(cx-pos.x)*Math.min(1,dt*4);pos.z+=(TZ-pos.z)*Math.min(1,dt*4);pos.y+=(-.25-pos.y)*Math.min(1,dt*5);
      n.g.rotation.y+=angD(n.g.rotation.y,PI/2)*Math.min(1,dt*5);n.legs.forEach(l=>l.rotation.x+=(-1.45-l.rotation.x)*Math.min(1,dt*5));n.mug.visible=true;
      const sip=Math.sin(time*.9+n.ph)>.85;n.arms[1].rotation.x+=((sip?-2.4:-1.25)-n.arms[1].rotation.x)*Math.min(1,dt*4);n.arms[0].rotation.x+=(-.9-n.arms[0].rotation.x)*Math.min(1,dt*4);
      npcLook(n,dt,G.dogPos().x,G.dogPos().z,4);f.sitT-=dt;
      if(f.sitT<=0){f.st='out';n.g.position.y=0;n.mug.visible=false;n.arms.forEach(a2=>a2.rotation.x=0);n.head.rotation.y=0;const ex=Math.random()<.5?-20.5:-5.2;f.path=[V(cx,0,TZ+.75),V(cx,0,-53.6),V(ex,0,-53.6)];f.pi=0;f.fade=1}}}}

/* ───────── Fountain: aimed coin toss, wishes, splashing ───────── */
const ring=new T.Mesh(new T.RingGeometry(.8,1,28),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));ring.rotation.x=-PI/2;ring.visible=false;scene.add(ring);let ringT=9;
const aim=new T.Mesh(new T.RingGeometry(.11,.15,24),new T.MeshBasicMaterial({color:0xf3c95a,transparent:true,opacity:.9,depthWrite:false}));aim.rotation.x=-PI/2;aim.visible=false;scene.add(aim);
const rainbow=new T.Group();{const cols=[0xe8586b,0xf3a35a,0xf3e27a,0x8cc77a,0x6fa8d8,0x9a7ad8];cols.forEach((c,i)=>{const m=new T.Mesh(new T.TorusGeometry(2.2+i*.09,.05,4,40,PI),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.5,depthWrite:false}));rainbow.add(m)})}
rainbow.visible=false;scene.add(rainbow);let rainbowT=0;
const button=ball(.035,M(0x3f7e8a),0,0,0,scene);button.scale.set(.05,.015,.05);button.visible=false;let buttonT=0;
function waterHit(ray){let best=null;WATER.forEach((w,i)=>{const p=planeHitY(ray,w.y);if(!p)return;const r=Math.hypot(p.x-PX,p.z-PZ);if(r<w.r0||r>w.r1)return;const t=p.distanceTo(ray.ray.origin);if(!best||t<best.t)best={p,t,tier:i}});return best}
function fountainStart(){if(G.coins()<1){G.toast('You need a coin to make a wish.');return}
  const a=begin({name:'coin',update:coinUpd,cancel:()=>coinEnd(a),fly:null});const p=G.player,dx=PX-p.x,dz=PZ-p.z,l=Math.hypot(dx,dz)||1;
  a.cam=V(p.x-dx/l*.2,1.95,p.z-dz/l*.2);G.camHold(a.cam,V(PX,.9,PZ));capEl.style.cursor='crosshair';
  hudOpen({title:'Make a wish',cap:'Pick your spot.',hint:'Click the water to toss a coin (1 coin). The little top bowl is extra lucky.',buttons:[{t:'Never mind',fn:()=>coinEnd(a)}]})}
function coinUpd(dt,time){const a=act;
  if(!a.fly){const r=rayAt(ptr.x,ptr.y),h=waterHit(r);if(h){aim.visible=true;aim.position.copy(h.p).y+=.01;aim.material.color.setHex(h.tier===2?0xd8634f:0xf3c95a)}else aim.visible=false;
    if(ptr.click){const c=ptr.click;ptr.click=null;const r2=rayAt(c.x,c.y),w=waterHit(r2);let tgt=null,miss=false,tier=0;
      if(w){if(!G.spend(1,'a wish'))return coinEnd(a);tgt=w.p;tier=w.tier}else{const g=planeHitY(r2,.09);if(g&&g.distanceTo(a.cam)<14){tgt=g;miss=true}}
      if(tgt){const from=V(a.cam.x,a.cam.y-.3,a.cam.z);const d=from.distanceTo(tgt);a.fly={t:0,dur:.55+d*.05,from,to:tgt.clone(),peak:.5+d*.12,miss,tier};coin.position.copy(from);coin.visible=true;aim.visible=false;G.sfx('whoosh');hudHint('')}}}
  else{const f=a.fly;f.t+=dt/f.dur;const k=Math.min(1,f.t);coin.position.lerpVectors(f.from,f.to,k).y+=Math.sin(k*PI)*f.peak;coin.rotation.x+=dt*16;coin.rotation.z+=dt*5;
    if(k>=1){coin.visible=false;a.fly=null;const winter=season()==='winter';
      if(f.miss){G.sfx('crunch');G.emit('spark',f.to,3,{size:.1,spread:.3,up:.4});hudCap('Clink! It bounces off the stones and rolls back to your feet.');hudHint('Try again: click the water.');return}
      if(winter){G.sfx('chime');G.emit('spark',f.to,6,{size:.12,spread:.5,up:.5});hudCap('Tink… the coin skates across the ice and stops. That counts!')}
      else{G.sfx('splash');G.emit('drop',f.to,10,{size:.1,spread:.5,up:1.4,g:-6,life:.8});ring.position.copy(f.to).y+=.02;ring.visible=true;ringT=0;hudCap(f.tier===2?'Bullseye! Right in the little top bowl!':'Plip! The coin wobbles down through the water.')}
      const S=G.S,fs=S.fountain=S.fountain||{wishes:0,day:'',today:0,spots:[]};fs.spots=fs.spots||[];fs.spots.push([+(f.to.x-PX).toFixed(2),+(f.to.z-PZ).toFixed(2),f.tier]);if(fs.spots.length>40)fs.spots.shift();drawCoins();
      if(f.tier===2)G.moment('fountain-bullseye',`You landed a wishing coin in the tiny top bowl of the plaza fountain. ${nm()} barked like it was a goal.`);
      later(.9,()=>{if(live(a))wishSheet(a,f.tier)})}}}
function wishSheet(a,tier){hudShow(false);const body=openSheet('Make a wish?',tier===2?'The lucky bowl! Wish big.':'The coin settles with all the others. Close your eyes…',()=>coinEnd(a));
  const ws=WISHES.slice().sort(()=>Math.random()-.5).slice(0,3);
  ws.forEach(w=>{const b=el('button',w,'plIt plWish',body);b.type='button';b.onclick=()=>{closeSheet(true);wishOutcome(w,tier);coinEnd(a)}});
  btn('Just watch the water','plSkip',body,()=>closeSheet())}
function coinEnd(a){if(!live(a))return;aim.visible=false;coin.visible=false;finish()}
function wishOutcome(w,tier){const S=G.S,n=nm(),fs=S.fountain=S.fountain||{wishes:0,day:'',today:0,spots:[]};if(fs.day!==today()){fs.day=today();fs.today=0}fs.wishes=(fs.wishes|0)+1;fs.today++;S.wishes=(S.wishes||0)+1;
  G.sfx('chime');G.emit('spark',V(PX,1.4,PZ),10,{size:.18,spread:.9,up:.8});
  G.moment('wish-'+(WISHES.indexOf(w)+1),`Tossed a coin in the plaza fountain and wished: "${w}." ${n} watched the ripples very seriously.`);
  if(fs.today<=3)G.bond(1,'a wish');
  const luck=tier===2?.2:0,r=Math.random()-luck;
  if(r<.08){G.earn(3,'something glinting under the rim');G.toast('Something glints under the rim: 3 coins! The fountain gives back.')}
  else if(r<.22){rainbow.visible=true;rainbowT=10;const p=G.player;rainbow.position.set(PX,.3,PZ);rainbow.rotation.y=Math.atan2(p.x-PX,p.z-PZ)+PI/2;G.toast('The spray catches the light. A rainbow!');
    G.moment('fountain-rainbow',`Made a wish at the fountain and a little rainbow appeared in the spray. ${n} tried to catch it.`)}
  else if(r<.36){const pg=pigeons.find(q=>q.st===0)||pigeons[0],p=G.player;pg.st=3;pg.t=0;pg.fx=pg.g.position.x;pg.fy=pg.g.position.y;pg.fz=pg.g.position.z;
    pg.tx=p.x+Math.sin(p.yaw)*1.1;pg.tz=p.z+Math.cos(p.yaw)*1.1;G.toast('A pigeon flutters over with something shiny…')}
  else if(r<.52&&!(G.dogBusy&&G.dogBusy())){const d=G.dogPos(),a0=Math.atan2(d.z-PZ,d.x-PX),pts=[];for(let i=1;i<=12;i++){const a1=a0+i/12*TAU;pts.push({x:PX+Math.cos(a1)*4.4,z:PZ+Math.sin(a1)*4.4})}
    S.need.joy=cl(S.need.joy+12);G.toast(`${n} gets the zoomies! A full lap of the fountain.`);G.sfx('bark');
    G.dogScript({type:'course',points:pts,speed:6.5,then:()=>{G.dogScript({type:'pose',x:G.dogPos().x,z:G.dogPos().z,yaw:faceP(G.dogPos().x,G.dogPos().z),pose:'happy',dur:1.2,then:()=>G.dogFree()})}})}
  else if(r<.64){S.need.full=cl(S.need.full+8);S.need.joy=cl(S.need.joy+5);G.emit('heart',dogHead(),3);G.toast(`A passer-by tosses ${n} a biscuit. "For luck!"`)}
  else if(r<.76){S.need.joy=cl(S.need.joy+8);G.emit('spark',dogHead(),12,{size:.14,spread:.8,up:.6});G.emit('heart',dogHead(),2);G.toast(`Golden sparkles swirl around ${n}. Wish received.`)}
  else G.toast(pick(['The water ripples quietly. Wishes take their time.','The fountain keeps your secret.','A pigeon coos. That might be a yes.']))}
let splashT=-99;
function splashPrompt(){const s=season();return s==='summer'?`Let ${nm()} splash in the fountain`:s==='winter'?'Peek at the frozen fountain':`Let ${nm()} have a drink at the fountain`}
function splashStart(){if(!needDog())return;const s=season(),n=nm(),S=G.S;
  if(lastTime-splashT<40&&s==='summer'){G.toast(`${n} is still dripping. Give it a minute.`);return}
  const p=G.player,dx=p.x-PX,dz=p.z-PZ,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
  const rimX=PX+ux*3.75,rimZ=PZ+uz*3.75;if(dogFar(rimX,rimZ,14))G.setDog(rimX+ux,rimZ+uz);
  if(s!=='summer'){const a=begin({name:'drink',update:()=>{},cancel:()=>{G.dogFree();finish()}});G.camHold(V(PX+ux*5.4+uz*1.2,1.5,PZ+uz*5.4-ux*1.2),V(rimX,.6,rimZ));
    hudOpen({title:s==='winter'?'Frozen fountain':'Fountain break',cap:`${n} trots over to the rim…`,buttons:[]});
    G.dogScript({type:'goto',x:rimX,z:rimZ,speed:2.8,then:()=>{if(!live(a))return;const yaw=Math.atan2(PX-rimX,PZ-rimZ);let tt=0;
      G.dogScript({type:'drive',tick(dt,D,t){tt+=dt;D.spd=0;D.yaw+=angD(D.yaw,yaw)*Math.min(1,dt*6);t.bp=-.7;t.by=.36;t.l=[-.6,-.6,.1,.1];t.np=.6;t.hp=.5;t.wag=.9;t.tng=s==='winter'?(tt>1.5&&tt<2?1:0):1;return tt>3.2},
        then:()=>{if(!live(a))return;if(s==='winter'){S.need.joy=cl(S.need.joy+3);G.toast(`${n} gives the ice a suspicious lick. Brrr!`);G.moment('frozen-fountain',`The plaza fountain froze solid. ${n} licked the ice once and looked at you like it was your fault.`)}
          else{S.need.water=cl(S.need.water+15);S.need.joy=cl(S.need.joy+5);G.toast(`${n} laps up a long cool drink.`)}G.dogFree();finish()}});
      if(s!=='winter')for(let k=0;k<4;k++)later(.5+k*.6,()=>{if(live(a)){G.sfx('lap');G.emit('drop',V(rimX-ux*.4,.68,rimZ-uz*.4),3,{size:.07,spread:.3,up:.5})}});
      else later(1.6,()=>{if(live(a)){G.sfx('chime');G.emit('spark',V(rimX-ux*.5,.65,rimZ-uz*.5),5,{size:.1,spread:.3,up:.3})}})}});return}
  splashT=lastTime;const a=begin({name:'splash',phase:'in',t:0,w:1.7,ang:Math.atan2(uz,ux),update:splashUpd,cancel:()=>splashOut(a),ux,uz,hits:0});capEl.style.cursor='pointer';
  G.camHold(V(PX+ux*5.6,2.1,PZ+uz*5.6),V(PX,.55,PZ));
  hudOpen({title:'Splash time!',cap:`${n} eyes the water. Tail going.`,hint:'Click the water to splash back!',buttons:[{t:`Call ${n} out`,fn:()=>splashOut(a)}]});
  G.dogScript({type:'goto',x:rimX,z:rimZ,speed:3.2,then:()=>{if(!live(a))return;G.sfx('bark');
    hop(PX+ux*2.3,PZ+uz*2.3,.32,.6,.9,()=>{if(!live(a))return;G.sfx('splash');G.emit('drop',V(PX+ux*2.3,.7,PZ+uz*2.3),18,{size:.13,spread:1.2,up:1.6,g:-6});ring.position.set(PX+ux*2.3,.68,PZ+uz*2.3);ring.visible=true;ringT=0;
      a.phase='play';hudCap('SPLASH!');
      G.dogScript({type:'drive',tick(dt,D,t,time){a.ang+=a.w*dt/2.3;const R=2.3,tx=PX+Math.cos(a.ang)*R,tz=PZ+Math.sin(a.ang)*R;const vx=-Math.sin(a.ang)*Math.sign(a.w),vz=Math.cos(a.ang)*Math.sign(a.w);
        D.yaw=Math.atan2(vx,vz);D.spd=Math.abs(a.w)*1.0;D.steered=true;D.x=tx-Math.sin(D.yaw)*D.spd*dt;D.z=tz-Math.cos(D.yaw)*D.spd*dt;D.y=.3+Math.abs(Math.sin(time*6.5))*.16;
        t.tng=1;t.wag=1.4;t.wsp=18;t.ear=.6;return a.phase!=='play'},anim:null,then:()=>{}})},Math.atan2(-ux,-uz))}})}
function splashUpd(dt,time){const a=act;if(a.phase!=='play')return;a.t+=dt;
  a.e=(a.e||0)-dt;if(a.e<=0){a.e=.12;const d=G.dogPos();G.emit('drop',V(d.x,.72,d.z),2,{size:.1,spread:.8,up:1.2,g:-6,life:.7})}
  if(Math.random()<dt*1.5)G.sfx('splash');
  if(ptr.click){const c=ptr.click;ptr.click=null;const r=rayAt(c.x,c.y),w=planeHitY(r,.665);if(w&&Math.hypot(w.x-PX,w.z-PZ)<3){G.sfx('splash');G.emit('drop',w,14,{size:.12,spread:1,up:1.6,g:-6});ring.position.copy(w).y+=.02;ring.visible=true;ringT=0;
    a.hits++;a.w=-a.w*(1+Math.random()*.2);if(Math.random()<.5)G.sfx('bark');hudCap(pick([`${nm()} spins around to chase your splash!`,'Splash war!',`${nm()} snaps at the spray.`,'Direct hit! Tail goes into overdrive.']))}}
  if(a.t>11)splashOut(a)}
function splashOut(a){if(!live(a))return;if(a.phase==='out')return;if(a.phase==='in'){G.dogFree();finish();return}const S=G.S,n=nm();a.phase='out';hudCap(`${n} scrambles out over the rim…`);hudBtns([]);
  const p=G.player,ex=PX+a.ux*3.9,ez=PZ+a.uz*3.9,fx=p.x-a.ux*1.1,fz=p.z-a.uz*1.1;
  hop(ex,ez,0,.55,.8,()=>{if(!live(a))return;G.dogScript({type:'goto',x:fx,z:fz,speed:3.4,then:()=>{if(!live(a))return;G.camRelease();
    G.dogScript({type:'pose',x:fx,z:fz,yaw:faceP(fx,fz),pose:'shake',dur:1.3,then:()=>{
      S.need.joy=cl(S.need.joy+18);S.need.water=cl(S.need.water+20);S.need.energy=cl(S.need.energy-6);S.need.clean=cl(S.need.clean-5);
      const fs=S.fountain=S.fountain||{wishes:0,day:'',today:0,spots:[]};if(fs.sday!==today()){fs.sday=today();G.bond(2,'splashing')}
      G.moment('fountain-splash',`A hot summer day and ${n} leapt straight into the plaza fountain. Laps around the statue, then a shake that soaked you to the knees.`);
      G.toast(`${n} is soaked and absolutely delighted.`);G.dogFree();finish()}});
    for(let k=0;k<5;k++)later(.05+k*.22,()=>G.emit('drop',dogHead(),10,{size:.13,spread:1.2,up:1.3}));later(.3,()=>splat(16))}})},Math.atan2(a.ux,a.uz))}

/* ───────── Rosa's flower cart ───────── */
function floristSheet(){const S=G.S,n=nm();const body=openSheet("Rosa's flowers",`A bunch for home, or one tucked into ${n}'s collar. ${FLOWER_PRICE} coins each. You have ${G.coins()}.`);ROSA.wave=1.2;
  const draw=()=>{body.textContent='';const fl=S.flowers=S.flowers||{},acc=ensureAcc();
    el('p',fl.home&&FLOWERS[fl.home.k]?`At home: ${FLOWERS[fl.home.k].n.toLowerCase()} on the windowsill.`:'"Every home needs flowers, love."','plSay',body);
    for(const k in FLOWERS){const f=FLOWERS[k];el('h3',f.n,null,body);const row=el('div',null,'plRow',body);
      const b1=el('button',null,'plIt',row);b1.type='button';el('span',null,'sw',b1).style.background=hex(f.c);const t1=el('span',null,null,b1);t1.appendChild(document.createTextNode('A vase for home'));el('small',`${FLOWER_PRICE} coins · lasts about a week`,null,t1);
      b1.onclick=()=>{if(!G.spend(FLOWER_PRICE,'flowers'))return;fl.home={k,t:Date.now()};try{G.refreshHome()}catch(e){}G.sfx('chime');G.toast(`${f.n} wrapped in paper. They'll be on the windowsill at home.`);
        G.moment('first-flowers',`Bought ${f.n.toLowerCase()} from Rosa's cart for the windowsill. ${n} sniffed every single one.`);sniff(k);draw()};
      const b2=el('button',null,'plIt',row);b2.type='button';if(acc.flower===k)b2.classList.add('on');el('span',null,'sw',b2).style.background=hex(f.mid);const t2=el('span',null,null,b2);
      t2.appendChild(document.createTextNode(acc.flower===k?`On ${n}'s collar`:`One for ${n}'s collar`));el('small',acc.flower===k?'tap to take it out':`${FLOWER_PRICE} coins`,null,t2);
      b2.onclick=()=>{if(acc.flower===k){acc.flower=null;redress();draw();return}if(!G.spend(FLOWER_PRICE,'a flower'))return;acc.flower=k;redress();G.sfx('chime');G.emit('spark',dogHead(),5,{size:.14,spread:.4});
        G.toast(`Rosa tucks a ${f.one} into ${n}'s collar.`);G.moment('collar-flower',`Rosa tucked a ${f.one} into ${n}'s collar. ${n} walked differently for the rest of the day. Taller.`);sniff(k);draw()}}};
  draw()}
function sniff(k){if(G.dogBusy&&G.dogBusy())return;const p=loc(FC,0,1.2),n=nm();
  G.dogScript({type:'goto',x:p.x,z:p.z,speed:2.4,then:()=>{let tt=0;G.dogScript({type:'drive',tick(dt,D,t){tt+=dt;D.spd=0;D.yaw+=angD(D.yaw,FC.ry+PI)*Math.min(1,dt*6);t.np=-.3;t.hp=-.2;t.ear=.4;t.wag=1;return tt>1.6},
    anim:(rig,dt,time)=>{if(tt>1.1&&tt<1.35)rig.head.rotation.x+=.6},then:()=>{G.emit('spark',dogHead(),4,{size:.1,spread:.4});G.sfx('bark');if(Math.random()<.7)G.toast(`${n} sniffs the ${FLOWERS[k].n.toLowerCase()}… ah-CHOO!`);G.dogFree()}})}})}

/* ───────── Photo booth ───────── */
const POSES={pretty:{n:'Sit pretty',hand:[.45,1.32,-.05],sh:[.85,.85,.7],fingers:1},silly:{n:'Silly face',hand:[.06,1.62,-.52],sh:[.8,1.5,-.35],fingers:1},hug:{n:'Big hug',hand:[.2,1.02,-.32],sh:[.82,1.0,.55],fingers:0}};
const armG=new T.Group();{const sl=new T.Mesh(new T.CylinderGeometry(.07,.075,1,10),M(0xd8634f));sl.rotation.x=PI/2;sl.position.z=.5;armG.add(sl);armG.userData.sl=sl;
  const hand=new T.Group();armG.add(hand);armG.userData.hand=hand;ball(.065,M(0xf0c6a8),0,0,0,hand);const fg=new T.Group();hand.add(fg);armG.userData.fg=fg;
  for(const s of[-1,1]){const f=bx(.024,.1,.024,M(0xf0c6a8),s*.022,.08,0,fg);f.rotation.z=-s*.18}}
armG.visible=false;BOOTH.add(armG);armG.traverse(o=>o.castShadow=false);
function setArm(po){const sh=V(...po.sh),hd=V(...po.hand),len=sh.distanceTo(hd);armG.position.copy(sh);armG.lookAt(BOOTH.localToWorld(hd.clone()));
  const sl=armG.userData.sl;sl.scale.set(1,len,1);sl.position.z=len/2;const h=armG.userData.hand;h.position.set(0,0,len);h.rotation.set(0,0,0);armG.userData.fg.visible=!!po.fingers;armG.visible=true}
function boothSheet(){const S=G.S,ph=S.photos||[];let bd='garden',pose='pretty';
  const body=openSheet('Photo booth',`${PHOTO_PRICE} coins for a framed watercolor print of you and ${nm()}. You have ${G.coins()}.`);
  const mkRow=(label,obj,get,set)=>{el('h3',label,null,body);const row=el('div',null,'plRow',body);for(const k in obj){const b=el('button',obj[k].n,'plIt',row);b.type='button';if(get()===k)b.classList.add('on');
    b.onclick=()=>{set(k);[...row.children].forEach(c=>c.classList.remove('on'));b.classList.add('on');if(obj===BACKDROPS){backdrop.material.map=bdTex[k];backdrop.material.needsUpdate=true}}}};
  mkRow('Backdrop',BACKDROPS,()=>bd,v=>bd=v);mkRow('Pose',POSES,()=>pose,v=>pose=v);
  const foot=el('div',null,'plFoot',body);btn(`Album (${ph.length}/${MAX_PHOTOS})`,'plBtn',foot,()=>album());
  btn(`Snap! · ${PHOTO_PRICE} coins`,'plBtn coral',foot,()=>{if(!needDog())return;if(!G.spend(PHOTO_PRICE,'a photo'))return;closeSheet(true);boothRun(bd,pose)});
  backdrop.material.map=bdTex[bd];backdrop.material.needsUpdate=true}
function album(sel){const S=G.S,ph=S.photos||[];const body=openSheet('Your album',ph.length?`${ph.length} of ${MAX_PHOTOS} prints. The newest three are on the shelf at home.`:'No photos yet. The booth is right there…');
  if(sel!=null&&ph[sel]){const p=ph[sel];const im=el('img',null,null,body);im.src=p.src;im.alt=p.cap||'Photo';el('p',p.cap||'','plSay',body);const f=el('div',null,'plFoot',body);
    btn('Back','plBtn',f,()=>album());const del=btn('Let it go','plBtn',f,()=>{if(del.dataset.sure){ph.splice(sel,1);try{G.refreshHome()}catch(e){}album()}else{del.dataset.sure=1;del.textContent='Sure? It can\'t be undone'}});return}
  const g=el('div',null,'plGrid',body);ph.slice().reverse().forEach((p,i)=>{const b=el('button',null,null,g);b.type='button';const im=el('img',null,null,b);im.src=p.src;im.alt=p.cap||'Photo';b.onclick=()=>album(ph.length-1-i)})}
function boothRun(bd,pose){const a=begin({name:'booth',bd,pose,phase:'walk',update:boothUpd,cancel:()=>boothEnd(a,true)});const po=POSES[pose];
  backdrop.material.map=bdTex[bd];backdrop.material.needsUpdate=true;
  const camP=BOOTH.localToWorld(V(0,1.2,1.4)),look=BOOTH.localToWorld(V(0,1.08,-.35));G.camHold(camP,look);
  hudOpen({title:'Say cheese!',cap:`${nm()} hops onto the bench…`,buttons:[{t:'Cancel',fn:()=>boothEnd(a,true)}]});
  const front=BOOTH.localToWorld(V(0,0,1.25)),seat=BOOTH.localToWorld(V(0,0,-.38));if(dogFar(front.x,front.z,14))G.setDog(front.x+BO.ry*0,front.z+1);
  G.dogScript({type:'goto',x:front.x,z:front.z,speed:2.6,then:()=>{if(!live(a))return;hop(seat.x,seat.z,.48,.5,.5,()=>{if(!live(a))return;a.phase='count';a.t=0;setArm(po);
    a.hold=dogHold({x:seat.x,z:seat.z,y:.48,yaw:BO.ry,pose:(t,time)=>{SIT(t);t.ear=.5;t.wag=1.1;t.wsp=14;if(pose==='silly'){t.tng=1;t.eye=.8}if(pose==='hug')t.eye=.4},
      anim:(rig,dt,time)=>{if(pose==='silly')rig.head.rotation.z+=.42;else if(a.t>1&&a.t<2)rig.head.rotation.z+=Math.sin((a.t-1)*PI)*.35}})},BO.ry)}})}
function boothUpd(dt,time){const a=act;if(a.phase!=='count')return;a.t+=dt;const n=3-Math.floor(a.t/.85);
  if(n>0){if(a.shown!==n){a.shown=n;hudCap(String(n),true);G.sfx('chime')}}
  else if(!a.snapped){a.snapped=1;hudCap('',false);snap(src=>{flash();G.sfx('whoosh');if(!live(a))return;
    if(!src){hudCap('The booth whirs… and jams. Pip will fix it. (Coins back.)');G.earn(PHOTO_PRICE,'booth refund');later(1.5,()=>boothEnd(a,true));return}
    const S=G.S,d=new Date(),cap=`${nm()} & me · ${d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
    composePhoto(src,cap,url=>{if(!url){boothEnd(a,true);return}S.photos=S.photos||[];S.photos.push({src:url,t:Date.now(),cap,bd:a.bd});while(S.photos.length>MAX_PHOTOS)S.photos.shift();
      try{G.refreshHome()}catch(e){}G.moment('first-photo',`Squeezed into the plaza photo booth with ${nm()}. The print came out a little smudgy and absolutely perfect.`);G.bond(1,'photo');
      later(.6,()=>{if(!live(a))return;boothEnd(a,false);const body=openSheet('Snap!',cap);const im=el('img',null,null,body);im.src=url;im.alt=cap;
        el('p',`Saved to your album (${S.photos.length} of ${MAX_PHOTOS}). The newest ones stand on the shelf at home.`,'plSub',body);
        const f=el('div',null,'plFoot',body);btn('Album','plBtn',f,()=>album());btn('Lovely','plBtn pri',f,()=>closeSheet())})})})}}
function snap(cb){requestAnimationFrame(()=>{let src=null;try{const c=document.getElementById('c')||document.querySelector('canvas');src=c.toDataURL('image/jpeg',.9)}catch(e){src=null}cb(src)})}
function composePhoto(src,cap,cb){const img=new Image();img.onload=()=>{try{const W=300,Hh=264,c=document.createElement('canvas');c.width=W;c.height=Hh;const x=c.getContext('2d');
    x.fillStyle='#f8f1e3';x.fillRect(0,0,W,Hh);const r=H.rng(Date.now()%9973);
    let sh=img.height*.62,sw=sh*4/3;if(sw>img.width*.95){sw=img.width*.95;sh=sw*.75}const sx=(img.width-sw)/2,sy=(img.height-sh)/2-img.height*.04;
    x.save();x.beginPath();x.rect(16,16,268,201);x.clip();x.filter='saturate(.85) contrast(.95)';x.drawImage(img,sx,sy,sw,sh,16,16,268,201);x.filter='none';
    x.globalCompositeOperation='multiply';x.fillStyle='rgba(255,236,214,.35)';x.fillRect(16,16,268,201);x.globalCompositeOperation='source-over';
    for(let i=0;i<90;i++){x.fillStyle=`rgba(248,241,227,${.25+r()*.5})`;const e=(r()*4)|0,t=r(),px=e<2?16+t*268:(e===2?16:284),py=e<2?(e?217:16):16+t*201;x.beginPath();x.arc(px+(r()-.5)*6,py+(r()-.5)*6,3+r()*9,0,TAU);x.fill()}
    for(let i=0;i<900;i++){x.fillStyle=`rgba(120,90,60,${r()*.05})`;x.fillRect(r()*W,r()*Hh,1.5,1.5)}x.restore();
    x.fillStyle='#3a3140';x.font='700 26px Caveat, cursive';x.textAlign='center';x.fillText(cap,W/2,247);
    cb(c.toDataURL('image/jpeg',.72))}catch(e){console.error(e);cb(null)}};img.onerror=()=>cb(null);img.src=src}
function boothEnd(a,cancel){if(!live(a))return;armG.visible=false;const d=G.dogPos();G.dogFree();if(d.y>.2){const f=BOOTH.localToWorld(V(0,0,1.1));G.setDog(f.x,f.z)}if(cancel&&sheet)closeSheet(true);finish()}

/* ───────── agility ───────── */
function agility(){const S=G.S;if(S.need.energy<15){G.toast(`${nm()} is too tired for the course. Maybe after a nap.`);return}
  const runs=S.agilityRuns||0,lv=G.level();
  const target=Math.max(11,24*(1.15-.06*lv-.25*Math.min(runs,10)/10)+(Math.random()-.5)*1.6);
  setBusy(60);G.toast('Ready… set…');
  G.dogScript({type:'goto',x:START.x,z:START.z,speed:3,then:()=>{G.sfx('bark');G.toast('Go!');
    G.dogScript({type:'course',points:COURSE,speed:COURSE_LEN/target,then:t=>{
      t=+t>0?+t:target;const prev=S.agilityBest,best=!prev||t<prev;S.agilityRuns=runs+1;if(best)S.agilityBest=Math.round(t*100)/100;
      S.need.energy=cl(S.need.energy-8);S.need.joy=cl(S.need.joy+10);G.bond(2,'agility');G.sfx('chime');G.emit('spark',dogHead(),8,{size:.18,spread:.7,up:.8});
      G.toast(best&&prev?`${t.toFixed(1)} s, a new best!`:prev?`${t.toFixed(1)} s. Best is ${prev.toFixed(1)} s.`:`${t.toFixed(1)} s! Not bad for a first try.`);
      G.moment('first-agility',`${nm()}'s first run on the agility course: ${t.toFixed(1)} seconds, tail going the whole way round.`);
      if(t<20)G.moment('agility-20',`${nm()} ran the agility course in ${t.toFixed(1)} seconds. You cheered loud enough to scare the pigeons.`);
      drawBoard();const e=COURSE[COURSE.length-1];
      G.dogScript({type:'pose',x:e.x,z:e.z,yaw:faceP(e.x,e.z),pose:'happy',dur:1.6,then:()=>{G.dogFree();setBusy(0)}})}})}})}

/* ───────── interaction ───────── */
const ACT={groom:groomSheet,boutique:()=>boutique(false),cafe:cafeSheet,fountain:fountainStart,splash:splashStart,florist:floristSheet,photo:boothSheet,agility};
const NEEDS_DOG={groom:1,cafe:0,splash:1,photo:0,agility:1};
function interact(id){const ov=window.VENUE_OVERRIDES&&window.VENUE_OVERRIDES[id];const f=ov||ACT[id];if(!f||sheet||act||!G.S)return;
  if(NEEDS_DOG[id]&&(busy()||(G.dogBusy&&G.dogBusy()))){G.toast(`${nm()} is busy right now.`);return}
  try{f()}catch(e){console.error(e);if(act)finish()}}
G.onPick((ray,e)=>{if(act||sheet||!G.S)return false;const h=ray.intersectObjects(picks,false)[0];if(!h)return false;const p=G.player;
  if(Math.hypot(h.point.x-p.x,h.point.z-p.z)>7)return false;const d=h.object.userData.pick;
  if(d.kind==='item')onPickDisplay(d);else if(d.kind==='cafe')interact('cafe');else if(d.kind==='florist')interact('florist');else if(d.kind==='photo')interact('photo');return true});

const places=[
  {id:'groom',name:'Suds & Bubbles',x:-34,z:-54,r:3,prompt:()=>`Bath time for ${nm()} at Suds & Bubbles`},
  {id:'boutique',name:'Wag & Co.',x:-24,z:-54.6,r:3,prompt:()=>`Browse Wag & Co. for ${nm()}`},
  {id:'cafe',name:'Corner Café',x:CART.x,z:CART.z+1.9,r:2.6,prompt:'Order at the Corner Café cart'},
  {id:'fountain',name:'Fountain plaza',x:PX,z:PZ+5.2,r:3.5,prompt:'Toss a coin in the fountain'},
  {id:'splash',name:'Fountain',noLabel:true,x:PX,z:PZ-5.2,r:3.5,prompt:splashPrompt},
  {id:'florist',name:"Rosa's flowers",x:loc(FC,0,1.5).x,z:loc(FC,0,1.5).z,r:2.4,prompt:"Buy flowers at Rosa's cart"},
  {id:'photo',name:'Photo booth',x:loc(BO,0,1.6).x,z:loc(BO,0,1.6).z,r:2.4,prompt:()=>`Photo booth with ${nm()} · ${PHOTO_PRICE} coins`},
  {id:'agility',name:'Agility yard',x:-55.5,z:21,r:3.5,prompt:()=>`Run the agility course with ${nm()}`}];

let slowT=0;
function update(dt,time){lastTime=time;dt=Math.min(dt,.1);
  for(let i=timers.length-1;i>=0;i--){const tm=timers[i];if((tm.t-=dt)<=0){timers.splice(i,1);try{tm.fn()}catch(e){console.error(e)}}}
  if(boardDirty&&G.S){boardDirty=false;drawBoard();try{drawCoins()}catch(e){}}
  if((slowT-=dt)<=0){slowT=2;const s=season();if(s!==menuSeason){menuSeason=s;drawMenu()}if(isFluffy()!==wasFluffy)redress();if(creamT>0&&(creamT-=2)<=0&&cream){cream.parent&&cream.parent.remove(cream);cream=null}}
  ripple.rotation=time*.12;
  for(let i=0;i<NDR;i++){const a=i*2.399,t=(time*.8+(i*.37)%1)%1;let r,y;
    if(i<16){r=.08+1.15*t;y=2.85+1.2*t-2.35*t*t}else{r=1.45+1.1*t;y=1.7+.5*t-1.6*t*t}
    dmy.position.set(PX+Math.cos(a)*r,y,PZ+Math.sin(a)*r);dmy.scale.setScalar(i<16?.06:.05);dmy.updateMatrix();drops.setMatrixAt(i,dmy.matrix)}
  drops.instanceMatrix.needsUpdate=true;
  for(let k=0;k<3;k++)lightMats[k].color.copy(lightBase[k]).multiplyScalar(.72+.28*Math.sin(time*(1.3+k*.7)+k*2.1));
  for(const b of bubbles){const t=(time*.25+b.userData.ph)%1;b.position.set(TUB.x+Math.sin(time*1.7+b.userData.ph*9)*.5,.7+t*2.6,TUB.z+Math.cos(time*1.3+b.userData.ph*7)*.3);b.scale.setScalar((.08+b.userData.ph*.12)*(1-t*.3))}
  for(const q of puffs){if(q.t>=1.6){q.m.visible=false;continue}q.t+=dt;q.m.position.addScaledVector(q.v,dt);q.m.position.x+=Math.sin(time*5+q.s*90)*dt*.1;q.m.scale.setScalar(q.s*(1+q.t*.3));if(q.t>=1.6)q.m.visible=false}
  if(ring.visible){ringT+=dt;ring.scale.setScalar(.15+ringT*.9);ring.material.opacity=Math.max(0,.8-ringT);if(ringT>.9)ring.visible=false}
  if(rainbow.visible){rainbowT-=dt;rainbow.children.forEach(m=>m.material.opacity=clamp(Math.min(rainbowT,10-rainbowT),0,1)*.5);if(rainbowT<=0)rainbow.visible=false}
  if(button.visible&&(buttonT-=dt)<=0)button.visible=false;
  if(act&&act.update)try{act.update(dt,time)}catch(e){console.error(e);try{act.cancel?act.cancel():finish()}catch(_){finish()}}
  const p=G.player;
  for(const n of npcs){if(Math.abs(n.g.position.x-p.x)>40||Math.abs(n.g.position.z-p.z)>40)continue;npcIdle(n,dt,time);npcLook(n,dt,p.x,p.z,7);
    if(n.busy>0){n.busy-=dt;n.head.rotation.y=-.9;n.arms[0].rotation.x=-1+Math.sin(time*6)*.2;if(Math.random()<dt*4)G.emit('dust',V(CART.x-.42,1.45,CART.z-.1),1,{size:.12,spread:.2,up:.4,g:.1,life:1})}else n.arms[0].rotation.x*=.9;
    if(!act&&!n.greeted&&Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z)<4.5){n.greeted=1;n.wave=1.3}if(n.greeted&&Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z)>9)n.greeted=0}
  if(act&&act.name==='groom'&&act.phase==='shake'&&PIP)PIP.arms.forEach((a2,i)=>a2.rotation.z=(i?1:-1)*(2.2+Math.sin(time*12)*.2));
  try{folkUpd(dt,time)}catch(e){console.error(e)}
  const d=G.dogPos?G.dogPos():null;
  for(const pg of pigeons){const o=pg.g.position;
    if(pg.st===0){pg.hd-=dt;if(pg.hd<=0){pg.hd=.6+Math.random()*2.2;pg.tx=pg.hx+(Math.random()-.5)*.8;pg.tz=pg.hz+(Math.random()-.5)*.8;pg.hop=0;pg.g.rotation.y=Math.atan2(pg.tx-o.x,pg.tz-o.z)}
      if(pg.hop<1){pg.hop=Math.min(1,pg.hop+dt*3);o.x+=(pg.tx-o.x)*Math.min(1,dt*7);o.z+=(pg.tz-o.z)*Math.min(1,dt*7);o.y=G0+Math.sin(pg.hop*PI)*.12;pg.g.rotation.x=0}
      else pg.g.rotation.x=Math.max(0,Math.sin(time*5+pg.ph))*.4;
      if(d&&(d.x-o.x)**2+(d.z-o.z)**2<10){let dx=o.x-d.x,dz=o.z-d.z;const l=Math.hypot(dx,dz)||1;pg.vx=dx/l*4.5;pg.vz=dz/l*4.5;pg.vy=3.5;pg.st=1;pg.t=0;pg.g.rotation.set(0,Math.atan2(pg.vx,pg.vz),0);
        if(time-lastWhoosh>2){lastWhoosh=time;G.sfx('whoosh')}}}
    else if(pg.st===1){pg.t+=dt;o.x+=pg.vx*dt;o.z+=pg.vz*dt;pg.vy=Math.max(.3,pg.vy-dt*2.5);o.y+=pg.vy*dt;pg.g.scale.y=1+Math.sin(time*40)*.18;
      if(pg.t>2.2){let best=null,bd=-1;for(let k=0;k<5;k++){const a=Math.random()*TAU,R=5+Math.random()*6,x=PX+Math.cos(a)*R,z=PZ+Math.sin(a)*R,dd=d?(d.x-x)**2+(d.z-z)**2:99;if(dd>bd){bd=dd;best=[x,z]}}
        pg.hx=pg.tx=best[0];pg.hz=pg.tz=best[1];pg.fx=o.x;pg.fy=o.y;pg.fz=o.z;pg.st=2;pg.t=0}}
    else if(pg.st===3){pg.t+=dt/1.8;const k=Math.min(1,pg.t),e=k*k*(3-2*k);o.x=pg.fx+(pg.tx-pg.fx)*e;o.z=pg.fz+(pg.tz-pg.fz)*e;o.y=pg.fy+(G0-pg.fy)*e+Math.sin(k*PI)*1.4;
      pg.g.rotation.y=Math.atan2(pg.tx-pg.fx,pg.tz-pg.fz);pg.g.scale.y=k<.92?1+Math.sin(time*36)*.15:1;
      if(k>=1){button.position.set(o.x+.15,.08,o.z);button.visible=true;buttonT=25;G.emit('spark',button.position,4,{size:.1,spread:.3,up:.3});G.sfx('chime');
        G.toast('The pigeon drops a shiny blue button at your feet, coos, and leaves.');G.moment('pigeon-button','After a wish at the fountain, a pigeon brought you a shiny blue button. You kept it.');
        pg.vx=(Math.random()-.5)*6;pg.vz=(Math.random()-.5)*6;pg.vy=3;pg.st=1;pg.t=0}}
    else{pg.t+=dt/3;const k=Math.min(1,pg.t),e=k*k*(3-2*k);o.x=pg.fx+(pg.hx-pg.fx)*e;o.z=pg.fz+(pg.hz-pg.fz)*e;o.y=pg.fy+(G0-pg.fy)*e+Math.sin(k*PI)*.6;
      pg.g.rotation.y=Math.atan2(pg.hx-pg.fx,pg.hz-pg.fz);pg.g.scale.y=k<.9?1+Math.sin(time*36)*.15:1;if(k>=1){pg.st=0;pg.g.scale.y=1;pg.hd=1}}}}

const api={boxes,circles,buildings,places,update,interact,dressDog,needsDress:false,closeSheet,openSheet};
return api;
};
})();
