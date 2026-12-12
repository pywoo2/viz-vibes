/* venue_stage.js — block (4,2) centred x=69 z=-23: "Bandstand Square".
   1) Talent show: raised bandstand, instanced crowd, host NPC. Rhythm mini-game (arrow keys / Space / buttons),
      the dog performs sit / spin / beg / roll / jump and a closing bow. Crowd throws coins. Pays 2–20, 4 paid shows a day.
   2) "Paws & Post" kiosk: paper route (dog carries papers to marked doorsteps) and a neighbour dog-walking job.
   Save keys: S.stage {day,shows,best,total}, S.post {day,routes,walks,earned,doneRoutes,doneWalks}. */
(function(){
'use strict';
if(!window.VENUE_MODULES)window.VENUE_MODULES=[];
window.VENUE_MODULES.push({name:'stage',build(scene,H,G){
const T=THREE,PI=Math.PI,TAU=PI*2,G0=.08,CX=69,CZ=-23;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const angDiff=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d};
const today=()=>(G.S&&G.S.lastDay)||new Date().toDateString();
const nm=()=>(G.S&&G.S.name)||'your pup';
const rr=H.rng(424242);
const boxes=[],circles=[],places=[];
const solid=(minX,maxX,minZ,maxZ,h)=>boxes.push({minX,maxX,minZ,maxZ,h});
const BX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,14),SPH=H.SPH,ICO=H.ICO;
const M=c=>H.toon({color:c});
const MC={};const MM=c=>MC[c]||(MC[c]=M(c));
const bx=(w,h,d,m,x,y,z,p)=>{const o=H.mk(BX,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.set(w,h,d);return o};
const cy=(r,h,m,x,y,z,p,g)=>{const o=H.mk(g||CYL,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.set(r,h,r);return o};
const ball=(r,m,x,y,z,p,g)=>{const o=H.mk(g||SPH,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.setScalar(r);return o};
function textTex(w,h,draw){const t=H.canvasTex(w,h,draw);
  try{if(document.fonts&&document.fonts.load)document.fonts.load('700 40px Caveat').then(()=>{const c=t.image.getContext('2d');c.clearRect(0,0,w,h);draw(c,w,h);t.needsUpdate=true}).catch(()=>{})}catch(e){}return t}
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
/* merge all static meshes under root into one mesh per material (few draw calls) */
function bake(root){root.updateMatrixWorld(true);const by=new Map(),kill=[];
  root.traverse(o=>{if(!o.isMesh||o.userData.keep)return;let p=o.parent;while(p&&p!==root){if(p.userData.keep)return;p=p.parent}if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(o);kill.push(o)});
  const out=new T.Group();
  by.forEach((list,mat)=>{let n=0;const geos=list.map(m=>{const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());g.applyMatrix4(m.matrixWorld);n+=g.attributes.position.count;return g});
    const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
    for(const g of geos){P.set(g.attributes.position.array,o*3);if(g.attributes.normal)N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
    const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(P,3));bg.setAttribute('normal',new T.BufferAttribute(N,3));bg.setAttribute('uv',new T.BufferAttribute(U,2));bg.computeBoundingSphere();
    const mesh=new T.Mesh(bg,mat);mesh.castShadow=mesh.receiveShadow=true;out.add(mesh)});
  kill.forEach(o=>o.parent&&o.parent.remove(o));return out}

/* ---------- toon NPC (animated, not baked) ---------- */
function bakeLocal(g){const by=new Map();for(const o of g.children.slice())if(o.isMesh){o.updateMatrix();if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(o)}
  by.forEach(list=>{if(list.length<2)return;let n=0;const geos=list.map(m=>{const q=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());q.applyMatrix4(m.matrix);n+=q.attributes.position.count;return q});
    const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;for(const q of geos){P.set(q.attributes.position.array,o*3);N.set(q.attributes.normal.array,o*3);if(q.attributes.uv)U.set(q.attributes.uv.array,o*2);o+=q.attributes.position.count;q.dispose()}
    const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(P,3));bg.setAttribute('normal',new T.BufferAttribute(N,3));bg.setAttribute('uv',new T.BufferAttribute(U,2));bg.computeBoundingSphere();
    const mesh=new T.Mesh(bg,list[0].material);mesh.castShadow=mesh.receiveShadow=true;list.forEach(m=>g.remove(m));g.add(mesh)})}
function makeNPC(o){const g=new T.Group();g.position.set(o.x,G0,o.z);g.rotation.y=o.yaw||0;
  const skin=MM(o.skin||0xe8b896),shirt=MM(o.shirt),pants=MM(o.pants||0x4a4458);
  for(const s of[-1,1]){const l=cy(.085,.78,pants,s*.11,.39,0,g);l.scale.set(.085,.78,.085);ball(.1,0x3a3140,s*.11,.04,.05,g).scale.set(.09,.06,.14)}
  const torso=new T.Group();torso.position.y=.78;g.add(torso);
  const body=cy(1,1,shirt,0,.34,0,torso,new T.CylinderGeometry(.21,.27,1,12));body.scale.set(1,.7,1);
  if(o.apron)bx(.36,.5,.04,o.apron,0,.28,.24,torso);
  const head=new T.Group();head.position.y=.92;torso.add(head);
  ball(.2,skin,0,0,0,head);ball(.045,skin,0,-.01,.2,head);
  for(const s of[-1,1])ball(.024,0x241c1e,s*.075,.04,.17,head);
  for(const s of[-1,1])ball(.04,0xe99a8a,s*.12,-.04,.14,head).scale.set(.04,.025,.02);
  if(o.hair)ball(.205,o.hair,0,.05,-.03,head).scale.set(.205,.17,.2);
  if(o.hat==='top'){cy(.17,.32,o.hatC||0x3a3140,0,.3,0,head);cy(.27,.03,o.hatC||0x3a3140,0,.15,0,head);cy(.172,.06,0xd8634f,0,.18,0,head)}
  if(o.hat==='cap'){ball(.21,o.hatC||0x3f7e8a,0,.08,0,head).scale.set(.21,.12,.21);bx(.2,.025,.16,o.hatC||0x3f7e8a,0,.07,.2,head)}
  if(o.bow){for(const s of[-1,1]){const w=H.mk(new T.ConeGeometry(1,1,4),MM(o.bow),s*.05,.6,.24,torso);w.scale.set(.05,.08,.03);w.rotation.z=s*PI/2}}
  const arms=[];for(const s of[-1,1]){const a=new T.Group();a.position.set(s*.26,.6,0);torso.add(a);cy(.06,.56,shirt,0,-.26,0,a);ball(.065,skin,0,-.56,0,a);a.rotation.z=s*.12;arms.push(a)}
  [g,torso,head,...arms].forEach(bakeLocal);
  (o.parent||scene).add(g);
  const npc={g,torso,head,arms,ph:rr()*9,wave:0,yaw0:o.yaw||0,cheer:0,
    update(dt,time){const p=G.player,dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.hypot(dx,dz);
      torso.scale.y=1+Math.sin(time*1.6+npc.ph)*.012;
      let ly=Math.sin(time*.4+npc.ph)*.35;if(d<9){ly=clamp(angDiff(g.rotation.y,Math.atan2(dx,dz)),-1.1,1.1)}
      head.rotation.y=lerp(head.rotation.y,ly,1-Math.exp(-dt*4));head.rotation.z=Math.sin(time*.7+npc.ph)*.05;
      npc.wave=Math.max(0,npc.wave-dt);const w=npc.wave>0?1:0,c=npc.cheer;
      arms[1].rotation.z=lerp(arms[1].rotation.z,w?-2.5+Math.sin(time*9)*.35:-.12-c*2.2,1-Math.exp(-dt*8));
      arms[0].rotation.z=lerp(arms[0].rotation.z,c?2.3+Math.sin(time*11)*.3:.12+Math.sin(time*1.3+npc.ph)*.04,1-Math.exp(-dt*8));
      if(o.gesture&&!w&&!c)arms[1].rotation.x=Math.sin(time*2.2+npc.ph)*.25;
      g.position.y=G0+(c?Math.abs(Math.sin(time*7))*.12:0)}};
  return npc}

/* ════════════════ BANDSTAND ════════════════ */
const SX=74,SZ=-23,SR=4.4,SH=.9,SF=SR*Math.cos(PI/8); // octagon; flat-face half width SF
const stat=new T.Group();
const mWhite=M(0xf6efe2),mCoral=M(0xd8634f),mTeal=M(0x3f7e8a),mGold=H.toon({color:0xf3c95a,emissive:0x3a2a08}),mWood=M(0x9a6b47),mWood2=M(0xb98a5e),mInk=M(0x3a3140),mLeaf=M(0x6f9a55),mLeaf2=M(0x88ad62),mPot=M(0xc4704a),mStone=M(0xd9cdb8);
mLeaf.userData.season=mLeaf2.userData.season='leaf';
{const oct=new T.CylinderGeometry(1,1,1,8);
  const base=H.mk(oct,mWhite,SX,SH/2,SZ,stat);base.scale.set(SR,SH,SR);base.rotation.y=PI/8;
  const deck=H.mk(oct,mWood2,SX,SH+.03,SZ,stat);deck.scale.set(SR-.05,.06,SR-.05);deck.rotation.y=PI/8;
  const skirt=H.mk(oct,mTeal,SX,.18,SZ,stat);skirt.scale.set(SR+.04,.2,SR+.04);skirt.rotation.y=PI/8;
  // steps on the audience side
  bx(2.6,.45,.9,mWood,SX-SF-.45,.225,SZ,stat);bx(2.6,.06,.92,mCoral,SX-SF-.45,.47,SZ,stat);
  // posts + rail (gap at front)
  for(let i=0;i<8;i++){const a=(i+.5)/8*TAU,x=SX+Math.cos(a)*(SR-.25),z=SZ+Math.sin(a)*(SR-.25);cy(.1,2.6,mWhite,x,SH+1.3,z,stat);ball(.15,mGold,x,SH+2.62,z,stat)}
  for(let i=0;i<8;i++){const a0=(i+.5)/8*TAU,a1=(i+1.5)/8*TAU,am=(a0+a1)/2;if(Math.abs(angDiff(am,PI))<.5)continue;
    const r=(SR-.25)*Math.cos(PI/8),len=2*(SR-.25)*Math.sin(PI/8);const x=SX+Math.cos(am)*r,z=SZ+Math.sin(am)*r;
    const rail=bx(len,.08,.08,mWhite,x,SH+.75,z,stat);rail.rotation.y=-am+PI/2;const low=bx(len,.05,.05,mWhite,x,SH+.35,z,stat);low.rotation.y=-am+PI/2}
  const roof=H.mk(new T.ConeGeometry(1,1,8),mCoral,SX,SH+3.45,SZ,stat);roof.scale.set(SR+.6,1.5,SR+.6);roof.rotation.y=PI/8;
  const eave=H.mk(oct,mWhite,SX,SH+2.68,SZ,stat);eave.scale.set(SR+.3,.16,SR+.3);eave.rotation.y=PI/8;
  ball(.28,mGold,SX,SH+4.3,SZ,stat);cy(.03,.5,mInk,SX,SH+4.6,SZ,stat);
  // little flag on top
  const fl=H.mk(new T.ConeGeometry(1,1,3),mTeal,SX+.18,SH+4.75,SZ,stat);fl.scale.set(.1,.36,.02);fl.rotation.z=-PI/2;
  // backdrop panel (behind dog) — a painted canvas curtain
  const cur=bx(4.6,2.3,.08,H.toon({map:textTex(512,256,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#b8423a');gr.addColorStop(1,'#8d2f2a');c.fillStyle=gr;c.fillRect(0,0,w,h);
    c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=6;for(let x=20;x<w;x+=40){c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x+8,h/2,x,h);c.stroke()}
    c.fillStyle='#f3c95a';c.beginPath();for(let i=0;i<10;i++){const a=-PI/2+i*PI/5,r=i%2?18:42;c.lineTo(w/2+Math.cos(a)*r,h/2+Math.sin(a)*r)}c.fill()})}),SX+SF-.5,SH+1.2,SZ,stat);
  cur.rotation.y=PI/2;
}
// banner over the steps — seasonal title
let bannerDraw=null;const bannerTex=textTex(512,128,(c,w,h)=>bannerDraw&&bannerDraw(c,w,h));
const BANNER={spring:'Spring Showcase',summer:'Summer Revue',autumn:'Harvest Hoedown',winter:'Winter Revue'};
let bannerSeason='';
function drawBanner(season){bannerSeason=season;bannerDraw=(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#f6efe2';rrect(c,4,8,w-8,h-16,22);c.fill();c.strokeStyle='#d8634f';c.lineWidth=6;rrect(c,10,14,w-20,h-28,18);c.stroke();
  c.fillStyle='#3a3140';c.textAlign='center';c.textBaseline='middle';const tx=BANNER[season]||'Talent Show';let fs=70;do{c.font=`700 ${fs}px Caveat, cursive`;fs-=2}while(fs>30&&c.measureText(tx).width>w-60);c.fillText(tx,w/2,h/2+4)};
  const c=bannerTex.image.getContext('2d');bannerDraw(c,512,128);bannerTex.needsUpdate=true}
drawBanner('summer');
{const b=H.mk(new T.PlaneGeometry(1,1),H.toon({map:bannerTex,transparent:true,side:T.DoubleSide}),SX-SF-.02,SH+3.0,SZ,stat);b.scale.set(3.6,.9,1);b.rotation.y=-PI/2;b.userData.keep=1;b.castShadow=false}
solid(SX-SF-.9,SX+SF,SZ-SF,SZ+SF,SH);
/* bunting along the eaves: instanced triangles */
{const pal=[0xd8634f,0xf3c95a,0x3f7e8a,0xf6efe2,0xb39ad6];const n=8*7;const im=new T.InstancedMesh(new T.ConeGeometry(1,1,3),H.toon({color:0xffffff}),n);const d=new T.Object3D();let k=0;
  for(let i=0;i<8;i++){const a0=i/8*TAU,a1=(i+1)/8*TAU,R=SR+.32;const x0=SX+Math.cos(a0)*R,z0=SZ+Math.sin(a0)*R,x1=SX+Math.cos(a1)*R,z1=SZ+Math.sin(a1)*R;
    for(let j=0;j<7;j++){const s=(j+.5)/7;d.position.set(lerp(x0,x1,s),SH+2.45-Math.sin(s*PI)*.18,lerp(z0,z1,s));d.rotation.set(PI,-(a0+a1)/2+PI/2,0);d.scale.set(.14,.3,.02);d.updateMatrix();im.setMatrixAt(k,d.matrix);im.setColorAt(k,new T.Color(pal[k%pal.length]));k++}}
  im.instanceColor.needsUpdate=true;scene.add(im)}
/* planters + lamps on the square */
function planter(x,z,s){cy(.32*s,.5*s,mPot,x,G0+.25*s,z,stat,new T.CylinderGeometry(1,.75,1,12));ball(.42*s,mLeaf,x,G0+.72*s,z,stat,ICO);ball(.28*s,mLeaf2,x+.12*s,G0+.92*s,z-.05,stat,ICO);
  for(let k=0;k<3;k++)ball(.09*s,[0xf2a3b5,0xf3c95a,0xf6efe2][k],x+Math.cos(k*2.1)*.3*s,G0+.95*s,z+Math.sin(k*2.1)*.3*s,stat,ICO);circles.push({x,z,r:.4*s})}
[[67.5,-31.5],[67.5,-14.5],[81,-31],[81,-15],[55,-32.5],[55,-13.5]].forEach(([x,z])=>planter(x,z,1.1));
function lamp(x,z){cy(.08,3.2,mInk,x,G0+1.6,z,stat);cy(.16,.4,mInk,x,G0+.2,z,stat);ball(.22,H.toon({color:0xfff0c8,emissive:0x8a6a30}),x,G0+3.3,z,stat);circles.push({x,z,r:.25})}
lamp(66,-33.5);lamp(66,-12.5);lamp(84,-23);
/* benches at the back of the square */
function bench(x,z,ry){const g=new T.Group();g.position.set(x,G0,z);g.rotation.y=ry;stat.add(g);bx(1.8,.08,.5,mWood,0,.46,0,g);bx(1.8,.4,.07,mWood,0,.8,-.24,g);for(const s of[-.8,.8])bx(.07,.46,.45,mInk,s,.23,0,g);circles.push({x,z,r:.7})}
bench(80,-35.5,0);bench(80,-10.5,PI);

/* ---------- crowd (instanced townsfolk) ---------- */
const crowd=[];{const rows=[59.6,61.5,63.4],zs=[-30.4,-29.2,-28,-26.8,-25.7];
  for(let r=0;r<3;r++)for(const side of[1,-1])for(let i=0;i<5;i++){const z=side>0?zs[i]:(-46-zs[i]);if(rr()<.12)continue;
    const kid=rr()<.22;crowd.push({x:rows[r]+(rr()-.5)*.35,z:z+(rr()-.5)*.25,s:kid?.7:.92+rr()*.14,ph:rr()*9,j:0,jv:0})}}
const CN=crowd.length;
const cBody=new T.InstancedMesh(new T.CylinderGeometry(.2,.27,1,10),H.toon({color:0xffffff}),CN),cHead=new T.InstancedMesh(SPH,H.toon({color:0xffffff}),CN),cHair=new T.InstancedMesh(SPH,H.toon({color:0xffffff}),CN),cLegs=new T.InstancedMesh(new T.CylinderGeometry(.17,.14,1,8),H.toon({color:0xffffff}),CN);
{const shirts=[0xd8634f,0x3f7e8a,0xf3c95a,0xb39ad6,0x88ad62,0xe9a07a,0x6d8fb3,0xc75b7a],skins=[0xf1c9a5,0xe8b896,0xc98f62,0x9a6440,0xf5d6bd],hairs=[0x3a2a22,0x6b4a2e,0xd9b36a,0x222026,0xa0522d,0xc9c4bb];
  crowd.forEach((c,i)=>{cBody.setColorAt(i,new T.Color(shirts[(rr()*shirts.length)|0]));cHead.setColorAt(i,new T.Color(skins[(rr()*skins.length)|0]));cHair.setColorAt(i,new T.Color(hairs[(rr()*hairs.length)|0]));cLegs.setColorAt(i,new T.Color([0x3a3140,0x4a4458,0x5a6b80,0x6b5a48][(rr()*4)|0]))});
  [cBody,cHead,cHair,cLegs].forEach(m=>{m.instanceColor.needsUpdate=true;m.castShadow=true;m.frustumCulled=false;scene.add(m)})}
const dmy=new T.Object3D();
function layCrowd(time,cheer){for(let i=0;i<CN;i++){const c=crowd[i],s=c.s;
    const bob=Math.sin(time*2+c.ph)*.015+(cheer>.05?Math.max(0,Math.sin(time*9+c.ph*3))*.22*cheer:0)+c.j;
    dmy.rotation.set(0,0,0);dmy.position.set(c.x,G0+.36*s+bob*.4,c.z);dmy.scale.set(s,.72*s,s);dmy.updateMatrix();cLegs.setMatrixAt(i,dmy.matrix);dmy.position.set(c.x,G0+1.02*s+bob,c.z);dmy.scale.set(s*.95,.62*s,s*.85);dmy.updateMatrix();cBody.setMatrixAt(i,dmy.matrix);
    dmy.position.set(c.x,G0+1.3*s+.2*s+bob,c.z);dmy.scale.setScalar(.21*s);dmy.updateMatrix();cHead.setMatrixAt(i,dmy.matrix);
    dmy.position.set(c.x-.02*s,G0+1.3*s+.27*s+bob,c.z);dmy.scale.set(.215*s,.15*s,.215*s);dmy.updateMatrix();cHair.setMatrixAt(i,dmy.matrix)}
  cBody.instanceMatrix.needsUpdate=cHead.instanceMatrix.needsUpdate=cHair.instanceMatrix.needsUpdate=cLegs.instanceMatrix.needsUpdate=true}
layCrowd(0,0);
solid(59.1,64,-31,-25.1,1.6);solid(59.1,64,-20.9,-15,1.6);

/* ---------- coins thrown by the crowd ---------- */
const NCOIN=24,coinIM=new T.InstancedMesh(new T.CylinderGeometry(.07,.07,.018,12),mGold,NCOIN);coinIM.frustumCulled=false;scene.add(coinIM);
const coins=[];for(let i=0;i<NCOIN;i++){coins.push({on:false,t:0});dmy.scale.setScalar(0);dmy.updateMatrix();coinIM.setMatrixAt(i,dmy.matrix)}
function throwCoin(){const c=coins.find(o=>!o.on);if(!c||!CN)return;const p=crowd[(Math.random()*CN)|0];c.on=true;c.t=0;c.dur=.75+Math.random()*.3;
  c.a=V(p.x,G0+1.6*p.s,p.z);c.b=V(SX-SF+.8+Math.random()*1.6,SH+.06,SZ+(Math.random()-.5)*3);c.h=1.4+Math.random()*.8;p.jv=2.2}
function updCoins(dt,time){for(let i=0;i<NCOIN;i++){const c=coins[i];if(!c.on)continue;c.t+=dt;const k=Math.min(1,c.t/c.dur);
    dmy.position.lerpVectors(c.a,c.b,k);dmy.position.y+=Math.sin(k*PI)*c.h;dmy.rotation.set(time*9+i,0,time*7);dmy.scale.setScalar(k>=1?Math.max(0,1-(c.t-c.dur)*1.5):1);
    if(k>=1&&!c.landed){c.landed=1;G.emit('spark',c.b,1,{size:.12,up:.4})}
    if(c.t>c.dur+.66){c.on=false;c.landed=0;dmy.scale.setScalar(0)}dmy.updateMatrix();coinIM.setMatrixAt(i,dmy.matrix)}
  coinIM.instanceMatrix.needsUpdate=true}

/* ---------- host ---------- */
const host=makeNPC({x:67.4,z:-27.6,yaw:-PI/2+.6,shirt:0x7a3b5e,pants:0x3a3140,hat:'top',bow:0xf3c95a,skin:0xe8b896,gesture:1});
const HOSTN='Ms. Marigold';
places.push({id:'show',name:'Talent show',x:66.3,z:-23,r:3.2,prompt:()=>show?'':`Talent show with ${nm()}`+(stageSave().shows<4?` · ${4-stageSave().shows} paid show${4-stageSave().shows>1?'s':''} left`:'')});

/* ════════════════ PAWS & POST kiosk ════════════════ */
const KX=57.5,KZ=-10.5; // booth centre; counter faces -x (towards the park street)
{const g=new T.Group();g.position.set(KX,G0,KZ);stat.add(g);
  bx(2.6,2.4,.12,mTeal,.9,1.2,0,g).scale.set(.12,2.4,3);   // back wall
  for(const s of[-1,1])bx(2,2.4,.12,mTeal,0,1.2,s*1.45,g);       // side walls
  bx(.5,1.05,2.9,mWhite,-1,.525,0,g);bx(.62,.08,3.05,mCoral,-1,1.09,0,g); // counter
  bx(2.5,.14,3.3,mWhite,0,2.47,0,g);
  // striped awning
  const aw=H.mk(new T.PlaneGeometry(1,1),H.toon({map:H.canvasTex(128,16,(c,w,h)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#f6efe2':'#3f7e8a';c.fillRect(i*w/8,0,w/8+1,h)}}),side:T.DoubleSide}),-1.55,2.25,0,g);
  aw.scale.set(3.3,1.1,1);aw.rotation.set(0,-PI/2,0);aw.rotateX(-.75);
  // sign
  const sg=H.mk(new T.PlaneGeometry(1,1),H.toon({map:textTex(512,140,(c,w,h)=>{c.fillStyle='#3a3140';rrect(c,0,0,w,h,24);c.fill();c.fillStyle='#f6efe2';rrect(c,8,8,w-16,h-16,18);c.fill();
    c.fillStyle='#d8634f';c.font='700 78px Caveat, cursive';c.textAlign='center';c.textBaseline='middle';c.fillText('Paws & Post',w/2,h/2+4)}),transparent:true}),-.02,2.95,0,g);
  sg.scale.set(2.8,.76,1);sg.rotation.y=-PI/2;
  bx(.06,.9,2.9,mInk,.02,2.95,0,g);
  // papers on the counter, a parcel shelf
  for(let i=0;i<3;i++){const p=cy(.06,.3,0xf6efe2,-1+(i-1)*.02,1.19,-.9+i*.16,g);p.rotation.x=PI/2;p.rotation.z=.3*i}
  bx(1.2,.07,.35,mWood,.6,1.5,0,g).scale.set(.35,.07,2.4);
  [[0xc9a273,.45,.3],[0xb98a5e,.35,.25],[0xd8b48a,.3,.3]].forEach(([c,w,h],i)=>bx(w,h,w,c,.65,1.54+h/2,-.8+i*.75,g));
  // job board (stands left of the kiosk, facing the street)
  const jb=new T.Group();jb.position.set(-1.3,0,-2.6);g.add(jb);
  for(const s of[-.7,.7])bx(.1,1.9,.1,mWood,0,.95,s,jb);
  bx(.08,1,1.6,0xc49a6c,0,1.45,0,jb);bx(.1,.08,1.7,mWood,0,1.98,0,jb);
  const notes=H.mk(new T.PlaneGeometry(1,1),H.toon({map:textTex(256,160,(c,w,h)=>{c.clearRect(0,0,w,h);const N=[['#f6efe2','Paper','route'],['#f3e1a6','Dog','walker'],['#e9d6ef','Lost','cat?']];
      N.forEach(([bg,a,b],i)=>{c.save();c.translate(45+i*82,78);c.rotate((i-1)*.12);c.fillStyle=bg;c.fillRect(-36,-52,72,100);c.fillStyle='#d8634f';c.beginPath();c.arc(0,-46,6,0,TAU);c.fill();
        c.fillStyle='#3a3140';c.font='700 26px Caveat, cursive';c.textAlign='center';c.fillText(a,0,-8);c.fillText(b,0,20);c.restore()})}),transparent:true}),-.05,1.45,0,jb);
  notes.scale.set(1.5,.95,1);notes.rotation.y=-PI/2;
  // red post box
  const pb=new T.Group();pb.position.set(-1.2,0,2.4);g.add(pb);cy(.28,1.1,0xc8463a,0,.55,0,pb);ball(.28,0xc8463a,0,1.1,0,pb).scale.set(.28,.16,.28);bx(.04,.05,.3,mInk,-.27,.85,0,pb);cy(.32,.08,mInk,0,.04,0,pb);
  // tie post for the neighbour's dog
  cy(.06,.8,mWood,-1.6,.4,1.2,g);ball(.08,mGold,-1.6,.82,1.2,g);
  // newspaper bundles (twine-tied)
  for(let i=0;i<2;i++){bx(.5,.25,.38,0xece4d4,-1.5,.13+i*.26,-1.05,g).rotation.y=i*.3;bx(.52,.02,.06,0xa0764e,-1.5,.26+i*.26,-1.05,g).rotation.y=i*.3}
}
solid(KX-1.3,KX+1.05,KZ-1.55,KZ+1.55,2.5);solid(KX-1.42,KX-1.18,KZ-3.4,KZ-1.8,2);circles.push({x:KX-1.2,z:KZ+2.4,r:.35},{x:KX-1.6,z:KZ+1.2,r:.12});
const clerk=makeNPC({x:KX+.15,z:KZ+.2,yaw:-PI/2,shirt:0x6d8fb3,pants:0x4a4458,hat:'cap',hatC:0x3f7e8a,skin:0xc98f62,hair:0x222026});
const CLERK='Mr. Pell';
places.push({id:'post',name:'Paws & Post',x:KX-2.4,z:KZ,r:3,prompt:()=>job?(job.type==='paper'?'Paws & Post · how is the route going?':'Paws & Post · walk in progress'):'Paws & Post · odd jobs board'});
// dynamic place for doorsteps (moved around in update)
const delivPlace={id:'deliver',name:'Doorstep',x:KX-2.4,z:KZ,r:0,noLabel:true,prompt:()=>`Send ${nm()} with the paper`};places.push(delivPlace);

scene.add(bake(stat));scene.add(stat);

/* ════════════════ SAVE ════════════════ */
function stageSave(){const S=G.S;let o=S.stage;if(!o||typeof o!=='object')o=S.stage={};const d=today();if(o.day!==d){o.day=d;o.shows=0}o.best=o.best||0;o.total=o.total||0;return o}
function postSave(){const S=G.S;let o=S.post;if(!o||typeof o!=='object')o=S.post={};const d=today();if(o.day!==d){o.day=d;o.routes=0;o.walks=0;o.earned=0}
  o.doneRoutes=o.doneRoutes||0;o.doneWalks=o.doneWalks||0;return o}
const POST_CAP=40;
function postPay(n,why){const o=postSave();const k=Math.max(0,Math.min(n,POST_CAP-o.earned));if(k>0){o.earned+=k;G.earn(k,why)}else G.toast(`${CLERK}: “That's all the pay I have for today. Come back tomorrow!”`);return k}

/* ════════════════ AUDIO (tiny Web Audio synth, quiet) ════════════════ */
let AC=null,master=null,noiseBuf=null;
function audio(){if(AC)return AC;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C();master=AC.createGain();master.gain.value=.06;master.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*.2,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(e){AC=null}return AC}
function env(t,g,a,d,v){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d)}
function kick(t){const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);env(t,g,.005,.16,.9);o.connect(g);g.connect(master);o.start(t);o.stop(t+.2)}
function hat(t,v=.25){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseBuf;f.type='highpass';f.frequency.value=6500;env(t,g,.002,.05,v);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+.08)}
function tone(t,f,d,type,v){const o=AC.createOscillator(),g=AC.createGain();o.type=type||'triangle';o.frequency.setValueAtTime(f,t);env(t,g,.008,d,v);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.05)}
const hz=n=>440*Math.pow(2,(n-69)/12);
// jaunty oom-pah in C: bar chords C F G C | Am F G C
const CH=[[48,52,55],[53,57,60],[55,59,62],[48,52,55],[57,60,64],[53,57,60],[55,59,62],[48,52,55]];
const MEL=[72,74,76,79, 77,76,74,72, 74,76,77,79, 76,74,72,-1, 76,77,79,81, 77,76,74,72, 74,79,77,74, 72,76,79,84];
function playBeat(b,t){if(!AC)return;try{if(b<4){hat(t,.45);tone(t,hz(b===3?84:79),.08,'sine',.25);return}
  const i=b-4,bar=(i>>2)%8,bt=i%4,ch=CH[bar];
  kick(t);hat(t+BEAT/2,.18);
  if(bt%2===0)tone(t,hz(ch[0]-12),.22,'triangle',.55);else ch.forEach(n=>tone(t,hz(n+12),.1,'square',.06));
  const m=MEL[i%32];if(m>0)tone(t,hz(m),.24,'triangle',.2)}catch(e){}}
function ding(good){if(!AC)return;try{const t=AC.currentTime;if(good>0){tone(t,hz(good>1?91:86),.18,'sine',.3);if(good>1)tone(t+.06,hz(96),.15,'sine',.18)}else tone(t,hz(43),.18,'sawtooth',.08)}catch(e){}}
function cheerSfx(){if(!AC)return;try{const t=AC.currentTime;for(let i=0;i<10;i++)hat(t+i*.05+Math.random()*.03,.35);[72,76,79,84].forEach((n,i)=>tone(t+i*.09,hz(n),.25,'triangle',.22))}catch(e){}}

/* ════════════════ TALENT SHOW ════════════════ */
const BPM=116,BEAT=60/BPM;
const TRICK={sit:{key:'ArrowDown',g:'↓',lab:'Sit',sk:'sit'},spin:{key:'ArrowLeft',g:'←',lab:'Spin',sk:'spin'},beg:{key:'ArrowUp',g:'↑',lab:'Beg',sk:'beg'},roll:{key:'ArrowRight',g:'→',lab:'Roll',sk:'roll'},
  jump:{key:' ',g:'␣',lab:'Jump',sk:'catch'},bow:{key:'*',g:'★',lab:'Bow',sk:'down'}};
const KEYMAP={ArrowDown:'sit',s:'sit',S:'sit',ArrowLeft:'spin',a:'spin',A:'spin',ArrowUp:'beg',w:'beg',W:'beg',ArrowRight:'roll',d:'roll',D:'roll',' ':'jump'};
const PATS=[[4,6,8,10,12,14,15,16,18,20,22,23,24,26,27,28],[4,5,6,8,10,11,12,14,16,17,18,20,22,24,25,26,28],[4,6,7,8,10,12,13,14,16,18,19,20,22,24,26,27,28]];
let show=null,css=false;
function injectCSS(){if(css)return;css=true;const s=document.createElement('style');s.textContent=`
#stgHud{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);width:min(640px,94vw);z-index:30;padding:10px 14px 12px;border-radius:20px;background:rgba(246,239,226,.95);box-shadow:0 8px 30px rgba(58,49,64,.25);font-family:Nunito,sans-serif;color:#3a3140;user-select:none}
#stgHud .top{display:flex;justify-content:space-between;align-items:baseline;margin:0 4px 6px}
#stgHud .ttl{font:700 26px Caveat,cursive;color:#d8634f}#stgHud .sc{font:800 14px Nunito,sans-serif}
#stgHud .trk{position:relative;height:76px;border-radius:14px;background:linear-gradient(#efe4cf,#f8f1e3);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(70,55,50,.12)}
#stgHud .hit{position:absolute;left:46px;top:6px;width:60px;height:60px;border-radius:50%;border:3px dashed #d8634f;box-sizing:border-box}
#stgHud .note{position:absolute;top:8px;width:56px;height:56px;margin-left:-28px;border-radius:50%;background:#3f7e8a;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:900 22px/1 Nunito,sans-serif;box-shadow:0 3px 0 rgba(0,0,0,.15)}
#stgHud .note small{font:800 10px Nunito,sans-serif;margin-top:2px;opacity:.9}
#stgHud .note.jump{background:#e0a64a}#stgHud .note.bow{background:#d8634f;width:64px;height:64px;margin-left:-32px;top:4px}
#stgHud .note.done{opacity:0;transform:scale(1.6);transition:all .25s}#stgHud .note.miss{background:#a9a0a4;opacity:.5}
#stgHud .jdg{position:absolute;left:120px;top:16px;font:700 34px Caveat,cursive;color:#d8634f;pointer-events:none;transition:opacity .3s}
#stgHud .btns{display:flex;gap:6px;justify-content:center;margin-top:8px}
#stgHud .btns button{appearance:none;border:1px solid rgba(70,55,50,.16);background:#fffaf2;color:#3a3140;font:800 13px Nunito,sans-serif;border-radius:12px;min-height:44px;min-width:66px;cursor:pointer}
#stgHud .btns button b{display:block;font-size:18px}
#stgHud .msg{text-align:center;font:700 24px Caveat,cursive;min-height:28px;margin-top:4px}
#stgHud .x{position:absolute;right:6px;top:4px;border:0;background:none;font:700 22px Nunito;color:#7a6e74;cursor:pointer;width:36px;height:36px}
.vnHud{position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;background:rgba(246,239,226,.94);box-shadow:0 4px 18px rgba(58,49,64,.2);font:800 14px Nunito,sans-serif;color:#3a3140;white-space:nowrap;pointer-events:none}
.vnHud b{color:#d8634f}.vnHud .late{color:#a9433a}`;document.head.appendChild(s)}
function el(tag,txt,cls,parent){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e}
const now=()=>AC?AC.currentTime:performance.now()/1000;

function openShowSheet(){const o=stageSave(),left=Math.max(0,4-o.shows);
  const body=G.sheet(`${HOSTN}'s Talent Show`,`“Ladies, gentlemen and good dogs! Who's next on the bandstand?”`);if(!body){startShow();return}
  host.wave=1.5;
  const p=el('p',null,null,body);p.style.cssText='margin:4px 0 8px;font:600 14px/1.45 Nunito,sans-serif';
  p.textContent=`Hit the keys as the circles reach the ring and ${nm()} does the trick. Better timing, bigger cheers, more coins from the crowd. Tricks ${nm()} has practised are easier to time.`;
  const k=el('div',null,'plRow',body);['sit','spin','beg','roll','jump'].forEach(t=>{const b=el('div',null,'plIt',k);b.style.cursor='default';b.innerHTML=`<b style="font-size:18px">${TRICK[t].g}</b> ${TRICK[t].lab}<small>${Math.round(((G.S.skill||{})[TRICK[t].sk]||0)*100)}% practised</small>`});
  el('p',left>0?`${left} paid show${left>1?'s':''} left today · best score ${o.best}%`:`The crowd has spent their coins for today. You can still perform for fun.`,'plSub',body).style.marginTop='10px';
  const go=el('button','Take the stage!','plIt plWish',body);go.type='button';go.onclick=()=>{G.closeSheet();startShow()};
  const no=el('button','Maybe later','plSkip',body);no.type='button';no.onclick=()=>G.closeSheet()}

function startShow(){if(show)return;if(G.dogState&&G.dogState()==='script'){G.toast(`${nm()} is busy right now.`);return}
  injectCSS();audio();try{AC&&AC.resume&&AC.resume()}catch(e){}
  const pat=PATS[(Math.random()*PATS.length)|0];const ks=['sit','spin','beg','roll','jump'];let prev='';
  const notes=pat.map(b=>{let k;do k=ks[(Math.random()*ks.length)|0];while(k===prev);prev=k;return{b,k,j:null}});notes.push({b:30,k:'bow',j:null});
  show={phase:'walk',notes,pts:0,max:notes.length*3,hits:0,perfect:0,combo:0,trick:null,trickU:9,cheer:0,t0:0,nextBeat:0,lastBeat:32,el:null,ended:false,timer:0};
  G.lockInput(true);
  G.camHold(V(57.6,2.3,-23),V(SX,1.4,SZ));
  const d=G.dogPos();if(Math.hypot(d.x-66,d.z-SZ)>28)G.setDog(60,SZ,PI/2);
  G.dogScript({type:'goto',x:66.4,z:SZ,speed:4.2,then:()=>{if(show)dogStage()}});
  buildHud();show.msg.textContent=`${HOSTN}: “Give it up for ${nm()}!”`;host.wave=2;
  addEventListener('keydown',onShowKey,true);addEventListener('keyup',swallowKey,true)}
function buildHud(){const h=el('div',null,null,document.body);h.id='stgHud';
  const top=el('div',null,'top',h);el('span','Bandstand Talent Show','ttl',top);show.sc=el('span','Score 0','sc',top);
  const x=el('button','×','x',h);x.type='button';x.setAttribute('aria-label','Leave the stage');x.onclick=()=>endShow(true);
  const trk=el('div',null,'trk',h);el('div',null,'hit',trk);show.trk=trk;show.jdg=el('div','','jdg',trk);
  show.notes.forEach(n=>{const e=el('div',null,'note '+n.k,trk);e.innerHTML=`${TRICK[n.k].g}<small>${TRICK[n.k].lab}</small>`;e.style.left='-100px';n.e=e});
  show.msg=el('div','','msg',h);
  const bt=el('div',null,'btns',h);['spin','sit','beg','roll','jump'].forEach(k=>{const b=el('button',null,null,bt);b.type='button';b.innerHTML=`<b>${TRICK[k].g}</b>${TRICK[k].lab}`;
    b.addEventListener('pointerdown',e=>{e.preventDefault();press(k)})});
  show.el=h}
function swallowKey(e){if(!show)return;if(KEYMAP[e.key]||e.key===' '){e.preventDefault();e.stopPropagation()}}
function onShowKey(e){if(!show)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();endShow(true);return}
  const k=KEYMAP[e.key];if(!k&&e.key!=='Enter')return;e.preventDefault();e.stopPropagation();if(e.repeat)return;press(k||'any')}
function noteTime(n){return show.t0+n.b*BEAT}
function press(k){const s=show;if(!s||s.phase!=='play')return;const t=now();
  let best=null,bd=1e9;for(const n of s.notes){if(n.j)continue;const d=Math.abs(t-noteTime(n));if(d<bd){bd=d;best=n}}
  if(!best||bd>.32)return;
  const sk=((G.S.skill||{})[TRICK[best.k].sk])||0,w=1+.55*sk;
  const ok=best.k==='bow'||best.k===k;
  if(ok&&bd<.075*w)judge(best,3,'Perfect!');else if(ok&&bd<.16*w)judge(best,2,'Good!');else if(ok&&bd<.24*w)judge(best,1,'Okay');else judge(best,0,ok?'Too early!':'Oops!')}
function judge(n,p,txt){const s=show;n.j=p>0?'hit':'miss';s.pts+=p;n.e.classList.add(p>0?'done':'miss');s.jdg.textContent=txt;s.jdg.style.opacity=1;s.jdgT=.6;
  if(p>0){s.hits++;s.combo++;if(p===3)s.perfect++;s.trick=n.k;s.trickU=0;s.cheer=Math.min(1,s.cheer+.25+p*.08);ding(p===3?2:1);
    if(p>=2)for(let i=0;i<(p===3?2:1);i++)throwCoin();
    const sk=TRICK[n.k].sk;if(G.S.skill&&G.S.skill[sk]!==undefined)G.S.skill[sk]=Math.min(1,G.S.skill[sk]+.006);
    if(s.combo>=5&&s.combo%5===0)s.msg.textContent=`${s.combo} in a row! The crowd is clapping along.`}
  else{s.combo=0;s.trick='oops';s.trickU=0;ding(0)}
  s.sc.textContent=`Score ${s.pts}`}

/* dog on the stage: one drive script for the whole performance */
const SPOT={x:SX-1.6,z:SZ},FACE=-PI/2;
function dogStage(){const s=show;s.phase='hop';let u=0;
  G.dogScript({type:'drive',look:true,
    tick(dt,D,t){if(!show)return true;u+=dt;s.trickU+=dt;D.spd=0;
      if(s.phase==='hop'){const k=Math.min(1,u/.7);D.x=lerp(66.4,SPOT.x,k);D.z=lerp(D.z,SZ,k);D.y=lerp(0,SH,k)+Math.sin(k*PI)*.7;D.yaw=PI/2;t.l=[-.9,-.9,.7,.7];t.ear=1;
        if(k>=1){s.phase='ready';u=0;G.emit('dust',V(D.x,SH+.05,D.z),3,{size:.25,up:.3,g:0,life:.6})}return false}
      if(s.phase==='ready'){D.y=SH;D.yaw+=angDiff(D.yaw,FACE)*Math.min(1,dt*5);t.wag=1;t.wsp=14;t.tng=1;if(u>.6&&!s.t0){s.t0=now()+.35;s.nextBeat=0;s.phase='play';G.camHold(V(66.6,1.55,-21.7),V(SX-1.2,1.2,SZ))}return false}
      if(s.phase==='exit'){s.eu=(s.eu||0)+dt;const k=Math.min(1,s.eu/.7);D.yaw=-PI/2;D.x=lerp(SPOT.x,66.2,k);D.y=lerp(SH,0,k)+Math.sin(k*PI)*.6;t.l=[-.9,-.9,.7,.7];return k>=1?'done':false}
      // play / finale
      D.x=lerp(D.x,SPOT.x,Math.min(1,dt*6));D.z=lerp(D.z,SPOT.z,Math.min(1,dt*6));D.y=SH;
      t.wag=.6+s.cheer*.7;t.wsp=10+s.cheer*8;t.tng=s.cheer>.4?1:0;
      const k=s.trick,q=s.trickU;let spun=false;
      if(k==='sit'&&q<.9){t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.3}
      else if(k==='beg'&&q<.9){t.by=.2;t.bp=-1.05;t.l=[-.2,-.2,-.25,-.25];t.hp=.8;t.ear=.6}
      else if(k==='roll'&&q<.9){t.by=.2;t.l=[-1.4,-1.4,-1.25,-1.25]}
      else if(k==='spin'&&q<.7){D.yaw=FACE+smooth(0,.6,q)*TAU;spun=true;t.tng=1}
      else if(k==='jump'&&q<.7){D.y=SH+Math.sin(clamp(q/.6,0,1)*PI)*.85;t.l=[-.9,-.9,.7,.7];t.ear=1}
      else if(k==='bow'){t.by=.3;t.bp=.45;t.l=[-1.25,-1.25,-.05,-.05];t.np=.35;t.hp=-.2;t.wag=1.3;t.wsp=17;t.eye=.5}
      else if(k==='oops'&&q<.9){t.ht=.45;t.ear=.5;t.wag=.15}
      if(!spun)D.yaw+=angDiff(D.yaw,FACE)*Math.min(1,dt*10);
      return false},
    anim(rig){const s=show;if(!s)return;const q=s.trickU;
      if(s.trick==='roll'&&q<.9)rig.body.rotation.z=smooth(.05,.7,q)*TAU;
      if(s.trick==='beg'&&q<.9){rig.legs[0].rotation.x+=Math.sin(q*22)*.3;rig.legs[1].rotation.x+=Math.sin(q*22+PI)*.3}
      if(s.trick==='bow')rig.tail.rotation.x=-1.2},
    then:()=>{G.dogFree()}})}

function updShow(dt,time){const s=show;if(!s)return;
  if(s.jdgT>0){s.jdgT-=dt;if(s.jdgT<=0)s.jdg.style.opacity=0}
  s.cheer=Math.max(0,s.cheer-dt*.35);host.cheer=s.cheer>.5?1:0;
  if(s.phase==='play'){const t=now();
    // schedule audio ahead
    while(s.nextBeat<=s.lastBeat&&s.t0+s.nextBeat*BEAT<t+.15){playBeat(s.nextBeat,s.t0+s.nextBeat*BEAT);s.nextBeat++}
    const bi=Math.floor((t-s.t0)/BEAT);if(bi!==s.lastCount&&bi>=0&&bi<4){s.lastCount=bi;s.msg.textContent=['One…','two…','one, two,','three, four!'][bi]}
    if(bi===4&&s.lastCount!==4){s.lastCount=4;s.msg.textContent=''}
    for(const n of s.notes){const dx=(noteTime(n)-t)*240;if(!n.j)n.e.style.left=(76+dx)+'px';if(!n.j&&t-noteTime(n)>.26){n.j='miss';n.e.classList.add('miss');s.combo=0;s.trick='oops';s.trickU=0}}
    const last=s.notes[s.notes.length-1];if(last.j&&t>noteTime(last)+.15){s.phase='finale';s.timer=0;finale()}}
  else if(s.phase==='finale'){s.timer+=dt;s.cheer=Math.max(s.cheer,.9);if(s.timer<1.6&&Math.random()<dt*8*Math.max(.2,s.ratio))throwCoin();if(s.timer>3.2){s.phase='exit';s.timerExit=0;G.camHold(V(62,2,-23),V(SX,1,SZ))}}
  else if(s.phase==='exit'){s.timerExit+=dt;if(G.dogState&&G.dogState()!=='script'||s.timerExit>2.5)endShow(false)}}
function finale(){const s=show,o=stageSave();s.ratio=s.pts/s.max;const pct=Math.round(s.ratio*100);
  const sks=['sit','spin','beg','roll','catch'].map(k=>((G.S.skill||{})[k])||0),avg=sks.reduce((a,b)=>a+b,0)/sks.length;
  s.trick='bow';s.trickU=0;cheerSfx();G.camHold(V(70.2,1.35,-22.2),V(SPOT.x,1.15,SZ));
  let pay=s.hits===0?0:Math.round(clamp(3+14*s.ratio+3*avg,2,20));const paid=o.shows<4;
  o.shows++;o.total++;if(pct>o.best)o.best=pct;
  s.msg.textContent=s.ratio>.85?`A standing ovation! ${pct}%`:s.ratio>.55?`Lovely show! ${pct}%`:s.ratio>.2?`Polite applause. ${pct}%`:`${nm()} had fun anyway. ${pct}%`;
  if(paid&&pay>0)setTimeout(()=>G.earn(pay,`the crowd's hat · ${pct}%`),900);else if(!paid)setTimeout(()=>G.toast('The crowd cheers! (No coins left in the hat today.)'),900);
  G.bond(s.ratio>.6?1.5:.8,'show');G.sfx('bark');
  G.moment('stage-first',`${nm()} performed on the bandstand for the first time, and took a bow.`);
  if(s.ratio>=.95)G.moment('stage-star',`A near-perfect show! The whole square cheered for ${nm()}.`);
  const d=G.dogPos();G.emit('heart',V(d.x,d.y+.9,d.z),3,{size:.18});G.emit('spark',V(d.x,d.y+1,d.z),6,{size:.15,spread:1})}
function endShow(abort){const s=show;if(!s)return;show=null;
  removeEventListener('keydown',onShowKey,true);removeEventListener('keyup',swallowKey,true);
  if(s.el)s.el.remove();G.camRelease();G.lockInput(false);host.cheer=0;
  if(abort){const d=G.dogPos();if(d.y>.05)G.setDog(66.2,SZ);try{G.dogFree()}catch(e){}G.toast('Maybe another time.')}
  else{try{if(G.dogState&&G.dogState()==='scriptHold')G.dogFree()}catch(e){}}}

/* ════════════════ JOBS ════════════════ */
let job=null,hud=null;
function setHud(html){injectCSS();if(!hud){hud=el('div',null,'vnHud',document.body)}if(html===null){hud.remove();hud=null;return}if(hud.innerHTML!==html)hud.innerHTML=html}
function openBoard(){const o=postSave();
  if(job&&job.type==='walk'&&job.stage==='back'&&Math.hypot(G.player.x-KX,G.player.z-KZ)<6){finishWalk();return}
  const body=G.sheet('Paws & Post',`${CLERK}: “Odd jobs for folks with four-legged helpers. Honest pay, fresh air.”`);if(!body)return;clerk.wave=1.2;
  const row=el('div',null,'plRow',body);row.style.flexDirection='column';
  const add=(title,sub,dis,fn)=>{const b=el('button',null,'plIt',row);b.type='button';b.style.width='100%';const tx=el('span',null,null,b);tx.appendChild(document.createTextNode(title));el('small',sub,null,tx);if(dis)b.disabled=true;else b.onclick=fn;return b};
  if(job){add(job.type==='paper'?'Give up the paper route':'Bring Pickles back early',job.type==='paper'?'No bonus. You keep what you have earned.':'Pickles goes back to the tie post. No pay.',false,()=>{G.closeSheet();quitJob()})}
  else{
    add('Paper route',`Deliver 5 papers to the marked doors. 2 coins a door, +6 if you beat the clock. (${2-o.routes} left today)`,o.routes>=2||o.earned>=POST_CAP,()=>{G.closeSheet();startPaper()});
    add('Walk Pickles the beagle',`Take Mrs. Okafor's beagle to the park and back. 12 coins. (${1-o.walks} left today)`,o.walks>=1||o.earned>=POST_CAP,()=>{G.closeSheet();startWalk()})}
  el('p',`Earned here today: ${o.earned} / ${POST_CAP} coins`,'plSub',body).style.marginTop='10px'}
function quitJob(){if(!job)return;if(job.type==='paper'){hideStops();G.toast('Route handed back. Thanks for the help!')}else{nbHome();G.toast('Pickles trots back to the tie post.')}job=null;setHud(null);delivPlace.r=0}

/* ----- paper route ----- */
const NST=6;
const doorIM=new T.InstancedMesh(BX,H.toon({color:0xffffff}),NST),matIM=new T.InstancedMesh(BX,M(0xa0764e),NST),gemIM=new T.InstancedMesh(new T.OctahedronGeometry(1,0),H.toon({color:0xf3c95a,emissive:0x5a4510}),NST),
  ringIM=new T.InstancedMesh(new T.TorusGeometry(1,.06,6,28),H.toon({color:0xf3c95a,emissive:0x5a4510}),NST),paperIM=new T.InstancedMesh(new T.CylinderGeometry(.05,.05,.32,10),M(0xf6efe2),NST);
[doorIM,matIM,gemIM,ringIM,paperIM].forEach(m=>{m.frustumCulled=false;m.castShadow=true;scene.add(m)});
{const dc=[0x3f7e8a,0xd8634f,0x6d8fb3,0x7a3b5e,0x88ad62,0xb98a5e];for(let i=0;i<NST;i++)doorIM.setColorAt(i,new T.Color(dc[i]));doorIM.instanceColor.needsUpdate=true}
function hideStops(){dmy.scale.setScalar(0);dmy.position.set(0,-50,0);dmy.updateMatrix();for(let i=0;i<NST;i++)[doorIM,matIM,gemIM,ringIM,paperIM].forEach(m=>m.setMatrixAt(i,dmy.matrix));[doorIM,matIM,gemIM,ringIM,paperIM].forEach(m=>m.instanceMatrix.needsUpdate=true)}
hideStops();
let cands=null;
function findCandidates(){if(cands)return cands;cands=[];const rc=new T.Raycaster(),bc=i=>(i-2.5)*46;
  const blocks=[[5,2],[4,1],[5,1],[3,1],[5,3]];const objs=scene.children.filter(o=>o!==coinIM&&o!==doorIM&&o!==matIM&&o!==gemIM&&o!==ringIM&&o!==paperIM&&o!==cBody&&o!==cHead&&o!==cHair&&o!==cLegs);
  for(const[i,j]of blocks){const cx=bc(i),cz=bc(j);
    for(const[nx,nz]of[[1,0],[-1,0],[0,1],[0,-1]])for(const t of[-9,-3,3,9]){const ox=cx+nx*15.3+(nz?t:0),oz=cz+nz*15.3+(nx?t:0);
      rc.set(V(ox,1.6,oz),V(-nx,0,-nz));rc.far=1.4;rc.camera=G.cam;const hits=[];for(const ob of objs){if(ob.isSprite||ob.isPoints||ob.isLine)continue;try{rc.intersectObject(ob,true,hits)}catch(e){}}
      if(hits.some(h=>Math.abs((nx?Math.abs(h.point.x-cx):Math.abs(h.point.z-cz))-14.5)<.12))cands.push({x:cx+nx*14.5+(nz?t:0),z:cz+nz*14.5+(nx?t:0),nx,nz,cx,cz})}}
  if(cands.length<5){/* fallback: faces of the neighbouring blocks */cands=[];for(const[i,j]of blocks)for(const t of[-6,6]){const cx=bc(i),cz=bc(j);cands.push({x:cx-14.5,z:cz+t,nx:-1,nz:0,cx,cz},{x:cx+t,z:cz+14.5,nx:0,nz:1,cx,cz})}}
  return cands}
function startPaper(){const o=postSave();o.routes++;const all=findCandidates().slice();
  // pick 5 stops not too far, then order greedily from the kiosk
  for(let i=all.length-1;i>0;i--){const k=(Math.random()*(i+1))|0;[all[i],all[k]]=[all[k],all[i]]}
  let pool=all.filter(c=>Math.hypot(c.x-KX,c.z-KZ)<72);if(pool.length<5)pool=all;
  const picked=[];for(const c of pool){if(picked.length>=5)break;if(picked.every(p=>Math.hypot(p.x-c.x,p.z-c.z)>7))picked.push(c)}
  const ord=[];let cx=KX,cz=KZ,L=0;while(picked.length){let bi=0,bd=1e9;picked.forEach((p,i)=>{const d=Math.abs(p.x-cx)+Math.abs(p.z-cz);if(d<bd){bd=d;bi=i}});const p=picked.splice(bi,1)[0];L+=bd;cx=p.x;cz=p.z;ord.push(p)}
  const limit=Math.round((30+L/3.6+ord.length*7)/5)*5;
  job={type:'paper',stops:ord.map((p,i)=>({...p,i,done:false,mx:p.x+p.nx*.55,mz:p.z+p.nz*.55})),t:0,limit,earned:0,busy:false};
  job.stops.forEach(placeStop);
  clerk.wave=1.5;G.toast(`${CLERK}: “Five papers, ${Math.floor(limit/60)}:${String(limit%60).padStart(2,'0')} on the clock. Look for the gold markers!”`);G.sfx('chime')}
function placeStop(s){const i=s.i,ry=Math.atan2(s.nx,s.nz);
  dmy.rotation.set(0,ry,0);dmy.position.set(s.x+s.nx*.03,G0+1.12,s.z+s.nz*.03);dmy.scale.set(1.1,2.25,.08);dmy.updateMatrix();doorIM.setMatrixAt(i,dmy.matrix);
  dmy.position.set(s.mx,G0+.015,s.mz);dmy.scale.set(1.0,.03,.6);dmy.updateMatrix();matIM.setMatrixAt(i,dmy.matrix);
  dmy.rotation.set(-PI/2,0,0);dmy.position.set(s.mx+s.nx*.4,G0+.04,s.mz+s.nz*.4);dmy.scale.setScalar(s.done?0:.8);dmy.updateMatrix();ringIM.setMatrixAt(i,dmy.matrix);
  [doorIM,matIM,ringIM].forEach(m=>m.instanceMatrix.needsUpdate=true)}
function updPaper(dt,time){const j=job;j.t+=dt;const left=j.stops.filter(s=>!s.done).length;
  for(const s of j.stops){dmy.rotation.set(0,time*2+s.i,0);dmy.position.set(s.mx+s.nx*.4,G0+2.9+Math.sin(time*3+s.i)*.15,s.mz+s.nz*.4);dmy.scale.set(.22,.34,.22);if(s.done)dmy.scale.setScalar(0);dmy.updateMatrix();gemIM.setMatrixAt(s.i,dmy.matrix)}
  gemIM.instanceMatrix.needsUpdate=true;
  // nearest undone stop drives the dynamic E prompt
  let best=null,bd=1e9;const p=G.player;for(const s of j.stops){if(s.done)continue;const d=Math.hypot(p.x-s.mx,p.z-s.mz);if(d<bd){bd=d;best=s}}
  if(best&&!j.busy){delivPlace.x=best.mx+best.nx*.8;delivPlace.z=best.mz+best.nz*.8;delivPlace.r=3.6;delivPlace._stop=best}else delivPlace.r=0;
  const rem=j.limit-j.t,mm=Math.floor(Math.abs(rem)/60),ss=String(Math.floor(Math.abs(rem))%60).padStart(2,'0');
  setHud(`Paper route · <b>${left}</b> stop${left!==1?'s':''} left · `+(rem>=0?`${mm}:${ss}`:`<span class="late">late ${mm}:${ss}</span>`)+(best?` · ${Math.round(bd)} m`:''));}
function deliver(){const j=job;if(!j||j.type!=='paper'||j.busy)return;const s=delivPlace._stop;if(!s||s.done)return;
  const st=G.dogState&&G.dogState();if(st==='script'){G.toast(`${nm()} is busy right now.`);return}
  j.busy=true;delivPlace.r=0;const dg=G.dog();let paper=null;
  try{paper=H.mk(new T.CylinderGeometry(.05,.05,.3,10),M(0xf6efe2));paper.rotation.z=PI/2;paper.position.set(0,0,.06);dg.mouth.add(paper);const b=H.mk(new T.CylinderGeometry(.052,.052,.04,10),M(0xd8634f));paper.add(b)}catch(e){paper=null}
  const tx=s.mx+s.nx*.45,tz=s.mz+s.nz*.45;const d=G.dogPos();if(Math.hypot(d.x-tx,d.z-tz)>30)G.setDog(G.player.x,G.player.z);
  G.toast(`Go on, ${nm()}!`);
  G.dogScript({type:'goto',x:tx,z:tz,speed:4.5,then:()=>{let u=0;
    G.dogScript({type:'drive',tick(dt,D,t){u+=dt;D.spd=0;D.yaw+=angDiff(D.yaw,Math.atan2(-s.nx,-s.nz))*Math.min(1,dt*8);
        if(u>.35&&u<1.0){t.np=1.1;t.hp=.4;t.by=.38;t.l=[-.6,-.6,-.1,-.1]}
        if(u>.8&&paper){try{paper.parent&&paper.parent.remove(paper)}catch(e){}paper=null;s.done=true;
          dmy.rotation.set(0,Math.atan2(s.nx,s.nz),PI/2);dmy.position.set(s.mx,G0+.08,s.mz);dmy.scale.setScalar(1);dmy.updateMatrix();paperIM.setMatrixAt(s.i,dmy.matrix);paperIM.instanceMatrix.needsUpdate=true;placeStop(s);
          G.emit('spark',V(s.mx,.5,s.mz),4,{size:.14,up:.6})}
        t.wag=u>1?1.2:.7;t.wsp=14;return u>1.5},
      then:()=>{G.dogFree();j.busy=false;if(job!==j)return;
        const left=j.stops.filter(x=>!x.done).length;const k=postPay(2,left?`paper delivered · ${left} to go`:'last paper delivered');j.earned+=k;G.bond(.3,'job');
        if(!left)finishPaper()}})}})}
function finishPaper(){const j=job,o=postSave();o.doneRoutes++;const ontime=j.t<=j.limit;
  setTimeout(()=>{if(ontime)postPay(6,'on-time bonus');else G.toast('Route done, a bit late. No bonus this time.')},1300);
  G.moment('paper-route',`${nm()} delivered a whole paper route, one doorstep at a time.`);
  job=null;delivPlace.r=0;setHud(null);setTimeout(()=>{if(!job)hideStops()},25000)}

/* ----- neighbour dog walk ----- */
const TIE={x:KX-1.6-.7,z:KZ+1.2+.2},WP={x:31,z:-27};
let nb=null;
try{if(window.makeDogBuilder){const build=window.makeDogBuilder({mk:H.mk,SPH:H.SPH,gm:H.toon().gradientMap});const rig=build('spotted','floppy');rig.root.scale.setScalar(.92);scene.add(rig.root);
  nb={rig,x:TIE.x,z:TIE.z,yaw:-PI/2,spd:0,ph:0,mode:'tied',sniff:0}}}catch(e){console.error('stage: neighbour dog',e);nb=null}
const leash=new T.Line(new T.BufferGeometry().setFromPoints([V(0,0,0),V(0,1,0)]),new T.LineBasicMaterial({color:0xd8634f}));leash.frustumCulled=false;scene.add(leash);
const flag=new T.Group();{cy(.04,2.2,mInk,0,1.1,0,flag);const f=H.mk(new T.PlaneGeometry(.7,.45),H.toon({color:0xd8634f,side:T.DoubleSide}),.36,1.95,0,flag);f.castShadow=false;
  const r=H.mk(new T.TorusGeometry(1.6,.06,6,32),H.toon({color:0xf3c95a,emissive:0x5a4510}),0,.1,0,flag);r.rotation.x=-PI/2}
flag.position.set(WP.x,0,WP.z);flag.visible=false;scene.add(flag);
places.push({id:'pickles',name:'Pickles',x:TIE.x-.6,z:TIE.z,r:1.6,noLabel:true,prompt:()=>job&&job.type==='walk'?'Pat Pickles':'Say hi to Pickles'});
function startWalk(){if(!nb){G.toast('Pickles is napping today.');return}const o=postSave();o.walks++;
  job={type:'walk',stage:'out',t:0};nb.mode='follow';flag.visible=true;clerk.wave=1.2;
  G.toast(`${CLERK}: “Pickles loves the park. To the flag by the pond path and back!”`);G.sfx('bark')}
function nbHome(){if(!nb)return;nb.mode='tied';nb.x=TIE.x;nb.z=TIE.z;nb.yaw=-PI/2;flag.visible=false}
function finishWalk(){const j=job;job=null;setHud(null);nbHome();const o=postSave();o.doneWalks++;postPay(12,'walked Pickles');G.bond(.5,'job');
  G.moment('walk-pickles',`${nm()} and Pickles the beagle went to the park together. New friends.`);G.emit('heart',V(TIE.x,1,TIE.z),3,{size:.18})}
function updNb(dt,time){if(!nb)return;const r=nb.rig,p=G.player;let moving=0;
  if(nb.mode==='follow'){const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);let tx=p.x-fx*1.3+fz*1.0,tz=p.z-fz*1.3-fx*1.0;
    if(job&&job.stage==='sniff'){tx=WP.x+1;tz=WP.z+.5}
    const dx=tx-nb.x,dz=tz-nb.z,d=Math.hypot(dx,dz);if(d>30){nb.x=tx;nb.z=tz}
    if(d>.4){const want=Math.atan2(dx,dz);nb.yaw+=clamp(angDiff(nb.yaw,want),-6*dt,6*dt);const sp=Math.min(d<2?d*1.6:6.5,6.5)*Math.max(.2,Math.cos(angDiff(nb.yaw,want)));nb.spd=lerp(nb.spd,sp,1-Math.exp(-dt*6))}else nb.spd=lerp(nb.spd,0,1-Math.exp(-dt*8));
    nb.x+=Math.sin(nb.yaw)*nb.spd*dt;nb.z+=Math.cos(nb.yaw)*nb.spd*dt;moving=nb.spd}
  const a=clamp(moving/7,0,1)*.75+(moving>.15?.3:0);nb.ph+=dt*(moving>.1?4+moving*3.2:0);
  r.root.position.set(nb.x,0,nb.z);r.root.rotation.y=nb.yaw;
  const sit=nb.mode==='tied';
  r.body.position.y=lerp(r.body.position.y,(sit?.22:.44)+Math.abs(Math.sin(nb.ph))*.035*a,1-Math.exp(-dt*8));r.body.rotation.x=lerp(r.body.rotation.x,sit?-.5:0,1-Math.exp(-dt*8));
  const sl=sit?[.5,.5,-.7,-.7]:[0,0,0,0],off=moving>4?[0,.5,PI,PI+.5]:[0,PI,PI,0];for(let i=0;i<4;i++)r.legs[i].rotation.x=sl[i]+Math.sin(nb.ph+off[i])*a*.85;
  const sniff=job&&job.stage==='sniff';r.neck.rotation.x=lerp(r.neck.rotation.x,sniff?1.2:(sit?.0:Math.sin(nb.ph*2)*.03*a),1-Math.exp(-dt*6));
  r.head.rotation.set(sit?.3:0,0,sit?Math.sin(time*.8)*.15:0);
  r.tail.rotation.set(-.95,0,Math.sin(time*(sit?9:15))*(sit?.5:.9));
  r.ears.forEach((e,i)=>{const s=i?-1:1;e.rotation.set(Math.sin(nb.ph*.5)*.35*a,0,s*.35)});
  // leash
  const pos=leash.geometry.attributes.position;if(nb.mode==='follow'){const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);pos.setXYZ(0,p.x+fx*.35+fz*.28,1.0,p.z+fz*.35-fx*.28)}else pos.setXYZ(0,TIE.x+.7,G0+.78,TIE.z-.2);
  r.neck.getWorldPosition(_v);pos.setXYZ(1,_v.x,_v.y,_v.z);pos.needsUpdate=true;leash.visible=true;
  if(job&&job.type==='walk'){job.t+=dt;const dW=Math.hypot(p.x-WP.x,p.z-WP.z);
    if(job.stage==='out'){setHud(`Walking Pickles · to the <b>flag</b> in the park · ${Math.round(dW)} m`);if(dW<3.5&&Math.hypot(nb.x-WP.x,nb.z-WP.z)<7){job.stage='sniff';job.st=0;G.toast('Pickles has a good long sniff around…')}}
    else if(job.stage==='sniff'){job.st+=dt;setHud('Pickles is sniffing the park…');if(Math.random()<dt*3)G.emit('dust',V(nb.x+Math.sin(nb.yaw)*.4,.1,nb.z+Math.cos(nb.yaw)*.4),1,{size:.18,up:.2,g:0,life:.6});if(job.st>3){job.stage='back';flag.visible=false;G.toast('Happy beagle! Back to Paws & Post.')}}
    else if(job.stage==='back'){const dK=Math.hypot(p.x-KX,p.z-KZ);setHud(`Walking Pickles · back to <b>Paws & Post</b> · ${Math.round(dK)} m`);if(dK<4.5)finishWalk()}}}
const _v=new T.Vector3();

/* ════════════════ update / interact ════════════════ */
let sChk=0;
function update(dt,time){
  host.update(dt,time);clerk.update(dt,time);
  for(const c of crowd){if(c.jv||c.j>0){c.jv-=9.8*dt;c.j+=c.jv*dt;if(c.j<=0){c.j=0;c.jv=0}}}
  const p=G.player,near=Math.hypot(p.x-CX,p.z-CZ)<70;
  if(near||show)layCrowd(time,show?show.cheer:0);updCoins(dt,time);
  if(show)updShow(dt,time);
  if(job&&job.type==='paper')updPaper(dt,time);
  updNb(dt,time);
  sChk-=dt;if(sChk<0){sChk=2;try{const s=window.Seasons&&Seasons.current();if(s&&s!==bannerSeason)drawBanner(s)}catch(e){}}}
function interact(id){
  if(id==='show'){if(!show)openShowSheet();return}
  if(id==='post'){openBoard();return}
  if(id==='deliver'){deliver();return}
  if(id==='pickles'){if(nb){G.emit('heart',V(nb.x,.9,nb.z),2,{size:.16});G.toast(job&&job.type==='walk'?'Pickles wags so hard her whole back end wiggles.':'Pickles thumps her tail. She would love a walk.');G.sfx('bark')}return}}
// click the host or the clerk to talk
G.onPick&&G.onPick(ray=>{try{const p=G.player;
  if(Math.hypot(p.x-host.g.position.x,p.z-host.g.position.z)<6&&ray.intersectObject(host.g,true).length){if(!show)openShowSheet();return true}
  if(Math.hypot(p.x-clerk.g.position.x,p.z-clerk.g.position.z)<6&&ray.intersectObject(clerk.g,true).length){openBoard();return true}}catch(e){}return false});
return {boxes,circles,places,update,interact}}});
})();
