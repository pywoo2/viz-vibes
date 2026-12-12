/* venue_meadow.js — block (1,2) centred x=-69 z=-23: "Sniffing Meadow".
   Wildflower meadow (fence, hill, log, shed, sign) with
   1) Treasure hunt: warmer/colder sniffing; the dog points, you dig (E or click). 4 dig spots a day.
      Finds: coins 2–10, rare collectibles (old key, fossil bone, lost ring → S.finds + G.moment), sometimes a toy.
   2) Frisbee distance contest with a judge: 3 throws on a power meter, the dog runs and leaps to catch. 3 paid contests a day.
   Save keys: S.meadow {day,spots:[[x,z,dug]],fb,fbBest}, S.finds {key,fossil,ring,toys,coins,digs}.
   Home decor: collectibles appear on the window sill at home. */
(function(){
'use strict';
if(!window.VENUE_MODULES)window.VENUE_MODULES=[];
const RARE={key:{name:'an old brass key',title:'An old brass key',txt:'Heavy, green at the edges. Who knows what it opened.'},
  fossil:{name:'a fossil bone',title:'A fossil bone',txt:'Stone-hard and older than the town. Your pup is very proud.'},
  ring:{name:'a lost ring',title:'A lost ring',txt:'A thin gold band with a tiny blue stone. Someone must miss it.'}};
function ensureFinds(S){let f=S.finds;if(!f||typeof f!=='object')f=S.finds={};for(const k of['key','fossil','ring','toys','coins','digs'])f[k]=f[k]|0;return f}

/* little models shared by the meadow (reveal) and the home window sill */
function findModel(kind,H){const T=THREE,g=new T.Group(),M=c=>H.toon({color:c});
  const gold=H.toon({color:0xf3c95a,emissive:0x4a3508});
  if(kind==='coins'){for(let i=0;i<3;i++){const c=H.mk(new T.CylinderGeometry(.08,.08,.02,14),gold,(i-1)*.05,i*.022,0,g);c.rotation.z=(i-1)*.15}}
  else if(kind==='key'){const m=M(0xb08d3a);const r=H.mk(new T.TorusGeometry(.06,.018,6,14),m,-.1,0,0,g);r.rotation.y=PI2;H.mk(new T.BoxGeometry(.2,.025,.025),m,.03,0,0,g);H.mk(new T.BoxGeometry(.025,.06,.025),m,.1,-.03,0,g);H.mk(new T.BoxGeometry(.025,.045,.025),m,.06,-.02,0,g)}
  else if(kind==='fossil'){const m=M(0xe6dcc6);H.mk(new T.CylinderGeometry(.03,.03,.24,8),m,0,0,0,g).rotation.z=Math.PI/2;for(const s of[-1,1])for(const t of[-1,1]){const b=H.mk(H.SPH,m,s*.12,t*.03,0,g);b.scale.setScalar(.045)}}
  else if(kind==='ring'){const r=H.mk(new T.TorusGeometry(.07,.016,8,20),gold,0,0,0,g);const gm=H.mk(new T.OctahedronGeometry(.03,0),H.toon({color:0x5aa0d8,emissive:0x10304a}),0,.085,0,g);gm.scale.y=1.3}
  else if(kind==='toy'){const y=M(0xf3c95a);H.mk(H.SPH,y,0,0,0,g).scale.set(.1,.08,.12);H.mk(H.SPH,y,0,.09,.06,g).scale.setScalar(.06);H.mk(H.SPH,M(0xe0823a),0,.08,.12,g).scale.set(.03,.015,.035)}
  return g}
const PI2=Math.PI/2;
/* home: collectibles on the window sill (sill top ~y1.16, x 0..2.4, z≈-4.85) */
window.HOME_DECOR=window.HOME_DECOR||[];
window.HOME_DECOR.push((group,S,H)=>{const f=S&&S.finds;if(!f)return;let x=.35;
  for(const k of['key','fossil','ring']){if(!f[k])continue;const m=findModel(k,H);m.position.set(x,1.2,-4.83);m.rotation.y=.4;if(k==='ring')m.rotation.x=-.3;group.add(m);x+=.55}
  if(f.toys>0){const m=findModel('toy',H);m.position.set(2.1,1.24,-4.83);m.rotation.y=-.5;group.add(m)}});

window.VENUE_MODULES.push({name:'meadow',build(scene,H,G){
const T=THREE,PI=Math.PI,TAU=PI*2,G0=.08,CX=-69,CZ=-23;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const angDiff=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d};
const today=()=>(G.S&&G.S.lastDay)||new Date().toDateString();
const nm=()=>(G.S&&G.S.name)||'your pup';
const rr=H.rng(77031);
const boxes=[],circles=[],places=[];
const solid=(minX,maxX,minZ,maxZ,h)=>boxes.push({minX,maxX,minZ,maxZ,h});
const BX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,14),SPH=H.SPH,ICO=H.ICO;
const M=c=>H.toon({color:c});const MC={};const MM=c=>MC[c]||(MC[c]=M(c));
const bx=(w,h,d,m,x,y,z,p)=>{const o=H.mk(BX,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.set(w,h,d);return o};
const cy=(r,h,m,x,y,z,p,g)=>{const o=H.mk(g||CYL,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.set(r,h,r);return o};
const ball=(r,m,x,y,z,p,g)=>{const o=H.mk(g||SPH,typeof m==='number'?MM(m):m,x,y,z,p);o.scale.setScalar(r);return o};
function textTex(w,h,draw){const t=H.canvasTex(w,h,draw);
  try{if(document.fonts&&document.fonts.load)document.fonts.load('700 40px Caveat').then(()=>{const c=t.image.getContext('2d');c.clearRect(0,0,w,h);draw(c,w,h);t.needsUpdate=true}).catch(()=>{})}catch(e){}return t}
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function mergeList(list,useWorld){let n=0;const geos=list.map(m=>{const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());g.applyMatrix4(useWorld?m.matrixWorld:m.matrix);n+=g.attributes.position.count;return g});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
  for(const g of geos){P.set(g.attributes.position.array,o*3);if(g.attributes.normal)N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(P,3));bg.setAttribute('normal',new T.BufferAttribute(N,3));bg.setAttribute('uv',new T.BufferAttribute(U,2));bg.computeBoundingSphere();
  const mesh=new T.Mesh(bg,list[0].material);mesh.castShadow=mesh.receiveShadow=true;return mesh}
function bake(root){root.updateMatrixWorld(true);const by=new Map();
  root.traverse(o=>{if(!o.isMesh||o.userData.keep)return;if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(o)});
  const out=new T.Group();by.forEach(list=>{out.add(mergeList(list,true));list.forEach(o=>o.parent&&o.parent.remove(o))});return out}
function bakeLocal(g){const by=new Map();for(const o of g.children.slice())if(o.isMesh){o.updateMatrix();if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(o)}
  by.forEach(list=>{if(list.length<2)return;const m=mergeList(list,false);list.forEach(o=>g.remove(o));g.add(m)})}

function makeNPC(o){const g=new T.Group();g.position.set(o.x,G0,o.z);g.rotation.y=o.yaw||0;
  const skin=MM(o.skin||0xe8b896),shirt=MM(o.shirt),pants=MM(o.pants||0x4a4458);
  for(const s of[-1,1]){cy(.085,.78,pants,s*.11,.39,0,g);ball(.1,0x3a3140,s*.11,.04,.05,g).scale.set(.09,.06,.14)}
  const torso=new T.Group();torso.position.y=.78;g.add(torso);
  cy(1,1,shirt,0,.34,0,torso,new T.CylinderGeometry(.21,.27,1,12)).scale.set(1,.7,1);
  if(o.vest)bx(.44,.5,.4,o.vest,0,.36,.02,torso).scale.set(.46,.52,.44);
  const head=new T.Group();head.position.y=.92;torso.add(head);
  ball(.2,skin,0,0,0,head);ball(.045,skin,0,-.01,.2,head);
  for(const s of[-1,1])ball(.024,0x241c1e,s*.075,.04,.17,head);
  if(o.hair)ball(.205,o.hair,0,.05,-.03,head).scale.set(.205,.17,.2);
  if(o.hat==='straw'){cy(.36,.03,0xe2c37a,0,.13,0,head);cy(.19,.16,0xe2c37a,0,.22,0,head);cy(.195,.04,0xd8634f,0,.17,0,head)}
  const arms=[];for(const s of[-1,1]){const a=new T.Group();a.position.set(s*.26,.6,0);torso.add(a);cy(.06,.56,shirt,0,-.26,0,a);ball(.065,skin,0,-.56,0,a);a.rotation.z=s*.12;arms.push(a)}
  if(o.clip){const c=new T.Group();c.position.set(0,-.5,.12);arms[0].add(c);bx(.22,.3,.02,0xb98a5e,0,0,0,c);bx(.18,.22,.01,0xf6efe2,0,-.01,.012,c);arms[0].rotation.x=-1.1}
  [g,torso,head,...arms].forEach(bakeLocal);
  (o.parent||scene).add(g);
  const npc={g,torso,head,arms,ph:rr()*9,wave:0,cheer:0,
    update(dt,time){const p=G.player,dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.hypot(dx,dz);
      torso.scale.y=1+Math.sin(time*1.6+npc.ph)*.012;
      let ly=Math.sin(time*.4+npc.ph)*.35;if(npc.look){ly=clamp(angDiff(g.rotation.y,Math.atan2(npc.look.x-g.position.x,npc.look.z-g.position.z)),-1.2,1.2)}else if(d<9)ly=clamp(angDiff(g.rotation.y,Math.atan2(dx,dz)),-1.1,1.1);
      head.rotation.y=lerp(head.rotation.y,ly,1-Math.exp(-dt*4));head.rotation.z=Math.sin(time*.7+npc.ph)*.05;
      npc.wave=Math.max(0,npc.wave-dt);const w=npc.wave>0,c=npc.cheer;
      arms[1].rotation.z=lerp(arms[1].rotation.z,w?-2.5+Math.sin(time*9)*.35:c?-2.3:-.12,1-Math.exp(-dt*8));
      if(o.clip)arms[1].rotation.x=w||c?0:-.9+Math.sin(time*6)*.08*(Math.sin(time*.5+npc.ph)>0?1:0);  // scribbling on the clipboard
      g.position.y=G0+(c?Math.abs(Math.sin(time*7))*.1:0)}};
  return npc}

/* ════════════════ THE MEADOW ════════════════ */
const stat=new T.Group();
const mLawn=M(0x9cbf72);mLawn.userData.season='lawn';
const mLeaf=M(0x6f9a55),mLeaf2=M(0x88ad62);mLeaf.userData.season=mLeaf2.userData.season='leaf';
const mWood=M(0x9a6b47),mWood2=M(0xb98a5e),mDark=M(0x5e4336),mInk=M(0x3a3140),mWhite=M(0xf6efe2),mCoral=M(0xd8634f),mTeal=M(0x3f7e8a),mDirt=M(0x8a6446),mStone=M(0xb9b2a6);
const F=15.8,X0=CX-F,X1=CX+F,Z0=CZ-F,Z1=CZ+F;
// lawn over the sidewalk slab
{const g=H.mk(new T.PlaneGeometry(1,1),mLawn,CX,G0+.004,CZ,stat);g.rotation.x=-PI/2;g.scale.set(2*F+.6,2*F+.6,1);g.castShadow=false}
// path from the east gate to the throw line and the sign
{const pm=M(0xd9c7a0);const pth=(x,z,w,d)=>{const m=H.mk(new T.PlaneGeometry(1,1),pm,x,G0+.012,z,stat);m.rotation.x=-PI/2;m.scale.set(w,d,1);m.castShadow=false};
  pth(-55.5,-23,5,3);pth(-56.4,-28.5,2.2,9)}
/* fence: instanced posts + baked rails, gaps on each side */
const GATES={e:[-25.5,-20.5],w:[-25,-21],n:[-71.5,-66.5],s:[-62,-58]};
const posts=[];
function fenceRun(axis,fixed,a,b){// axis 'x' runs along x at z=fixed
  const len=b-a;if(len<.5)return;const n=Math.max(1,Math.round(len/2.2));
  for(let i=0;i<=n;i++){const t=a+len*i/n;posts.push(axis==='x'?[t,fixed]:[fixed,t])}
  for(const y of[.45,.85]){const r=bx(axis==='x'?len:.07,.09,axis==='x'?.07:len,mWood2,axis==='x'?(a+b)/2:fixed,G0+y,axis==='x'?fixed:(a+b)/2,stat)}
  if(axis==='x')solid(a,b,fixed-.12,fixed+.12,1);else solid(fixed-.12,fixed+.12,a,b,1)}
fenceRun('x',Z0,X0,GATES.s[0]);fenceRun('x',Z0,GATES.s[1],X1);
fenceRun('x',Z1,X0,GATES.n[0]);fenceRun('x',Z1,GATES.n[1],X1);
fenceRun('z',X0,Z0,GATES.w[0]);fenceRun('z',X0,GATES.w[1],Z1);
fenceRun('z',X1,Z0,GATES.e[0]);fenceRun('z',X1,GATES.e[1],Z1);
{const im=new T.InstancedMesh(BX,mWood,posts.length),d=new T.Object3D();posts.forEach((p,i)=>{d.position.set(p[0],G0+.5,p[1]);d.scale.set(.14,1,.14);d.updateMatrix();im.setMatrixAt(i,d.matrix)});im.castShadow=true;scene.add(im)}
/* hill (NW) with a little tree */
const HILL={x:-78.5,z:-12.5,r:4.6};
{const h=H.mk(SPH,mLawn,HILL.x,-.2,HILL.z,stat);h.scale.set(HILL.r,1.6,HILL.r);
  cy(.14,1.4,0x7b5b46,HILL.x+.6,1.9,HILL.z-.4,stat);ball(1.0,mLeaf,HILL.x+.6,3.0,HILL.z-.4,stat,ICO);ball(.7,mLeaf2,HILL.x+1.1,3.4,HILL.z-.1,stat,ICO);
  circles.push({x:HILL.x,z:HILL.z,r:HILL.r-.6})}
/* log */
const LOG={x:-66,z:-14};
{const l=cy(.36,3.2,mWood,LOG.x,G0+.34,LOG.z,stat);l.rotation.z=PI/2;const e1=cy(.3,.02,0xd6b48a,LOG.x-1.61,G0+.34,LOG.z,stat);e1.rotation.z=PI/2;const e2=cy(.3,.02,0xd6b48a,LOG.x+1.61,G0+.34,LOG.z,stat);e2.rotation.z=PI/2;
  ball(.16,mLeaf2,LOG.x+.6,G0+.68,LOG.z+.1,stat,ICO);ball(.12,0xd8634f,LOG.x-.8,G0+.66,LOG.z-.05,stat).scale.set(.12,.06,.12);
  solid(LOG.x-1.6,LOG.x+1.6,LOG.z-.38,LOG.z+.38,.7)}
/* shed (NE corner) */
const SHED={x:-57.4,z:-10.6};
{const g=new T.Group();g.position.set(SHED.x,G0,SHED.z);stat.add(g);
  bx(3.2,2.3,2.6,0xb4654c,0,1.15,0,g);
  const rg=new T.CylinderGeometry(1,1,1,3);rg.rotateZ(PI/2);rg.rotateX(-PI/2);const roof=H.mk(rg,MM(0x5f6b70),0,2.3+.45,0,g);roof.scale.set(3.6,.9,1.75);
  bx(1,1.8,.06,0x7a4a36,0,.92,-1.32,g);ball(.05,0xf3c95a,.36,.95,-1.37,g);
  bx(.8,.6,.05,0xc4dfe2,-1.0,1.4,-1.31,g);bx(.9,.08,.12,mWhite,-1.0,1.07,-1.35,g);
  // garden tools + watering can + flower pots by the door
  const r=cy(.025,1.3,mWood,1.0,.65,-1.4,g);r.rotation.z=.12;bx(.3,.05,.06,mInk,1.08,1.28,-1.4,g);
  cy(.15,.25,mTeal,-1.6,.13,-1.5,g);cy(.02,.2,mTeal,-1.45,.22,-1.5,g).rotation.z=-.8;
  for(let i=0;i<2;i++){cy(.15,.25,0xc4704a,1.6-i*.35,.13,-1.6,g,new T.CylinderGeometry(1,.75,1,10));ball(.17,[0xf2a3b5,0xf3c95a][i],1.6-i*.35,.33,-1.6,g,ICO)}}
solid(SHED.x-1.65,SHED.x+1.65,SHED.z-1.35,SHED.z+1.35,2.6);
/* sign at the east gate */
const SIGN={x:-54.4,z:-26.6};
{const g=new T.Group();g.position.set(SIGN.x,G0,SIGN.z);g.rotation.y=PI/2;stat.add(g);
  for(const s of[-.75,.75])bx(.12,1.7,.12,mWood,s,.85,0,g);
  const p=H.mk(new T.PlaneGeometry(1,1),H.toon({map:textTex(512,256,(c,w,h)=>{c.fillStyle='#7a5238';rrect(c,0,0,w,h,26);c.fill();c.fillStyle='#e9d6b0';rrect(c,10,10,w-20,h-20,20);c.fill();
    c.fillStyle='#3a3140';c.font='700 84px Caveat, cursive';c.textAlign='center';c.textBaseline='middle';c.fillText('Sniffing Meadow',w/2,h/2-22);c.font='700 42px Caveat, cursive';c.fillStyle='#d8634f';c.fillText('dig gently · fill your holes',w/2,h/2+50)})}),0,1.35,.07,g);
  p.scale.set(1.9,.95,1);bx(2,1.05,.1,mWood,0,1.35,0,g)}
circles.push({x:SIGN.x,z:SIGN.z-.75,r:.15},{x:SIGN.x,z:SIGN.z+.75,r:.15});
/* contest field: throw line, distance pennants, judge's table + umbrella, scoreboard */
const LINE_X=-57.5,FZ=-33.2,mFaint=H.toon({color:0xe8e2cf,transparent:true,opacity:.55});
{const l=H.mk(new T.PlaneGeometry(1,1),mWhite,LINE_X,G0+.014,FZ,stat);l.rotation.x=-PI/2;l.scale.set(.12,8,1);l.castShadow=false}
for(const d of[5,10,15,20,25]){const x=LINE_X-d,g=new T.Group();g.position.set(x,G0,-37.6);stat.add(g);cy(.03,1.2,mInk,0,.6,0,g);
  const f=H.mk(new T.PlaneGeometry(.62,.42),H.toon({map:textTex(128,96,(c,w,h)=>{c.fillStyle=d%10?'#3f7e8a':'#d8634f';c.beginPath();c.moveTo(0,0);c.lineTo(w,h/2);c.lineTo(0,h);c.fill();c.fillStyle='#fff';c.font='800 34px Nunito, sans-serif';c.textBaseline='middle';c.fillText(d+'m',8,h/2)}),side:T.DoubleSide,transparent:true}),.32,1.0,0,g);
  f.userData.keep=1;f.castShadow=false;
  const ln=H.mk(new T.PlaneGeometry(1,1),mFaint,x,G0+.012,FZ,stat);ln.rotation.x=-PI/2;ln.scale.set(.06,7,1);ln.castShadow=false}
const JUDGE={x:-55.6,z:-36.4};
{const g=new T.Group();g.position.set(JUDGE.x+.9,G0,JUDGE.z+.2);stat.add(g);bx(1.1,.06,.7,mWhite,0,.75,0,g);for(const a of[-.45,.45])for(const b of[-.28,.28])bx(.05,.75,.05,mInk,a,.375,b,g);
  bx(.3,.03,.22,0xf6efe2,-.15,.8,0,g);cy(.05,.12,mCoral,.3,.84,.1,g);  // papers + cup
  cy(.03,2.3,mInk,.1,1.15,0,g);const um=H.mk(new T.ConeGeometry(1,1,10),H.toon({map:H.canvasTex(128,16,(c,w,h)=>{for(let i=0;i<10;i++){c.fillStyle=i%2?'#f6efe2':'#d8634f';c.fillRect(i*w/10,0,w/10+1,h)}})}),.1,2.35,0,g);um.scale.set(1.3,.5,1.3)}
solid(JUDGE.x+.3,JUDGE.x+1.5,JUDGE.z-.2,JUDGE.z+.6,1);
let sbDraw=null;const sbTex=textTex(256,160,(c,w,h)=>sbDraw&&sbDraw(c,w,h));
function drawBoard(){const S=G.S||{},m=S.meadow||{};sbDraw=(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#2f4a3a';rrect(c,0,0,w,h,14);c.fill();c.strokeStyle='#b98a5e';c.lineWidth=8;rrect(c,4,4,w-8,h-8,12);c.stroke();
  c.fillStyle='#f6efe2';c.textAlign='center';c.font='700 34px Caveat, cursive';c.fillText('Frisbee distance',w/2,40);c.font='700 26px Caveat, cursive';c.fillText('Best catch ever',w/2,80);
  c.font='800 38px Nunito, sans-serif';c.fillStyle='#f3c95a';c.fillText((m.fbBest?m.fbBest.toFixed(1):'–')+' m',w/2,128)};
  const c=sbTex.image.getContext('2d');sbDraw(c,256,160);sbTex.needsUpdate=true}
{const g=new T.Group();g.position.set(-55.2,G0,-38.4);stat.add(g);for(const s of[-.7,.7])bx(.1,2,.1,mWood,s,1,0,g);bx(1.6,1.05,.08,mWood,0,1.45,0,g);
  const b=H.mk(new T.PlaneGeometry(1.5,.95),H.toon({map:sbTex}),0,1.45,.05,g);b.userData.keep=1;b.castShadow=false}
solid(-56,-54.4,-38.6,-38.2,2);
/* hay bales for spectators */
for(const[x,z]of[[-60.5,-38.2],[-64.5,-38.2]]){const b=bx(1.3,.55,.7,0xe2c37a,x,G0+.28,z,stat);bx(1.32,.04,.04,0xb9925a,x,G0+.4,z+.36,stat);solid(x-.65,x+.65,z-.35,z+.35,.55)}

/* wildflowers + grass tufts (instanced), seasonal recolour */
const keepOut=(x,z,m)=>{if(Math.hypot(x-HILL.x,z-HILL.z)<HILL.r+m-.4)return true;for(const b of boxes)if(x>b.minX-m&&x<b.maxX+m&&z>b.minZ-m&&z<b.maxZ+m)return true;
  if(Math.abs(z-FZ)<3.2&&x<LINE_X+.5)return true;if(x>-58&&z>-26&&z<-19.5)return true;return false};
const FLN=320,flw=new T.InstancedMesh(ICO,H.toon({color:0xffffff}),FLN),stem=new T.InstancedMesh(new T.CylinderGeometry(.008,.01,1,4),mLeaf,FLN),tuft=new T.InstancedMesh(new T.ConeGeometry(.07,.34,4),mLeaf2,260);
const flwPos=[];{const d=new T.Object3D();let k=0;while(k<FLN){const x=X0+.5+rr()*(2*F-1),z=Z0+.5+rr()*(2*F-1);if(keepOut(x,z,.3)&&!(Math.abs(z-FZ)<3.2&&rr()<.15))continue;
    const s=.05+rr()*.04,hh=.14+rr()*.16;flwPos.push([x,z]);d.rotation.set(0,0,0);d.position.set(x,G0+hh/2,z);d.scale.set(1,hh,1);d.updateMatrix();stem.setMatrixAt(k,d.matrix);d.position.set(x,G0+hh,z);d.scale.set(s,s*.6,s);d.updateMatrix();flw.setMatrixAt(k,d.matrix);k++}
  k=0;while(k<260){const x=X0+.4+rr()*(2*F-.8),z=Z0+.4+rr()*(2*F-.8);if(keepOut(x,z,.2))continue;d.position.set(x,G0+.15,z);d.rotation.set((rr()-.5)*.4,0,(rr()-.5)*.4);d.scale.set(1,.6+rr()*.8,1);d.updateMatrix();tuft.setMatrixAt(k,d.matrix);k++}
  flw.castShadow=stem.castShadow=tuft.castShadow=false;scene.add(flw,stem,tuft)}
const FPAL={spring:[0xf2a3b5,0xffffff,0xf3c95a,0xb39ad6,0xe8a0c8],summer:[0xf3c95a,0xd8634f,0xffffff,0x6d8fb3,0xf2a3b5],autumn:[0xe0823a,0xc8463a,0xf3c95a,0xb06a3a,0xe9d6b0],winter:[0xffffff,0xe8eef2,0xdfe6ea,0xffffff,0xc8d6de]};
let fSeason='';function paintFlowers(season){fSeason=season;const pal=FPAL[season]||FPAL.summer;const r=H.rng(5);for(let i=0;i<FLN;i++)flw.setColorAt(i,new T.Color(pal[(r()*pal.length)|0]));flw.instanceColor.needsUpdate=true;
  flw.visible=stem.visible=season!=='winter';bfly.visible=season!=='winter'}
/* butterflies */
const NB=7,bfly=new T.InstancedMesh((()=>{const g=new T.PlaneGeometry(.22,.14);g.rotateX(-PI/2);return g})(),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),NB);
const bf=[];{const pal=[0xf3c27a,0xffffff,0xe78a6a,0xb9a6e0];for(let i=0;i<NB;i++){bf.push({c:flwPos[(rr()*flwPos.length)|0].slice(),ph:rr()*9,r:1+rr()*2});bfly.setColorAt(i,new T.Color(pal[i%4]))}bfly.instanceColor.needsUpdate=true;bfly.frustumCulled=false;scene.add(bfly)}
const dmy=new T.Object3D();
function updBfly(time){for(let i=0;i<NB;i++){const b=bf[i],a=time*.6+b.ph;dmy.position.set(b.c[0]+Math.cos(a)*b.r,G0+.7+Math.sin(time*1.7+b.ph)*.3,b.c[1]+Math.sin(a*1.3)*b.r);dmy.rotation.set(0,-a,0);dmy.scale.set(Math.abs(Math.sin(time*14+b.ph))*.9+.15,1,1);dmy.updateMatrix();bfly.setMatrixAt(i,dmy.matrix)}bfly.instanceMatrix.needsUpdate=true}
paintFlowers('summer');

scene.add(bake(stat));scene.add(stat);

/* judge */
const judge=makeNPC({x:JUDGE.x,z:JUDGE.z,yaw:-PI/2-.5,shirt:0xf6efe2,vest:0x3f7e8a,pants:0x6b5a48,hat:'straw',skin:0xf1c9a5,hair:0x9a8a7a,clip:1});
const JN='Judge Hazel';
places.push({id:'contest',name:'Frisbee contest',x:-56.2,z:-33.6,r:2.6,prompt:()=>fb?'':`Frisbee contest with ${JN}`});
places.push({id:'hunt',name:'Sniffing Meadow',x:-54.6,z:-23,r:3,prompt:()=>{const n=spotsLeft();return hunt?'Stop the treasure hunt':n?`Treasure hunt · ${n} buried thing${n>1?'s':''} left today`:'Treasure hunt · all dug up for today'}});
const digPlace={id:'dig',name:'Dig spot',x:-54.6,z:-23,r:0,noLabel:true,prompt:'Dig here!'};places.push(digPlace);

/* ════════════════ SAVE ════════════════ */
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function mSave(){const S=G.S;let o=S.meadow;if(!o||typeof o!=='object')o=S.meadow={};const d=today();
  if(o.day!==d||!Array.isArray(o.spots)){o.day=d;o.fb=0;const r=H.rng(hashStr(d)|0),sp=[];let guard=0;
    while(sp.length<4&&guard++<500){const x=X0+2+r()*(2*F-4),z=Z0+3+r()*(2*F-5);if(keepOut(x,z,1.6))continue;if(z<-28.5)continue;if(sp.some(p=>Math.hypot(p[0]-x,p[1]-z)<5))continue;sp.push([+x.toFixed(2),+z.toFixed(2),0])}
    o.spots=sp}
  o.fb=o.fb|0;o.fbBest=+o.fbBest||0;return o}
const spotsLeft=()=>mSave().spots.filter(s=>!s[2]).length;

/* holes (dug today) */
const NH=4,holeIM=new T.InstancedMesh(new T.CylinderGeometry(.42,.48,.04,14),MM(0x5a4030),NH),moundIM=new T.InstancedMesh(new T.SphereGeometry(1,10,6,0,TAU,0,PI/2),mDirt,NH);
holeIM.frustumCulled=moundIM.frustumCulled=false;scene.add(holeIM,moundIM);
const patch=H.mk(new T.CircleGeometry(.55,16),H.toon({color:0x9a7656,transparent:true,opacity:.0,depthWrite:false}),0,G0+.02,0,scene);patch.rotation.x=-PI/2;patch.castShadow=false;patch.visible=false;
function layHoles(){const o=mSave();for(let i=0;i<NH;i++){const s=o.spots[i];if(s&&s[2]){dmy.rotation.set(0,0,0);dmy.position.set(s[0],G0+.01,s[1]);dmy.scale.setScalar(1);dmy.updateMatrix();holeIM.setMatrixAt(i,dmy.matrix);
      dmy.position.set(s[0]+.55,G0,s[1]+.2);dmy.scale.set(.42,.18,.32);dmy.updateMatrix();moundIM.setMatrixAt(i,dmy.matrix)}else{dmy.scale.setScalar(0);dmy.updateMatrix();holeIM.setMatrixAt(i,dmy.matrix);moundIM.setMatrixAt(i,dmy.matrix)}}
  holeIM.instanceMatrix.needsUpdate=moundIM.instanceMatrix.needsUpdate=true}
let holesDay='';

/* ════════════════ HUD / CSS ════════════════ */
let css=false;function injectCSS(){if(css)return;css=true;const s=document.createElement('style');s.textContent=`
.mdHud{position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;background:rgba(246,239,226,.94);box-shadow:0 4px 18px rgba(58,49,64,.2);font:800 14px Nunito,sans-serif;color:#3a3140;white-space:nowrap;pointer-events:none}
.mdHud b{font:700 22px Caveat,cursive;color:#3f7e8a;margin:0 4px}.mdHud b.w2{color:#e0a64a}.mdHud b.w3{color:#d8634f}
#mdFind{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%) scale(.9);z-index:40;padding:18px 24px;border-radius:20px;background:rgba(246,239,226,.97);box-shadow:0 10px 40px rgba(58,49,64,.3);text-align:center;color:#3a3140;opacity:0;transition:all .35s;pointer-events:none;max-width:min(380px,88vw)}
#mdFind.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#mdFind h2{margin:0;font:700 34px Caveat,cursive;color:#d8634f}#mdFind p{margin:6px 0 0;font:600 14px/1.4 Nunito,sans-serif}
#fbHud{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);width:min(560px,94vw);z-index:30;padding:10px 14px 12px;border-radius:20px;background:rgba(246,239,226,.95);box-shadow:0 8px 30px rgba(58,49,64,.25);font-family:Nunito,sans-serif;color:#3a3140;user-select:none}
#fbHud .top{display:flex;justify-content:space-between;align-items:baseline;margin:0 4px 6px}#fbHud .ttl{font:700 26px Caveat,cursive;color:#d8634f}#fbHud .sc{font:800 13px Nunito,sans-serif}
#fbHud .bar{position:relative;height:26px;border-radius:13px;background:#e9dfcc;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(70,55,50,.15)}
#fbHud .zone{position:absolute;top:0;bottom:0;left:78%;width:15%;background:rgba(243,201,90,.75)}#fbHud .fill{position:absolute;left:0;top:0;bottom:0;width:0;background:#3f7e8a;border-radius:13px}
#fbHud .msg{text-align:center;font:700 23px Caveat,cursive;min-height:28px;margin-top:6px}
#fbHud button.go{appearance:none;display:block;margin:8px auto 0;border:0;border-radius:14px;background:#d8634f;color:#fff;font:800 15px Nunito,sans-serif;min-height:46px;padding:0 22px;cursor:pointer;touch-action:none}
#fbHud .x{position:absolute;right:6px;top:4px;border:0;background:none;font:700 22px Nunito;color:#7a6e74;cursor:pointer;width:36px;height:36px}`;document.head.appendChild(s)}
function el(tag,txt,cls,parent){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e}
let hud=null;function setHud(html){injectCSS();if(html===null){if(hud){hud.remove();hud=null}return}if(!hud)hud=el('div',null,'mdHud',document.body);if(hud.innerHTML!==html)hud.innerHTML=html}
let findEl=null,findT=0;function showFind(title,txt){injectCSS();if(!findEl){findEl=el('div',null,null,document.body);findEl.id='mdFind'}findEl.innerHTML='';el('h2',title,null,findEl);el('p',txt,null,findEl);void findEl.offsetWidth;findEl.classList.add('on');findT=4.2}

/* ════════════════ TREASURE HUNT ════════════════ */
const inMeadow=(x,z)=>x>X0-1&&x<X1+1&&z>Z0-1&&z<Z1+1;
let hunt=null;
const reveal={g:null,t:0,on:false,models:{}};
function startHunt(){if(spotsLeft()===0){G.toast(`Nothing left to find today. ${nm()} will sniff out new treasures tomorrow.`);return}
  if(G.dogState&&G.dogState()==='script'){G.toast(`${nm()} is busy right now.`);return}
  hunt={phase:'sniff',spot:null,u:0,w:0,puff:0};G.toast(`${nm()} puts their nose to the ground… Walk around and watch that tail!`);G.sfx('bark');
  G.moment('meadow-first',`${nm()} went treasure sniffing in the meadow for the first time.`);
  G.dogScript({type:'drive',tick:huntTick,anim:huntAnim,then:()=>{G.dogFree()}})}
function stopHunt(msg){if(!hunt)return;hunt=null;setHud(null);digPlace.r=0;patch.visible=false;if(G.dogState&&G.dogState()==='script')try{G.dogFree()}catch(e){}if(msg)G.toast(msg)}
function nearestSpot(x,z){let b=null,bd=1e9;for(const s of mSave().spots){if(s[2])continue;const d=Math.hypot(s[0]-x,s[1]-z);if(d<bd){bd=d;b=s}}return[b,bd]}
function steerTo(D,x,z,spd,dt){const dx=x-D.x,dz=z-D.z,d=Math.hypot(dx,dz);if(d<.12){D.spd=0;return d}const want=Math.atan2(dx,dz),df=angDiff(D.yaw,want);D.yaw+=clamp(df,-6*dt,6*dt);
  const s=Math.min(spd,d*2.2+.3)*Math.max(.15,Math.cos(df));D.spd=lerp(D.spd,s,1-Math.exp(-dt*6));D.steered=true;return d}
function huntTick(dt,D,t,time){const h=hunt;if(!h)return true;h.u+=dt;const p=G.player;D.y=0;
  if(h.phase==='sniff'){const[s,ds]=nearestSpot(p.x,p.z);if(!s){stopHunt();return true}
    const w=clamp(1-ds/18,0,1);h.w=lerp(h.w,w,1-Math.exp(-dt*3));
    const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);let tx=p.x+fx*2.2,tz=p.z+fz*2.2;const k=h.w*h.w*.7;tx=lerp(tx,s[0],k);tz=lerp(tz,s[1],k);
    // wander a little side to side, nose down
    tx+=Math.sin(time*1.3)*.8;tz+=Math.cos(time*1.1)*.8;
    const d=steerTo(D,tx,tz,3.4,dt);
    t.by=.42;t.bp=.2;t.np=1.2;t.hp=.4;t.l=[-.5,-.5,-.1,-.1];if(D.spd>1.5)t.np=.9;
    t.wag=.3+h.w*1.0;t.wsp=5+h.w*20;t.ear=h.w*.6;
    h.puff-=dt*(1+h.w*7);if(h.puff<0){h.puff=1;G.emit('dust',V(D.x+Math.sin(D.yaw)*.55,.08,D.z+Math.cos(D.yaw)*.55),1,{size:.14+h.w*.12,up:.25,g:0,life:.7,spread:.4})}
    const word=h.w<.2?['Cold','w1']:h.w<.45?['Cool','w1']:h.w<.65?['Warm','w2']:h.w<.82?['Warmer','w2']:['Hot!','w3'];
    setHud(`Treasure hunt <b class="${word[1]}">${word[0]}</b> ${spotsLeft()} left today`);
    if((ds<3||Math.hypot(D.x-s[0],D.z-s[1])<2)&&D.spd<4.5){h.phase='run';h.spot=s;h.u=0;G.sfx('bark')}
    if(!inMeadow(p.x,p.z)){stopHunt('The trail goes cold outside the meadow.');return true}
    return false}
  const s=h.spot,dirx=s[0]-D.x,dirz=s[1]-D.z;
  if(h.phase==='run'){const a=Math.atan2(p.x-s[0],p.z-s[1]);const px=s[0]+Math.sin(a)*.85,pz=s[1]+Math.cos(a)*.85;const d=steerTo(D,px,pz,4.5,dt);t.tng=1;t.wag=1.3;t.wsp=22;
    if(d<.2||h.u>4){h.phase='point';h.u=0;D.spd=0;h.px=D.x;h.pz=D.z;digPlace.x=s[0];digPlace.z=s[1];digPlace.r=3.6;patch.position.set(s[0],G0+.02,s[1]);patch.visible=true;
      setHud(`Treasure hunt <b class="w3">Here!</b> ${nm()} is pointing. Press E or click the spot to dig.`)}return false}
  if(h.phase==='point'){D.spd=0;D.x=h.px;D.z=h.pz;D.yaw+=angDiff(D.yaw,Math.atan2(dirx,dirz))*Math.min(1,dt*8);t.by=.46;t.bp=.06;t.np=.25;t.hp=.05;t.ear=.8;t.wag=0;t.wsp=4;
    patch.material.opacity=Math.min(.75,patch.material.opacity+dt*1.5);
    if(Math.hypot(p.x-s[0],p.z-s[1])>9){h.phase='sniff';h.u=0;digPlace.r=0;patch.visible=false;patch.material.opacity=0}return false}
  if(h.phase==='walkdig'){const d=steerTo(D,s[0]-Math.sin(D.yaw)*.35,s[1]-Math.cos(D.yaw)*.35,2,dt);if(d<.15||h.u>2){h.phase='dig';h.u=0;D.spd=0}return false}
  if(h.phase==='dig'){D.spd=0;D.yaw+=angDiff(D.yaw,Math.atan2(dirx,dirz))*Math.min(1,dt*8);t.by=.36;t.bp=.38;t.np=.6;t.hp=.2;t.l=[-.4,-.4,.15,.15];t.wag=1.2;t.wsp=18;t.ear=.4;
    h.puff-=dt*9;if(h.puff<0){h.puff=1;const bp=V(D.x-Math.sin(D.yaw)*.2,.15,D.z-Math.cos(D.yaw)*.2);G.emit('crumb',bp,2,{size:.08,up:1.4,g:-5,life:.7,spread:1.2});if(Math.random()<.5)G.emit('dust',bp,1,{size:.3,up:.3,g:0,life:.8})}
    if(((h.u*3)|0)!==(((h.u-dt)*3)|0))G.sfx('crunch');
    patch.material.opacity=Math.max(0,.75-h.u*.4);
    if(h.u>2.4){h.phase='reveal';h.u=0;patch.visible=false;digUp(s)}return false}
  if(h.phase==='reveal'){D.spd=0;t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.1;t.wag=1.3;t.wsp=18;t.tng=1;t.ear=.5;
    D.yaw+=angDiff(D.yaw,Math.atan2(p.x-D.x,p.z-D.z))*Math.min(1,dt*4);
    if(h.u>2.4){if(spotsLeft()>0){h.phase='sniff';h.u=0;G.toast(`${nm()} is already sniffing for the next one…`)}else{stopHunt(`That's everything for today. Fresh smells tomorrow!`);return true}}return false}
  return false}
function huntAnim(rig,dt,time){const h=hunt;if(!h)return;
  if(h.phase==='point'){rig.legs[0].rotation.x=-1.25;rig.tail.rotation.set(-1.55,0,0)}
  if(h.phase==='dig'){const a=Math.sin(time*26);rig.legs[0].rotation.x=-.5+a*.7;rig.legs[1].rotation.x=-.5-a*.7}
  if(h.phase==='sniff'&&hunt.w>.6)rig.head.rotation.z=Math.sin(time*9)*.12}
function doDig(){const h=hunt;if(!h||h.phase!=='point')return;h.phase='walkdig';h.u=0;digPlace.r=0;G.toast(`Dig, ${nm()}, dig!`);setHud(`Treasure hunt <b class="w2">Digging…</b>`)}
function digUp(s){const o=mSave(),f=ensureFinds(G.S);s[2]=1;f.digs++;layHoles();
  const unfound=['key','fossil','ring'].filter(k=>!f[k]);const r=Math.random();let kind,title,txt;
  if(unfound.length&&r<.24){kind=unfound[(Math.random()*unfound.length)|0];f[kind]=1;title=RARE[kind].title;txt=RARE[kind].txt;
    G.moment('find-'+kind,`${nm()} dug up ${RARE[kind].name} in the Sniffing Meadow.`);G.bond(1.5,'treasure');showFind(title+'!',txt+' (It will sit on your windowsill at home.)');try{G.refreshHome()}catch(e){}G.sfx('chime')}
  else if(r<.36){kind='toy';f.toys++;title='A squeaky rubber duck!';txt=`${nm()} squeaks it about forty times.`;showFind(title,txt);G.bond(1,'toy');G.sfx('bark');if(f.toys===1){try{G.refreshHome()}catch(e){}}
    G.moment('find-toy',`${nm()} dug up a squeaky rubber duck and would not let go of it.`)}
  else{kind='coins';const n=2+Math.floor(Math.pow(Math.random(),1.7)*9);f.coins+=n;G.earn(n,'buried coins');G.bond(.4,'treasure')}
  const g=reveal.models[kind]||(reveal.models[kind]=findModel(kind,H));if(reveal.g&&reveal.g!==g)scene.remove(reveal.g);reveal.g=g;g.position.set(s[0],G0,s[1]);g.scale.setScalar(kind==='coins'?2.2:2.6);scene.add(g);reveal.t=0;reveal.on=true;
  G.emit('spark',V(s[0],.5,s[1]),6,{size:.16,spread:1,up:1})}
function updReveal(dt){if(!reveal.on)return;reveal.t+=dt;const k=reveal.t,g=reveal.g;g.position.y=G0+Math.min(1,k/.6)*1.1+Math.sin(k*3)*.05;g.rotation.y+=dt*2.5;
  if(k>2.6){const s=Math.max(0,1-(k-2.6)*3);g.scale.multiplyScalar(s>0?.9:0);if(s<=0){scene.remove(g);reveal.on=false}}}

/* ════════════════ FRISBEE CONTEST ════════════════ */
let fb=null;
const disc=new T.Group();{const m=H.mk(new T.CylinderGeometry(.15,.13,.035,18),M(0x3f7e8a),0,0,0,disc);H.mk(new T.TorusGeometry(.14,.012,6,20),M(0xf3c95a),0,.012,0,disc).rotation.x=PI/2;disc.visible=false;scene.add(disc)}
const START={x:LINE_X+.7,z:FZ+.6},THROW_FROM=V(LINE_X+1.1,1.35,FZ-.2);
function openContest(){const o=mSave(),left=Math.max(0,3-o.fb);judge.wave=1.4;
  const body=G.sheet(`${JN}'s Frisbee Contest`,`“Three throws, best catch counts. Only clean catches score!”`);if(!body){startContest();return}
  const p=el('p',null,null,body);p.style.cssText='margin:4px 0 8px;font:600 14px/1.45 Nunito,sans-serif';
  p.textContent=`Hold Space (or the button) and let go while the meter is in the gold zone. Longer throws pay more, but they are harder for ${nm()} to catch. Catch practice helps (${Math.round(((G.S.skill||{}).catch||0)*100)}%).`;
  el('p',left>0?`${left} paid contest${left>1?'s':''} left today · your record ${o.fbBest?o.fbBest.toFixed(1)+' m':'none yet'}`:'No prize money left today, but you can still throw for fun.','plSub',body);
  const go=el('button','Step up to the line','plIt plWish',body);go.type='button';go.onclick=()=>{G.closeSheet();startContest()};
  const no=el('button','Not now','plSkip',body);no.type='button';no.onclick=()=>G.closeSheet()}
function startContest(){if(fb)return;if(G.dogState&&G.dogState()==='script'){if(hunt)stopHunt();else{G.toast(`${nm()} is busy right now.`);return}}
  injectCSS();fb={i:0,res:[],phase:'aim',hold:false,ht:0,power:0,u:0,el:null};G.lockInput(true);
  const d=G.dogPos();if(Math.hypot(d.x-START.x,d.z-START.z)>25)G.setDog(START.x+1.5,START.z);
  G.camHold(V(LINE_X+3.2,1.75,FZ+.9),V(LINE_X-12,.8,FZ));
  const h=el('div',null,null,document.body);h.id='fbHud';fb.el=h;const top=el('div',null,'top',h);fb.ttl=el('span','Throw 1 of 3','ttl',top);fb.sc=el('span','Best catch: –','sc',top);
  const x=el('button','×','x',h);x.type='button';x.setAttribute('aria-label','Leave the contest');x.onclick=()=>endContest(true);
  const bar=el('div',null,'bar',h);el('div',null,'zone',bar);fb.fill=el('div',null,'fill',bar);fb.msg=el('div',`${nm()} is ready…`,'msg',h);
  const go=el('button','Hold to throw','go',h);go.type='button';fb.go=go;
  go.addEventListener('pointerdown',e=>{e.preventDefault();holdOn()});['pointerup','pointerleave','pointercancel'].forEach(ev=>go.addEventListener(ev,e=>{if(fb&&fb.hold)holdOff()}));
  addEventListener('keydown',fbKey,true);addEventListener('keyup',fbKeyUp,true);
  G.dogScript({type:'drive',look:true,tick:fbTick,anim:fbAnim,then:()=>{G.dogFree()}})}
function fbKey(e){if(!fb)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();endContest(true);return}if(e.key===' '){e.preventDefault();e.stopPropagation();if(!e.repeat)holdOn()}}
function fbKeyUp(e){if(!fb)return;if(e.key===' '){e.preventDefault();e.stopPropagation();holdOff()}}
function holdOn(){if(!fb||fb.phase!=='aim'||fb.hold)return;fb.hold=true;fb.ht=0}
function holdOff(){if(!fb||!fb.hold)return;fb.hold=false;if(fb.phase!=='aim')return;
  const p=fb.power,eff=p<=.93?p:.93-(p-.93)*5;const dist=clamp(4+22*eff+(Math.random()-.5)*1.2,3,27);const drift=(Math.random()-.5)*(p>.93?3.5:1.4);
  const sk=((G.S.skill||{}).catch)||0,lv=G.level?G.level():0;const chance=clamp(.5+.4*sk+.03*lv-Math.max(0,dist-14)*.018,.25,.95);
  fb.cur={dist,L:V(LINE_X-dist,0,FZ+drift),T:.75+dist/12.5,s:0,catch:Math.random()<chance,caught:false,landed:false};fb.phase='fly';fb.u=0;
  disc.visible=true;disc.position.copy(THROW_FROM);G.sfx('whoosh');fb.msg.textContent=p>.93?'Oof, a wobbly one!':p>.78?'What a throw!':'Off it goes…';fb.fill.style.width='0%'}
function discAt(c,s,out){out.lerpVectors(THROW_FROM,V(c.L.x,.12,c.L.z),s);out.y=lerp(THROW_FROM.y,.12,s)+Math.sin(s*PI)*(.7+c.dist*.05);return out}
const _v=new T.Vector3(),_w=new T.Vector3();
function fbTick(dt,D,t,time){const f=fb;if(!f)return true;f.u+=dt;
  if(f.phase==='aim'||f.phase==='result'){const d=steerTo(D,START.x,START.z,3,dt);D.y=0;if(d<.2){D.spd=0;D.yaw+=angDiff(D.yaw,-PI/2)*Math.min(1,dt*6);t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.1}
    t.wag=f.hold?1.3:.8;t.wsp=f.hold?20:10;t.ear=f.hold?.7:.3;t.tng=f.hold?1:0;return false}
  const c=f.cur;
  if(f.phase==='fly'){c.s=Math.min(1,f.u/c.T);if(!c.caught){discAt(c,c.s,disc.position);disc.rotation.set(-.15,time*18,0)}
    const sc=.9,ct=c.T*sc;discAt(c,sc,_v);// rendezvous point
    if(!c.caught){const rem=Math.max(.05,ct-f.u);const d=Math.hypot(_v.x-D.x,_v.z-D.z);const want=Math.atan2(_v.x-D.x,_v.z-D.z);D.yaw+=clamp(angDiff(D.yaw,want),-8*dt,8*dt);
      D.spd=f.u<.18?0:clamp(d/rem,0,12.5);D.steered=true;t.tng=1;t.ear=-.3;
      if(c.catch&&!c.jump&&f.u>ct-.35){c.jump=f.u}
      if(c.jump){const q=(f.u-c.jump)/.6;D.y=Math.max(0,Math.sin(clamp(q,0,1)*PI)*.75);t.l=[-.9,-.9,.7,.7];t.ear=1;if(q>=1)D.y=0}
      if(c.catch&&f.u>=ct){c.caught=true;c.at=Math.abs(D.x-LINE_X);G.sfx('bark');G.emit('spark',V(D.x,D.y+.8,D.z),5,{size:.15,spread:.8})}
      if(!c.catch&&c.s>=1){c.landed=true;f.phase='fetch';f.u=0;G.emit('dust',V(disc.position.x,.08,disc.position.z),3,{size:.25,up:.3,g:0,life:.6});f.msg.textContent=`Dropped! ${nm()} skids past it.`;f.res.push(0);updSc()}}
    else{D.spd=lerp(D.spd,0,1-Math.exp(-dt*2));D.steered=true;if(c.jump){const q=(f.u-c.jump)/.6;D.y=Math.max(0,Math.sin(clamp(q,0,1)*PI)*.75);if(q>=1){D.y=0;c.jump=0}}
      if(D.spd<.6&&!c.jump){f.phase='return';f.u=0;f.res.push(+c.at.toFixed(1));updSc();f.msg.textContent=`Caught at ${c.at.toFixed(1)} m!`;judge.cheer=1;setTimeout(()=>{judge.cheer=0},1200)}}
    if(c.caught)holdDisc();
    G.camHold(V(LINE_X+3.2,1.9,FZ+.9),V(lerp(disc.position.x,D.x,.4),.6,lerp(disc.position.z,D.z,.4)));return false}
  if(f.phase==='fetch'){const d=steerTo(D,disc.position.x,disc.position.z,4,dt);t.np=1.1;t.hp=.4;if(d<.5){f.phase='return';f.u=0}G.camHold(V(LINE_X+3.2,1.9,FZ+.9),V(D.x,.5,D.z));return false}
  if(f.phase==='return'){holdDisc();const d=steerTo(D,START.x,START.z,5,dt);t.tng=1;t.wag=1.2;t.wsp=16;G.camHold(V(LINE_X+3.2,1.9,FZ+.9),V(lerp(D.x,LINE_X-6,.5),.6,D.z));
    if(d<.35||f.u>8){disc.visible=false;f.i++;if(f.i>=3){f.phase='result';f.u=0;contestResult()}else{f.phase='aim';f.u=0;f.ttl.textContent=`Throw ${f.i+1} of 3`;f.msg.textContent='Hold… and let go in the gold!';G.camHold(V(LINE_X+3.2,1.75,FZ+.9),V(LINE_X-12,.8,FZ))}}return false}
  return false}
function fbAnim(rig){if(fb&&fb.phase==='fly'&&fb.cur&&fb.cur.jump)rig.neck.rotation.x=-.5}
function holdDisc(){try{const dg=G.dog();dg.mouth.getWorldPosition(disc.position);dg.head.getWorldQuaternion(disc.quaternion);disc.rotateX(PI/2)}catch(e){}}
function updSc(){const b=Math.max(0,...fb.res);fb.sc.textContent='Best catch: '+(b>0?b.toFixed(1)+' m':'–')}
function contestResult(){const f=fb,o=mSave(),best=Math.max(0,...f.res);const paid=o.fb<3;o.fb++;
  let pay=best>0?Math.round(clamp(3+best*.6,3,18)):1;
  if(best>o.fbBest){if(o.fbBest>0)G.moment('fb-record',`${nm()} set a new meadow record: a ${best.toFixed(1)} m catch!`);o.fbBest=best;drawBoard()}
  if(best>=20)G.moment('fb-20',`${nm()} caught a frisbee more than 20 metres out. ${JN} dropped her clipboard.`);
  G.moment('fb-first',`${nm()}'s first frisbee contest at the Sniffing Meadow.`);
  f.msg.textContent=best>0?`${JN}: “Best catch ${best.toFixed(1)} metres!”`:`${JN}: “No clean catches, but what enthusiasm!”`;judge.wave=2;
  if(paid)setTimeout(()=>G.earn(pay,best>0?`frisbee prize · ${best.toFixed(1)} m`:'a consolation biscuit coin'),700);else setTimeout(()=>G.toast('Great throwing! (The prize tin is empty for today.)'),700);
  G.bond(best>0?1.2:.6,'frisbee');
  setTimeout(()=>{if(fb===f)endContest(false)},3200)}
function endContest(abort){const f=fb;if(!f)return;fb=null;removeEventListener('keydown',fbKey,true);removeEventListener('keyup',fbKeyUp,true);
  if(f.el)f.el.remove();disc.visible=false;G.camRelease();G.lockInput(false);judge.cheer=0;try{if(G.dogState&&G.dogState()==='script')G.dogFree()}catch(e){}
  if(abort)G.toast('Maybe another round later.')}
function updFb(dt){const f=fb;if(!f)return;const can=f.phase==='aim';if(f.go&&f.go.disabled===can){f.go.disabled=!can;f.go.style.opacity=can?1:.45}if(f.phase==='aim'&&f.hold){f.ht+=dt;const q=(f.ht*.85)%2;f.power=q<1?q:2-q;f.fill.style.width=(f.power*100).toFixed(1)+'%';f.fill.style.background=f.power>.78&&f.power<=.93?'#e0a64a':f.power>.93?'#d8634f':'#3f7e8a'}}

/* ════════════════ update / interact ════════════════ */
let sChk=0;
function update(dt,time){
  judge.update(dt,time);
  const p=G.player,near=Math.abs(p.x-CX)<45&&Math.abs(p.z-CZ)<45;
  if(near&&bfly.visible)updBfly(time);
  if(hunt&&G.dogState&&G.dogState()!=='script'){hunt=null;setHud(null);digPlace.r=0;patch.visible=false} // something else took the dog
  updReveal(dt);updFb(dt);
  if(findT>0){findT-=dt;if(findT<=0&&findEl)findEl.classList.remove('on')}
  sChk-=dt;if(sChk<0){sChk=2;try{const s=window.Seasons&&Seasons.current();if(s&&s!==fSeason)paintFlowers(s)}catch(e){}
    try{const o=mSave();if(holesDay!==o.day){holesDay=o.day;layHoles();drawBoard()}}catch(e){}}}
function interact(id){
  if(id==='hunt'){if(hunt)stopHunt(`OK, ${nm()}. Treasure hunting over for now.`);else startHunt();return}
  if(id==='dig'){doDig();return}
  if(id==='contest'){if(!fb)openContest();return}}
const _pl=new T.Plane(new T.Vector3(0,1,0),-G0),_hit=new T.Vector3();
G.onPick&&G.onPick(ray=>{try{
  if(hunt&&hunt.phase==='point'&&hunt.spot){if(ray.ray.intersectPlane(_pl,_hit)&&Math.hypot(_hit.x-hunt.spot[0],_hit.z-hunt.spot[1])<1.3){doDig();return true}}
  const p=G.player;if(!fb&&Math.hypot(p.x-JUDGE.x,p.z-JUDGE.z)<7&&ray.intersectObject(judge.g,true).length){openContest();return true}}catch(e){}return false});
return {boxes,circles,places,update,interact}}});
})();
