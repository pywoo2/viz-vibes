/* agility.js — Agility yard 2.0: a timing mini-game with hand-animated obstacles.
   - Takes over the yard's interaction via window.VENUE_OVERRIDES.agility (places.js calls it).
   - Adds props via VENUE_MODULES: see-saw, pause table, a 4th jump, start/finish arches,
     bleachers with spectators and a judge.
   - The dog runs the course in a G.dogScript({type:'drive'}) script; the player presses
     Space / clicks when the timing ring closes for each obstacle.
   Save keys: S.agilityBest, S.agilityRuns (read by places.js's scoreboard) and S.agility = {
     best:{easy,hard}, medal:{easy,hard}, runs:{easy,hard}, day, paid, pbs, last } */
(function(){
'use strict';
window.VENUE_MODULES=window.VENUE_MODULES||[];window.VENUE_OVERRIDES=window.VENUE_OVERRIDES||{};
window.VENUE_MODULES.push({name:'agility+',build(scene,H,G){
const T=THREE,PI=Math.PI,TAU=PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
const angD=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d};
const nrm=(x,z)=>{const l=Math.hypot(x,z)||1;return{x:x/l,z:z/l}};
const add=(p,d,k)=>({x:p.x+d.x*k,z:p.z+d.z*k});
const V=(x,y,z)=>new T.Vector3(x,y,z);
const nm=()=>(G.S&&G.S.name)||'your pup';
const cl=v=>clamp(v,0,100);
const boxes=[],circles=[];
const BX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,14),SPH=H.SPH;
const root=new T.Group();root.name='agilityPlus';
const bx=(w,h,d,m,x,y,z,p)=>{const o=H.mk(BX,m,x,y,z,p||root);o.scale.set(w,h,d);return o};
const cy=(r,h,m,x,y,z,p)=>{const o=H.mk(CYL,m,x,y,z,p||root);o.scale.set(r,h,r);return o};
const ball=(sx,sy,sz,m,x,y,z,p)=>{const o=H.mk(SPH,m,x,y,z,p||root);o.scale.set(sx,sy,sz);return o};
const dyn=o=>{o.userData.agDyn=1;return o};
const mWhite=H.M(0xf6f0e4),mBar=H.M(0xd8634f),mBlue=H.M(0x3f7e8a),mWood=H.M(0x9a6b47),mGold=H.M(0xf3c95a),mInk=H.M(0x3a3140),mCream=H.M(0xf6efe2),mNavy=H.M(0x2f5f8a),mSkin=H.M(0xe8b796);

/* ───────── find the yard's own props (places.js, frozen matrices) ───────── */
const ext={bars:[],poles:[],tunnel:null,board:null};
try{scene.traverse(o=>{if(!o.isMesh)return;const s=o.scale,g=o.geometry;
  if(o.material===mBar&&Math.abs(s.y-1.8)<.01&&Math.abs(s.x-.04)<.002&&o.parent)ext.bars.push({m:o,g:o.parent,x:o.parent.position.x,z:o.parent.position.z,p0:o.position.clone(),r0:o.rotation.clone()});
  else if(Math.abs(s.y-1.1)<.01&&Math.abs(s.x-.045)<.002&&Math.abs(o.position.x+80)<.3)ext.poles.push({m:o,z:o.position.z,wob:0,hit:false});
  else if(g&&g.type==='CylinderGeometry'&&g.parameters&&g.parameters.openEnded&&Math.abs(g.parameters.radiusTop-.85)<.01&&Math.abs(o.position.x+72)<1)ext.tunnel={m:o,p0:o.position.clone(),s0:o.scale.clone()};
  else if(Array.isArray(o.material)){const bm=o.material.find(m=>m&&m.map&&m.map.image&&m.map.image.width===256&&m.map.image.height===160);if(bm)ext.board={tex:bm.map,ctx:bm.map.image.getContext('2d')}}})}catch(e){console.error('agility: scan',e)}
scene.add(root);

/* ───────── course geometry ───────── */
const SP={x:-66.5,z:27.8},SEE_Y=.4,SEE_HL=2.1,TC={x:-74.5,z:24},TAB_Y=.38;
const J4c={x:-66,z:24.95},J4d=nrm(17,1.9);
const START={x:-56.9,z:14},STOP={x:-54.2,z:26.3},FIN_X=-57,JUDGE={x:-59.6,z:18.6};
const OB={
  J1:{name:'jump 1',c:{x:-64,z:14},dir:{x:-1,z:0}},
  J2:{name:'jump 2',c:{x:-71,z:14},dir:{x:-1,z:0}},
  HOOP:{name:'the hoop',c:{x:-78.5,z:16.5},dir:nrm(-3,1.9)},
  J3:{name:'jump 3',c:{x:-63.4,z:31},dir:nrm(12,-9)},
  J4:{name:'jump 4',c:J4c,dir:J4d}};
const barNear=c=>{let b=null,bd=.6;for(const r of ext.bars){const d=Math.hypot(r.x-c.x,r.z-c.z);if(d<bd){bd=d;b=r}}return b};

/* ───────── new props ───────── */
// start / finish timing arches
function bannerTex(text,bg){const draw=(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle='#f6efe2';c.lineWidth=6;c.strokeRect(8,8,w-16,h-16);c.fillStyle='#f6efe2';c.font='700 62px Caveat, cursive';c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2,h/2+4)};
  const t=H.canvasTex(512,96,draw);if(document.fonts&&document.fonts.load)document.fonts.load('700 40px Caveat').then(()=>{draw(t.image.getContext('2d'),512,96);t.needsUpdate=true}).catch(()=>{});return t}
function arch(x,z0,z1,text,bg){for(const z of[z0,z1]){cy(.06,2.35,mWhite,x,1.175,z);bx(.13,.1,.13,mGold,x,.42,z);circles.push({x,z,r:.15})}
  const tm=H.toon({map:bannerTex(text,bg)});H.mk(BX,[tm,tm,mWhite,mWhite,mWhite,mWhite],x,2.2,(z0+z1)/2,root).scale.set(.06,.42,Math.abs(z1-z0)+.12)}
arch(FIN_X,24.15,27.85,'FINISH','#d8634f');arch(-58,12.15,15.85,'START','#3f7e8a');
// jump 4 (a spread jump on the hard course)
const j4=new T.Group();j4.position.set(J4c.x,0,J4c.z);j4.rotation.y=Math.atan2(J4d.x,J4d.z);root.add(j4);
{const ca=Math.cos(j4.rotation.y),sa=Math.sin(j4.rotation.y);
 for(const s of[-1,1]){bx(.1,.95,.1,mWhite,s*.9,.5,0,j4);bx(.12,.05,.62,mBlue,s*.9,.1,0,j4);circles.push({x:J4c.x+s*.9*ca,z:J4c.z-s*.9*sa,r:.15})}}
const j4bar=dyn(cy(.04,1.8,mBar,0,.48,0,j4));j4bar.rotation.z=PI/2;
const j4bar2=dyn(cy(.04,1.8,mBlue,0,.42,.28,j4));j4bar2.rotation.z=PI/2;j4bar2.visible=false;
const J4BAR={m:j4bar,g:j4,x:J4c.x,z:J4c.z,p0:j4bar.position.clone(),r0:j4bar.rotation.clone()};
OB.J1.bar=barNear(OB.J1.c);OB.J2.bar=barNear(OB.J2.c);OB.J3.bar=barNear(OB.J3.c);OB.J4.bar=J4BAR;
// see-saw
bx(.7,.06,.8,mWood,SP.x,.03,SP.z);for(const s of[-1,1])bx(.12,.4,.1,mBlue,SP.x,.22,SP.z+s*.24);
{const a=cy(.05,.62,mInk,SP.x,SEE_Y,SP.z);a.rotation.x=PI/2}
const board=dyn(new T.Group());board.position.set(SP.x,SEE_Y,SP.z);board.rotation.z=-.2;root.add(board);
bx(2.6,.05,.36,mWood,0,.025,0,board);for(const s of[-1,1])bx(.8,.052,.362,mGold,s*1.7,.025,0,board);
for(let k=-4;k<=4;k++)if(k)bx(.035,.02,.34,mCream,k*.42,.055,0,board);
boxes.push({minX:SP.x-2.2,maxX:SP.x+2.2,minZ:SP.z-.28,maxZ:SP.z+.28,h:.9});
// pause table
bx(.95,.07,.95,mBar,TC.x,.345,TC.z);for(const sx of[-1,1])for(const sz of[-1,1])bx(.07,.31,.07,mWhite,TC.x+sx*.4,.155,TC.z+sz*.4);
boxes.push({minX:TC.x-.5,maxX:TC.x+.5,minZ:TC.z-.5,maxZ:TC.z+.5,h:.42});
// tunnel bulge (rides along the tunnel while the dog is inside)
const mTun=H.toon({color:0x5b9bb0,side:T.DoubleSide});
const bulge=dyn(H.mk(new T.CylinderGeometry(.96,.96,.7,14,1,true,0,PI),mTun,-72,.1,35,root));bulge.rotation.z=PI/2;bulge.visible=false;
// bleachers along the north fence
const BLX0=-84.6,BLX1=-76.4,BCX=(BLX0+BLX1)/2,BW=BLX1-BLX0;
bx(BW,.45,.9,mWood,BCX,.225,37.65);bx(BW,.9,.9,mWood,BCX,.45,38.55);bx(BW+.02,.05,.92,mCream,BCX,.47,37.65);bx(BW+.02,.05,.92,mCream,BCX,.92,38.55);
boxes.push({minX:BLX0,maxX:BLX1,minZ:37.15,maxZ:39.05,h:1});
const FOLK=[];
{const seats=[[-83.6,.495,37.65],[-81.4,.495,37.65],[-78.9,.495,37.65],[-77.2,.495,37.65],[-84,.945,38.55],[-82.3,.945,38.55],[-80.2,.945,38.55],[-77.9,.945,38.55]];
 const shirt=[0xd8634f,0x3f7e8a,0xf3c95a,0xb39ad6,0x6f9a55,0xe9a07a,0x5b7fa8,0xf2a3b5],skin=[0xf1c9a5,0xd9a07a,0xa86f4c,0xf5d6bb],hair=[0x3a2a22,0x6b4a2e,0xc89b5a,0x2a2228,0x9a9aa6];
 const mI=H.toon({color:0xffffff}),n=seats.length,rr=H.rng(77);
 const imB=dyn(new T.InstancedMesh(SPH,mI,n)),imH=dyn(new T.InstancedMesh(SPH,mI,n)),imC=dyn(new T.InstancedMesh(SPH,mI,n));
 const col=new T.Color();
 seats.forEach((s,i)=>{FOLK.push({x:s[0],y:s[1],z:s[2],ph:rr()*6,c:0});col.setHex(shirt[i%shirt.length]);imB.setColorAt(i,col);col.setHex(skin[(rr()*skin.length)|0]);imH.setColorAt(i,col);col.setHex(hair[(rr()*hair.length)|0]);imC.setColorAt(i,col)});
 for(const im of[imB,imH,imC]){im.frustumCulled=false;im.castShadow=true;root.add(im)}
 FOLK.ims=[imB,imH,imC]}
// judge
const judge=dyn(new T.Group());judge.position.set(JUDGE.x,0,JUDGE.z);root.add(judge);circles.push({x:JUDGE.x,z:JUDGE.z,r:.35});
for(const s of[-1,1])bx(.09,.5,.1,mInk,s*.08,.25,0,judge);
ball(.2,.3,.16,mNavy,0,.78,0,judge);ball(.12,.13,.12,mSkin,0,1.2,0,judge);cy(.13,.07,mGold,0,1.31,0,judge);bx(.16,.02,.12,mGold,0,1.285,.12,judge);
bx(.16,.21,.02,mCream,-.12,.82,.17,judge);
const jArm=dyn(new T.Group());jArm.position.set(.2,1.0,0);judge.add(jArm);bx(.07,.42,.07,mNavy,0,-.2,0,jArm);cy(.012,.5,mWood,0,-.5,0,jArm);
const mFlagW=H.toon({color:0xf6efe2,side:T.DoubleSide}),mFlagR=H.toon({color:0xd8634f,side:T.DoubleSide});
const jFlag=dyn(bx(.015,.2,.28,mFlagW,0,-.66,.15,jArm));
const J={raise:0,beat:0,wave:0};
// scoreboard: places.js's board faces the street; mirror its canvas onto the yard side too
if(ext.board){const bf=H.mk(new T.PlaneGeometry(2.36,1.46),H.toon({map:ext.board.tex}),-62,1.75,38.54,root);bf.rotation.y=PI}
// freeze static meshes
root.traverse(o=>{let p=o,d=false;while(p&&p!==root){if(p.userData.agDyn){d=true;break}p=p.parent}if(!d&&o!==root){o.updateMatrix();o.matrixAutoUpdate=false}});

/* ───────── difficulty, speeds, save ───────── */
const DIFF={
  easy:{id:'easy',name:'Easy course',lead:1.25,perf:.11,good:.26,bar:.48,peak:.62,medal:[1,1.12,1.3],pay:{gold:18,silver:12,bronze:6},en:8,vmul:1},
  hard:{id:'hard',name:'Hard course',lead:.95,perf:.075,good:.17,bar:.62,peak:.76,medal:[.97,1.08,1.22],pay:{gold:24,silver:16,bronze:9},en:10,vmul:1.04}};
const MEDALS=['gold','silver','bronze'],RANK={gold:3,silver:2,bronze:1};
const MCOL={gold:'#e8b93a',silver:'#b9bec4',bronze:'#c98a55'};
const DAILY=3,PENALTY=5;
function speeds(lv,en,dk){const e=clamp(en/80,0,1),m=DIFF[dk].vmul;return{run:(4.3+.32*lv)*(.76+.24*e)*m,weave:(2.1+.14*lv)*(.8+.2*e)*m,see:(1.6+.08*lv)*m}}
function agS(){const S=G.S;let A=S.agility;if(!A||typeof A!=='object')A=S.agility={};
  for(const k of['best','medal','runs'])if(!A[k]||typeof A[k]!=='object')A[k]={};A.paid=A.paid|0;A.pbs=A.pbs|0;return A}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function paidLeft(){const A=agS();if(A.day!==today())return DAILY;return Math.max(0,DAILY-A.paid)}
const medalFor=(dk,final,par)=>{const m=DIFF[dk].medal,r=final/par;return r<=m[0]?'gold':r<=m[1]?'silver':r<=m[2]?'bronze':null};

/* ───────── run state ───────── */
let R=null;
const fx=f=>{if(R&&R.sim)return;try{f()}catch(e){console.error(e)}};
function makeRun(dk,sim,lv,en){return{dk,D:DIFF[dk],sim,sp:speeds(lv,en,dk),legs:null,li:0,s:0,v:0,time:0,timing:false,faults:0,flist:[],grades:[],
  burst:0,rattle:0,phase:'walk',ct:0,dt:0,rawDt:0,finished:false,seeA:-.2,hide:false,tun:0,bulgeX:null,count:0,lastBeat:0}}
function place(D,x,z,yaw,spd,snap){if(snap)D.yaw=yaw;else D.yaw+=angD(D.yaw,yaw)*Math.min(1,R.dt*16);spd=spd||0;D.spd=spd;D.steered=true;
  D.x=x-Math.sin(D.yaw)*spd*R.rawDt;D.z=z-Math.cos(D.yaw)*spd*R.rawDt}
const dogHead=()=>{const d=G.dogPos();return V(d.x,d.y+.9,d.z)};
function fault(msg){if(!R)return;R.faults++;R.flist.push(msg);fx(()=>{J.raise=1.6;jFlag.material=mFlagR;feedback('Fault · '+msg+' (+'+PENALTY+' s)','bad',1.6)})}
function grade(L,g,err){if(!L.cue||L.cue.g)return;L.cue.g=g;L.cue.err=err;R.grades.push(g);
  if(g==='perfect')R.burst=1.3;else if(g==='early'||g==='late')R.rattle=1;
  fx(()=>{feedback(g==='perfect'?'Perfect!':g==='good'?'Good':g==='early'?'Too early!':'Too late!',g==='perfect'?'perf':g==='good'?'good':'bad');
    if(g==='perfect'){cheer(.7);G.emit('spark',dogHead(),3,{size:.15,spread:.6,up:.6})}})}
function cueInfo(){if(!R||!R.legs)return null;let acc=0;
  for(let i=R.li;i<R.legs.length&&i<R.li+5;i++){const L=R.legs[i];
    if(L.k==='run'){acc+=(i===R.li?L.len-R.s:L.len)/Math.max(1.5,(i===R.li?R.v:R.sp.run)*(L.tight?.6:1));continue}
    if(L.cue&&!L.cue.g)return{leg:L,until:i===R.li?L.until():acc+L.cueOff(),cur:i===R.li};
    if(!L.cue)return null;acc+=i===R.li?L.remain():L.nominal()}
  return null}

/* ───────── legs ───────── */
function runLeg(p0,d0,p1,d1,via,tight,fin){const pts=[V(p0.x,0,p0.z)];if(d0)pts.push(V(p0.x+d0.x*.9,0,p0.z+d0.z*.9));(via||[]).forEach(q=>pts.push(V(q.x,0,q.z)));
  if(d1)pts.push(V(p1.x-d1.x*.9,0,p1.z-d1.z*.9));pts.push(V(p1.x,0,p1.z));
  const curve=new T.CatmullRomCurve3(pts,false,'centripetal');curve.arcLengthDivisions=400;return{k:'run',curve,len:curve.getLength(),tight:!!tight,fin:!!fin}}
const _p=new T.Vector3(),_t=new T.Vector3();
function runTick(L,dt,D,t){let vT=R.sp.run*(R.burst>0?1.15:1)*(R.rattle>0?.9:1)*(L.tight?.6:1);
  if(L.fin&&R.finished)vT=Math.min(vT,Math.max(.4,Math.sqrt(2*8*Math.max(0,L.len-R.s))));
  R.v+=clamp(vT-R.v,-14*dt,7*dt);R.s=Math.min(L.len,R.s+R.v*dt);
  const u=R.s/L.len;L.curve.getPointAt(u,_p);L.curve.getTangentAt(Math.min(u,.999),_t);
  place(D,_p.x,_p.z,Math.atan2(_t.x,_t.z),R.v);D.y=0;t.tng=1;t.ear=-.35;t.wag=.6;
  if(L.fin&&!R.finished&&_p.x>=FIN_X){R.finished=true;R.timing=false;fx(onFinishLine)}
  return R.s>=L.len-1e-3}

function jumpLeg(o,hoop){const h=hoop?1.7:1.5,d=o.dir,A=add(o.c,d,-h),B=add(o.c,d,h),LEN=2*h,TK=.6,AIR=hoop?2.2:1.9,yaw=Math.atan2(d.x,d.z);
  const L={k:hoop?'hoop':'jump',name:o.name,label:hoop?'HOOP!':'JUMP!',A,B,dirIn:d,dirOut:d,cue:{g:null},ph:'in',dd:0,wt:0,f:0,lt:0,rt:0,vj:4,peak:.6,airDur:.4,knock:false,knocked:false,refused:false};
  const vjOf=()=>Math.max(3.4,R.v*.94);
  L.enter=()=>{L.vj=vjOf()};
  L.cueOff=()=>TK/vjOf();
  L.until=()=>L.ph==='in'?(TK-L.dd)/L.vj:L.ph==='wait'?-L.wt:0;
  L.remain=()=>L.ph==='in'||L.ph==='wait'?(LEN-L.dd)/L.vj:L.ph==='air'?(1-L.f)*L.airDur+(LEN-TK-AIR)/L.vj:L.ph==='land'?(LEN-L.dd)/L.vj:3;
  L.nominal=()=>LEN/vjOf();
  function start(){const g=L.cue.g;
    if(L.refused||g==='perfect'||g==='good'){L.ph='air';L.f=0;L.knock=false;L.peak=(hoop?.47:R.D.peak)*(g==='perfect'&&!L.refused?1.05:1);L.airDur=AIR/(L.vj*(g==='perfect'&&!L.refused?1.1:1))}
    else if(g==='early'&&!hoop){L.ph='air';L.f=0;L.knock=true;L.peak=R.D.bar*.55;L.airDur=AIR/L.vj*.92}
    else{L.ph='ref';L.rt=0;L.refused=true;L.ps=add(A,d,TK);fault('refusal at '+o.name);fx(()=>{G.emit('dust',V(L.ps.x,.05,L.ps.z),4,{size:.3,up:.3,g:0,life:.7})})}}
  L.tick=(dt,D,t)=>{t.tng=1;
    if(L.ph==='ref'){L.rt+=dt;const Rr=1.2,P=L.ps;
      if(L.rt<.85){place(D,P.x,P.z,yaw,0);t.ear=.6;t.ht=.4*ss(.3,.5,L.rt);if(L.rt>.4&&!L.q){L.q=1;fx(()=>G.emit('q',dogHead(),1,{size:.25,up:.5,g:0,life:1.2}))}return false}
      const ph=Math.min(1,(L.rt-.85)/2.6)*TAU,cx=P.x-d.x*Rr,cz=P.z-d.z*Rr,side={x:d.z,z:-d.x};
      if(L.rt<3.45){const x=cx+d.x*Rr*Math.cos(ph)+side.x*Rr*Math.sin(ph),z=cz+d.z*Rr*Math.cos(ph)+side.z*Rr*Math.sin(ph);
        const tx=-d.x*Math.sin(ph)+side.x*Math.cos(ph),tz=-d.z*Math.sin(ph)+side.z*Math.cos(ph);place(D,x,z,Math.atan2(tx,tz),Rr*TAU/2.6);t.ear=-.2;return false}
      place(D,P.x,P.z,yaw,0);if(L.rt>3.8){L.dd=TK;start()}return false}
    if(L.ph==='in'){L.dd+=L.vj*dt;if(L.dd>=TK){L.dd=TK;if(L.cue.g)start();else{L.ph='wait';L.wt=0}}}
    else if(L.ph==='wait'){L.wt+=dt;if(L.cue.g)start()}
    if(L.ph==='air'){L.f=Math.min(1,L.f+dt/L.airDur);L.dd=TK+AIR*L.f;
      if(L.knock&&!L.knocked&&L.f>.42){L.knocked=true;fault('knocked the bar at '+o.name);fx(()=>{knockBar(o.bar,d);G.sfx('crunch')})}
      if(L.f>=1){L.ph='land';L.lt=0;fx(()=>{const q=add(A,d,L.dd);G.emit('dust',V(q.x,.05,q.z),3,{size:.28,up:.3,g:0,life:.6})})}}
    else if(L.ph==='land'){L.lt+=dt;L.dd+=L.vj*dt}
    if(L.ph==='ref')return false;
    const p=add(A,d,Math.min(L.dd,LEN));place(D,p.x,p.z,yaw,L.ph==='in'||L.ph==='land'?L.vj:0);
    D.y=L.ph==='air'?L.peak*4*L.f*(1-L.f):0;t.ear=L.ph==='air'?1:-.3;
    if(L.ph==='land'&&L.dd>=LEN){R.v=L.vj;return true}return false};
  L.anim=(rig,dt,time)=>{
    if(L.ph==='in')crouch(rig,ss(TK-.75,TK,L.dd)*.85);
    else if(L.ph==='wait'){crouch(rig,1);rig.tail.rotation.z+=Math.sin(time*22)*.35}
    else if(L.ph==='air')airPose(rig,L.f,hoop,L.knock?time:0);
    else if(L.ph==='land')landPose(rig,1-ss(0,.3,L.lt));
    else if(L.ph==='ref'&&L.rt<.85)brace(rig,ss(0,.15,L.rt))};
  return L}

function weaveLeg(){const A0={x:-80,z:19.8},A={x:-80,z:20.6},B={x:-80,z:31.4},AW=.42,K=PI/1.6,Z0=22;
  const off=z=>-AW*ss(20.6,21.7,z)*(1-ss(30.3,31.4,z))*Math.cos(K*(z-Z0));
  const L={k:'weave',name:'the weave poles',label:'WEAVE!',A:A0,B,dirIn:{x:0,z:1},dirOut:{x:0,z:1},cue:{g:null},ph:'in',z:A0.z,wt:0,vw:2.5,vin:4,mt:0,wph:0,bend:0,retry:false};
  L.enter=()=>{L.vin=Math.max(3,R.v);L.vw=R.sp.weave};
  L.cueOff=()=>(A.z-A0.z)/Math.max(3,R.v);
  L.until=()=>L.ph==='in'?(A.z-L.z)/L.vin:L.ph==='wait'?-L.wt:0;
  L.remain=()=>(B.z-L.z)/L.vw+(L.ph==='miss'||L.ph==='conf'||L.ph==='back'?4:0);
  L.nominal=()=>(A.z-A0.z)/Math.max(3,R.v)+(B.z-A.z)/R.sp.weave;
  function go(){const g=L.cue.g;if(L.retry||g==='perfect'||g==='good'){L.ph='weave';L.vw=R.sp.weave*(g==='perfect'&&!L.retry?1.12:1);fx(()=>G.sfx('whoosh'))}
    else{L.ph='miss';L.retry=true;fault('missed the weave entry')}}
  L.tick=(dt,D,t)=>{t.tng=1;
    if(L.ph==='in'){const v=lerp(L.vin,L.vw,ss(A0.z,A.z,L.z));L.z+=v*dt;if(L.z>=A.z){L.z=A.z;if(L.cue.g)go();else{L.ph='wait';L.wt=0}}if(L.ph==='in'){place(D,-80,L.z,0,v);return false}}
    if(L.ph==='wait'){L.wt+=dt;if(L.cue.g)go();else{place(D,-80,L.z,0,0);return false}}
    if(L.ph==='weave'){L.z+=L.vw*dt;const x=-80+off(L.z),dxdz=(off(L.z+.05)-off(L.z-.05))/.1;
      L.bend=Math.cos(K*(L.z+.3-Z0))*ss(20.6,21.7,L.z)*(1-ss(30.3,31.4,L.z));
      place(D,x,L.z,Math.atan2(dxdz,1),0,true);D.y=0;
      fx(()=>{for(const p of ext.poles)if(!p.hit&&L.z>p.z-.05){p.hit=true;p.wob=1}});
      if(L.z>=B.z){R.v=L.vw;return true}return false}
    if(L.ph==='miss'){L.z+=L.vw*1.15*dt;place(D,-80+.55*ss(20.6,21.8,L.z),L.z,0,L.vw*1.15);if(L.z>=24.4){L.ph='conf';L.mt=0;fx(()=>G.emit('q',dogHead(),1,{size:.25,up:.5,g:0,life:1.2}))}return false}
    if(L.ph==='conf'){L.mt+=dt;place(D,-79.45,L.z,0,0);t.ht=.45;t.ear=.5;if(L.mt>1){L.ph='back'}return false}
    if(L.ph==='back'){L.z-=3*dt;const x=lerp(-80,-79.45,ss(A.z,24.4,L.z));place(D,x,L.z,PI,3);if(L.z<=A.z){L.z=A.z;L.ph='turn';L.mt=0}return false}
    if(L.ph==='turn'){L.mt+=dt;place(D,-80,A.z,0,0);if(L.mt>.45){go()}return false}
    return false};
  L.anim=(rig,dt,time)=>{if(L.ph==='conf'){rig.neck.rotation.y=1.1*ss(0,.4,L.mt);return}
    if(L.ph==='wait'){crouch(rig,.6);return}
    if(L.ph!=='weave')return;
    L.wph+=dt*(10+L.vw*5);const c=L.bend,of=[0,PI,PI,0];
    for(let i=0;i<4;i++)rig.legs[i].rotation.x=Math.sin(L.wph+of[i])*.42;
    rig.body.position.y=.415+Math.abs(Math.sin(L.wph))*.025;
    rig.body.rotation.y=.24*c;rig.body.rotation.z=-.07*c;rig.neck.rotation.y=.5*c;rig.tail.rotation.z-=.6*c;rig.ears.forEach(e=>e.rotation.x+=.25*Math.sin(L.wph))};
  return L}

function tunnelLeg(){const A={x:-75.4,z:35},B={x:-68.6,z:35},XC=-74.6,X0=-74.1,X1=-69.9,yaw=PI/2;
  const L={k:'tunnel',name:'the tunnel',label:'TUNNEL!',A,B,dirIn:{x:1,z:0},dirOut:{x:1,z:0},cue:{g:null},ph:'in',x:A.x,wt:0,rt:0,vt:4,ref:false,inS:false,outS:false};
  const vtOf=()=>Math.max(3.2,R.v*.78);
  L.enter=()=>{L.vt=vtOf()};
  L.cueOff=()=>(XC-A.x)/vtOf();
  L.until=()=>L.ph==='in'?(XC-L.x)/L.vt:L.ph==='wait'?-L.wt:0;
  L.remain=()=>(B.x-L.x)/L.vt+(L.ph==='ref'?2.4:0);
  L.nominal=()=>(B.x-A.x)/vtOf();
  function go(){const g=L.cue.g;if(L.ref||g==='perfect'||g==='good'){L.ph='go';if(g==='perfect'&&!L.ref)L.vt*=1.12}else{L.ph='ref';L.rt=0;L.ref=true;fault('refusal at the tunnel')}}
  L.tick=(dt,D,t)=>{t.tng=1;
    if(L.ph==='in'){L.x+=L.vt*dt;if(L.x>=XC){L.x=XC;if(L.cue.g)go();else{L.ph='wait';L.wt=0}}}
    else if(L.ph==='wait'){L.wt+=dt;if(L.cue.g)go()}
    else if(L.ph==='go')L.x+=L.vt*dt;
    else if(L.ph==='ref'){L.rt+=dt;t.wag=1.2;t.wsp=18;if(L.rt>.5&&!L.q){L.q=1;fx(()=>G.emit('q',dogHead(),1,{size:.25,up:.5,g:0,life:1.2}))}
      if(L.rt>1.8&&!L.bk){L.bk=1;fx(()=>G.sfx('bark'))}if(L.rt>2.4)L.ph='go'}
    let x=L.x;if(L.ph==='ref')x=XC-.55*ss(1.2,1.7,L.rt)+.55*ss(2.0,2.4,L.rt);
    const y=L.ph==='go'&&x>X1&&x<X1+.95?.2*Math.sin(PI*(x-X1)/.95):0;
    place(D,x,35,yaw,L.ph==='in'||L.ph==='go'?L.vt:0);D.y=y;
    const inside=L.ph==='go'&&x>X0+.45&&x<X1-.45;R.hide=inside;
    R.bulgeX=L.ph==='go'&&x>X0-.05&&x<X1+.05?x:null;R.tun=L.ph==='go'&&x>X0&&x<X1?1:0;
    if(L.ph==='go'&&x>X0&&!L.inS){L.inS=true;fx(()=>{G.sfx('whoosh');G.emit('dust',V(X0,.1,35),3,{size:.3,up:.3,g:0,life:.6})})}
    if(L.ph==='go'&&x>X1&&!L.outS){L.outS=true;fx(()=>{G.sfx('whoosh');G.emit('dust',V(X1,.1,35),4,{size:.3,up:.4,g:0,life:.6})})}
    if(L.x>=B.x){R.v=L.vt;R.hide=false;R.bulgeX=null;R.tun=0;return true}return false};
  L.anim=(rig,dt,time)=>{const x=L.x;
    if(L.ph==='ref'){const k=1-ss(1.2,1.4,L.rt);rig.neck.rotation.x+=.9*ss(0,.3,L.rt)*k;rig.head.rotation.x+=.2*k;rig.body.rotation.x+=.15*k;
      if(L.rt>1.8&&L.rt<2.05)rig.neck.rotation.x-=.35;if(L.rt>2.05)rig.body.rotation.z+=Math.sin(time*38)*.3*(1-ss(2.05,2.4,L.rt));return}
    let c=0;if(L.ph==='go'||L.ph==='in')c=ss(X0-.9,X0-.1,x)*(1-ss(X1-.1,X1+.35,x));if(L.ph==='wait')c=.45;
    rig.body.position.y-=.15*c;rig.neck.rotation.x+=.45*c;for(let i=0;i<4;i++)rig.legs[i].rotation.x+=(i<2?-.5:.5)*c;rig.ears.forEach(e=>e.rotation.x+=.4*c);
    if(L.ph==='go'&&x>X1){const k=1-ss(X1,X1+1.4,x);rig.body.rotation.z+=Math.sin(time*36)*.28*k;rig.ears.forEach(e=>e.rotation.x-=.6*k);airTuck(rig,k*.6)}};
  return L}

function seesawLeg(){const A={x:-63.6,z:SP.z},B={x:-69.4,z:SP.z},XE=SP.x+SEE_HL,XW=SP.x-SEE_HL,XC=SP.x-.15,yaw=-PI/2;
  const L={k:'seesaw',name:'the see-saw',label:'TIP!',A,B,dirIn:{x:-1,z:0},dirOut:{x:-1,z:0},cue:{g:null},ph:'in',x:A.x,wt:0,tt:0,vs:1.8,vin:3,wph:0,dur:.5,land:null};
  const by=(x,a)=>x<=XE&&x>=XW?Math.max(0,SEE_Y+(x-SP.x)*Math.sin(a)+.05*Math.cos(a)):0;
  L.enter=()=>{L.vin=Math.max(2.5,R.v);L.vs=R.sp.see};
  L.cueOff=()=>(A.x-XE)/Math.max(2.2,R.v*.7)+(XE-XC)/R.sp.see;
  L.until=()=>L.ph==='in'?(L.x>XE?(L.x-XE)/Math.max(1,(L.vin+L.vs)/2):0)+(Math.min(L.x,XE)-XC)/L.vs:L.ph==='wait'?-L.wt:0;
  L.remain=()=>L.ph==='in'||L.ph==='wait'?(L.x-B.x)/L.vs+.6:L.ph==='tip'?.6+(XC-B.x)/L.vs:(L.x-B.x)/L.vs;
  L.nominal=()=>(A.x-B.x)/R.sp.see+.6;
  function go(){const g=L.cue.g;L.tt=0;if(g==='perfect'||g==='good'){L.ph='tip';L.dur=g==='perfect'?.38:.55}
    else{L.ph='fly';L.y0=by(L.x,R.seeA);L.land={x:SP.x-1.5,z:SP.z+.8};L.fx0=L.x;fault('fly-off at the see-saw');fx(()=>G.sfx('bark'))}}
  L.tick=(dt,D,t)=>{t.tng=L.ph==='fly'?0:1;let z=SP.z,y=0,x=L.x,spd=0;
    if(L.ph==='in'){const v=L.x>XE?lerp(L.vin,L.vs,ss(A.x,XE,L.x)):L.vs;L.x-=v*dt;spd=v;if(L.x<=XC){L.x=XC;if(L.cue.g)go();else{L.ph='wait';L.wt=0}}x=L.x;y=by(x,R.seeA)}
    else if(L.ph==='wait'){L.wt+=dt;y=by(x,R.seeA);if(L.cue.g)go()}
    if(L.ph==='tip'){L.tt+=dt;const k=ss(0,L.dur,L.tt);R.seeA=lerp(-.2,.2,k);y=by(x,R.seeA);
      if(L.tt>=L.dur&&!L.th){L.th=1;fx(()=>{G.sfx('crunch');G.emit('dust',V(XW,.05,SP.z),4,{size:.3,up:.3,g:0,life:.6})})}
      if(L.tt>L.dur+.15){L.ph='down'}}
    else if(L.ph==='down'){const v=L.x>XW?L.vs*1.1:lerp(L.vs,3.4,ss(XW,B.x,L.x));L.x-=v*dt;x=L.x;spd=v;y=by(x,R.seeA)}
    else if(L.ph==='fly'){L.tt+=dt;const kb=ss(0,.14,L.tt);R.seeA=lerp(-.2,.2,kb)+(L.tt>.14?.07*Math.sin((L.tt-.14)*30)*Math.exp(-(L.tt-.14)*6):0);
      if(L.tt>=.14&&!L.th){L.th=1;fx(()=>{G.sfx('crunch');G.emit('dust',V(XW,.05,SP.z),5,{size:.35,up:.4,g:0,life:.7})})}
      const f=ss(0,.6,L.tt);x=lerp(L.fx0,L.land.x,f);z=lerp(SP.z,L.land.z,f);y=Math.max(0,lerp(L.y0,0,f)+.45*Math.sin(PI*Math.min(1,L.tt/.6)));
      if(L.tt>=.6){L.ph='trot';L.tt=0;fx(()=>G.emit('dust',V(L.land.x,.05,L.land.z),3,{size:.3,up:.3,g:0,life:.6}))}}
    else if(L.ph==='trot'){L.tt+=dt;const f=ss(0,.7,L.tt);x=lerp(L.land.x,B.x,f);z=lerp(L.land.z,B.z,f);spd=2.6;L.x=x;if(L.tt>=.7){L.x=B.x}}
    const onB=x<=XE&&x>=XW&&L.ph!=='fly'&&L.ph!=='trot';
    place(D,x,z,yaw,onB&&y>.02?0:spd,L.ph==='fly');D.y=y;t.bp=onB?R.seeA*.9:0;
    if(L.ph==='wait'||L.ph==='tip'){t.by=.4;t.ear=.3}
    if(L.x<=B.x+1e-3&&(L.ph==='down'||L.ph==='trot')){R.v=3;return true}return false};
  L.anim=(rig,dt,time,D)=>{const walking=(L.ph==='in'||L.ph==='down')&&D.y>.02;
    if(walking){L.wph+=dt*L.vs*7;const of=[0,PI,PI,0];for(let i=0;i<4;i++)rig.legs[i].rotation.x+=Math.sin(L.wph+of[i])*.35;rig.neck.rotation.x+=.25}
    if(L.ph==='wait'||L.ph==='tip'){rig.legs[0].rotation.x=rig.legs[1].rotation.x=-.25;rig.legs[2].rotation.x=rig.legs[3].rotation.x=.25;rig.body.position.y-=.04;if(L.ph==='wait')rig.tail.rotation.z+=Math.sin(time*20)*.3}
    if(L.ph==='fly'){const k=Math.sin(PI*Math.min(1,L.tt/.6));for(let i=0;i<4;i++)rig.legs[i].rotation.x=(i<2?-1.1:1)*k+Math.sin(time*30+i)*.25*k;
      rig.body.rotation.z=Math.sin(time*16)*.3*k;rig.ears.forEach(e=>e.rotation.x-=.9*k);rig.eyes.forEach(e=>e.scale.set(.04,.046,.04))}};
  return L}

function tableLeg(prev){const inD=nrm(TC.x-prev.x,TC.z-prev.z),outD=J4d,A=add(TC,inD,-1.1),B=add(TC,outD,1.2),yIn=Math.atan2(inD.x,inD.z),yOut=Math.atan2(outD.x,outD.z),HOP=.42;
  const L={k:'table',name:'the pause table',label:'SIT!',A,B,dirIn:inD,dirOut:outD,cue:{g:null},ph:'hop',f:0,wt:0,st:0,ft:0,beat:0};
  L.cueOff=()=>HOP;
  L.until=()=>L.ph==='hop'?(1-L.f)*HOP:L.ph==='wait'?-L.wt:0;
  L.remain=()=>L.ph==='off'?(1-L.f)*.38:L.ph==='turn'?.38+(.35-L.st):L.ph==='sit'?3-L.st+.75:4.2;
  L.nominal=()=>HOP+.25+3+.35+.38;
  function decide(){const g=L.cue.g;if(g==='perfect'){L.ph='sit';L.st=0}else if(g==='good'){L.ph='sit';L.st=-.25}
    else{L.ph='fidget';L.ft=0;if(R.dk==='hard')fault('broke the table sit');else fx(()=>feedback(nm()+' got the wiggles','bad',1.4));fx(()=>G.sfx('bark'))}}
  L.tick=(dt,D,t)=>{t.tng=1;
    if(L.ph==='hop'){L.f=Math.min(1,L.f+dt/HOP);const p={x:lerp(A.x,TC.x,L.f),z:lerp(A.z,TC.z,L.f)};place(D,p.x,p.z,yIn,0);D.y=lerp(0,TAB_Y,L.f)+.3*Math.sin(PI*L.f);
      if(L.f>=1){D.y=TAB_Y;fx(()=>G.emit('dust',V(TC.x,TAB_Y+.05,TC.z),2,{size:.22,up:.3,g:0,life:.5}));if(L.cue.g)decide();else{L.ph='wait';L.wt=0}}return false}
    D.y=TAB_Y;
    if(L.ph==='wait'){L.wt+=dt;place(D,TC.x,TC.z,yIn,0);t.wag=1;t.wsp=14;if(L.cue.g)decide();return false}
    if(L.ph==='fidget'){L.ft+=dt;place(D,TC.x,TC.z,yIn+TAU*2*ss(0,1.4,L.ft),0,true);t.wag=1.3;t.wsp=20;t.ht=.3;if(L.ft>1.6){L.ph='sit';L.st=-.15}return false}
    if(L.ph==='sit'){L.st+=dt;place(D,TC.x,TC.z,yIn,0);if(L.st>=0){t.by=.22;t.bp=-.5;t.l=[.5,.5,-.7,-.7];t.hp=.3;t.wag=.5;t.ear=.4;t.tng=0}
      const n=L.st>=0?Math.min(3,Math.floor(L.st)+1):0;if(n!==L.beat){L.beat=n;R.count=n;fx(()=>{J.beat=.4;jFlag.material=mFlagW;bigText(String(n),'cnt')})}
      if(L.st>=3){L.ph='turn';L.st=0;R.count=0;fx(()=>bigText('Go!','cnt'))}return false}
    if(L.ph==='turn'){L.st+=dt;place(D,TC.x,TC.z,lerp(yIn,yIn+angD(yIn,yOut),ss(0,.35,L.st)),0,true);if(L.st>.35){L.ph='off';L.f=0}return false}
    if(L.ph==='off'){L.f=Math.min(1,L.f+dt/.38);place(D,lerp(TC.x,B.x,L.f),lerp(TC.z,B.z,L.f),yOut,0);D.y=lerp(TAB_Y,0,L.f)+.18*Math.sin(PI*L.f);
      if(L.f>=1){D.y=0;R.v=2.4;return true}}
    return false};
  L.anim=(rig,dt,time)=>{if(L.ph==='hop')airTuck(rig,Math.sin(PI*L.f));else if(L.ph==='off')airTuck(rig,Math.sin(PI*L.f)*.8);
    else if(L.ph==='fidget'){const of=[0,PI,PI,0];for(let i=0;i<4;i++)rig.legs[i].rotation.x=Math.sin(time*24+of[i])*.4;rig.tail.rotation.z+=Math.sin(time*26)*.5}};
  return L}

function celebrateLeg(){const L={k:'cele',ct:0,y0:null,sp:false,jp:false};
  L.tick=(dt,D,t)=>{if(L.y0===null){L.y0=D.yaw;fx(()=>{G.sfx('bark');cheer(2.2);J.wave=2.6;jFlag.material=mFlagW})}
    L.ct+=dt;const c=L.ct;t.wag=1.3;t.wsp=20;t.tng=1;t.ear=.5;
    if(c<.8){place(D,D.x,D.z,L.y0+TAU*ss(0,.75,c),0,true);D.y=0}
    else if(c<1.4){const f=(c-.8)/.6;place(D,D.x,D.z,L.y0+TAU,0,true);D.y=.5*Math.sin(PI*f);if(f>.45&&!L.jp){L.jp=true;fx(()=>G.emit('spark',dogHead(),7,{size:.18,spread:.8,up:.9}))}}
    else{D.y=0;const cm=G.cam;place(D,D.x,D.z,cm?Math.atan2(cm.position.x-D.x,cm.position.z-D.z):L.y0,0);t.eye=.45;
      if(!L.sp){L.sp=true;fx(()=>G.emit('heart',dogHead(),3,{size:.16,spread:.5,up:.5}))}}
    return c>2.7};
  L.anim=(rig,dt,time)=>{const c=L.ct;if(c<.8){const of=[0,PI,PI,0];for(let i=0;i<4;i++)rig.legs[i].rotation.x=Math.sin(time*22+of[i])*.45}
    else if(c<1.4)airTuck(rig,Math.sin(PI*(c-.8)/.6))};
  return L}

/* pose helpers (run after the built-in animator, so they write rig rotations directly) */
function crouch(rig,c){rig.body.position.y-=.1*c;rig.body.rotation.x+=.14*c;
  for(const i of[0,1])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,.35,c*.85);for(const i of[2,3])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-.55,c*.85)}
function brace(rig,k){rig.body.rotation.x-=.32*k;rig.body.position.y-=.06*k;
  for(const i of[0,1])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-.75,k);for(const i of[2,3])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-.35,k);rig.head.rotation.z+=.15*k}
function landPose(rig,k){rig.body.rotation.x+=.3*k;rig.body.position.y-=.07*k;
  for(const i of[0,1])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-.5,k);for(const i of[2,3])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,.45,k)}
function airTuck(rig,k){for(const i of[0,1])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-1.2,k);for(const i of[2,3])rig.legs[i].rotation.x=lerp(rig.legs[i].rotation.x,-.45,k);rig.tail.rotation.x=lerp(rig.tail.rotation.x,-1.2,k)}
function airPose(rig,f,hoop,shake){let fr,hi;
  if(hoop){rig.body.rotation.x=lerp(-.28,.3,f);fr=f<.12?lerp(.3,-1.45,f/.12):f<.7?-1.45:lerp(-1.45,-.6,(f-.7)/.3);hi=f<.15?lerp(.9,1.25,f/.15):f<.75?1.25:lerp(1.25,.4,(f-.75)/.25)}
  else{rig.body.rotation.x=lerp(-.55,.48,ss(0,1,f));fr=f<.18?lerp(.35,-1.4,f/.18):f<.62?-1.4:lerp(-1.4,-.55,(f-.62)/.38);hi=f<.2?lerp(1,1.05,f/.2):f<.55?lerp(1.05,-.6,(f-.2)/.35):lerp(-.6,.5,(f-.55)/.45)}
  const fl=shake?ss(.42,.5,f):0;
  for(let i=0;i<4;i++)rig.legs[i].rotation.x=(i<2?fr:hi)+(i%2?.05:-.05)+(fl?Math.sin(shake*28+i*1.7)*.6*fl:0);
  if(fl)rig.body.rotation.z=Math.sin(shake*14)*.3*fl;
  rig.body.position.y+=.03*Math.sin(PI*f);rig.ears.forEach(e=>e.rotation.x-=.5*Math.sin(PI*f));rig.tail.rotation.x=-1.25;rig.neck.rotation.x-=.15*Math.sin(PI*f)}

/* ───────── course assembly + par time ───────── */
function buildLegs(dk){const obs=[jumpLeg(OB.J1),jumpLeg(OB.J2),jumpLeg(OB.HOOP,true),weaveLeg(),tunnelLeg(),jumpLeg(OB.J3),seesawLeg()];
  obs.push(tableLeg(obs[6].B),jumpLeg(OB.J4));
  const VIA={6:[{x:-60.6,z:28.9},{x:-61,z:27.85}]},TIGHT={6:true};
  const L=[];let p=START,d={x:-1,z:0};
  obs.forEach((o,i)=>{L.push(runLeg(p,d,o.A,o.dirIn,VIA[i],TIGHT[i]));L.push(o);p=o.B;d=o.dirOut});
  L.push(runLeg(p,d,STOP,null,null,false,true));L.push(celebrateLeg());return L}
function enterLeg(){const L=R.legs[R.li];if(L&&L.enter)L.enter()}
function stepRun(dt,D,t,time){if(!R)return'gone';R.rawDt=dt;R.dt=Math.min(dt,.05);dt=R.dt;
  if(R.phase==='count'){R.ct+=dt;place(D,START.x,START.z,-PI/2,0);D.y=0;t.by=.36;t.bp=.3;t.l=[-.9,-.9,.15,.15];t.wag=1.2;t.wsp=16;t.ear=.5;t.tng=1;
    if(R.ct>=3){R.phase='run';R.timing=true;R.li=0;R.s=0;R.v=0;enterLeg();fx(()=>G.sfx('bark'))}return false}
  if(R.timing)R.time+=dt;
  R.burst=Math.max(0,R.burst-dt);R.rattle=Math.max(0,R.rattle-dt);
  const L=R.legs[R.li];if(!L)return'done';
  if(L.k==='cele')R.phase='cele';
  const fin=L.k==='run'?runTick(L,dt,D,t):L.tick(dt,D,t,time);
  if(fin){R.li++;R.s=0;enterLeg()}
  const ci=cueInfo();if(ci&&ci.cur!==undefined&&ci.until<-R.D.good)grade(ci.leg,'late',ci.until);
  return R.li>=R.legs.length?'done':false}
const P0=()=>({by:.44,bp:0,br:0,np:0,ny:0,hp:0,ht:0,l:[0,0,0,0],ear:0,eye:1,tng:0,wag:.3,wsp:7});
const PAR={};
function simulate(dk){const saved=R;let time=40;
  try{R=makeRun(dk,true,2,80);R.legs=buildLegs(dk);R.phase='run';R.timing=true;enterLeg();
    const D={x:START.x,z:START.z,y:0,yaw:-PI/2,spd:0,steered:false};let n=0;
    while(!R.finished&&n<60*150){const ci=cueInfo();if(ci&&ci.until<=1/120)grade(ci.leg,'good',0);
      const t=P0();stepRun(1/60,D,t,n/60);D.x+=Math.sin(D.yaw)*D.spd/60;D.z+=Math.cos(D.yaw)*D.spd/60;n++}
    time=R.time}catch(e){console.error('agility sim',e)}
  R=saved;return time}
function par(dk){if(!PAR[dk])PAR[dk]=Math.round(simulate(dk)*10)/10;return PAR[dk]}

/* ───────── props driven by the run ───────── */
const KNOCK=[];
function knockBar(b,d){if(!b)return;const ry=b.g.rotation.y,lz={x:Math.sin(ry),z:Math.cos(ry)},sg=(d.x*lz.x+d.z*lz.z)>=0?1:-1;KNOCK.push({b,t:0,sg,y0:b.m.position.y})}
function setupProps(dk){const h=DIFF[dk].bar;for(const b of ext.bars.concat([J4BAR])){b.m.position.copy(b.p0);b.m.position.y=h;b.m.rotation.copy(b.r0);b.m.updateMatrix()}
  j4bar2.visible=dk==='hard';KNOCK.length=0;board.rotation.z=-.2;ext.poles.forEach(p=>{p.hit=false})}
function resetProps(){for(const b of ext.bars.concat([J4BAR])){b.m.position.copy(b.p0);b.m.rotation.copy(b.r0);b.m.updateMatrix()}
  KNOCK.length=0;j4bar2.visible=false;board.rotation.z=-.2;bulge.visible=false;
  if(ext.tunnel){const tm=ext.tunnel.m;tm.position.copy(ext.tunnel.p0);tm.scale.copy(ext.tunnel.s0);tm.updateMatrix()}
  for(const p of ext.poles){p.wob=0;p.hit=false;p.m.rotation.z=0;p.m.updateMatrix()}
  const dg=G.dog&&G.dog();if(dg)dg.root.visible=true}
function cheer(k){for(const f of FOLK)f.c=Math.max(f.c,k*(.7+Math.random()*.5))}
const _m=new T.Matrix4(),_q=new T.Quaternion(),_s=new T.Vector3(),_v=new T.Vector3(),_e=new T.Euler();
function updateProps(dt,time){
  for(let i=KNOCK.length-1;i>=0;i--){const k=KNOCK[i];k.t+=dt;const t=k.t,m=k.b.m;
    const y=t<.35?lerp(k.y0,.05,(t/.35)**2):.05+Math.max(0,.09*Math.sin(Math.min(1,(t-.35)/.25)*PI));
    m.position.set(k.b.p0.x,y,k.b.p0.z+k.sg*.4*ss(0,.4,t));m.rotation.set(k.b.r0.x,.3*k.sg*ss(0,.4,t),k.b.r0.z);m.updateMatrix();if(t>.7)KNOCK.splice(i,1)}
  if(R&&!R.sim){board.rotation.z=R.seeA;
    if(R.bulgeX!==null){bulge.visible=true;bulge.position.x=R.bulgeX;bulge.scale.set(1,1+.04*Math.sin(time*30),1)}else bulge.visible=false;
    const dg=G.dog&&G.dog();if(dg)dg.root.visible=!R.hide;
    if(ext.tunnel){const tm=ext.tunnel.m,k=R.tun;if(k||tm.userData.sh){tm.userData.sh=k;tm.scale.set(ext.tunnel.s0.x*(1+.035*k*Math.sin(time*27)),ext.tunnel.s0.y,ext.tunnel.s0.z*(1+.035*k*Math.sin(time*23+1)));tm.position.y=ext.tunnel.p0.y+.012*k*Math.sin(time*31);tm.updateMatrix()}}}
  for(const p of ext.poles){if(p.wob>0){p.wob=Math.max(0,p.wob-dt*1.6);p.m.rotation.z=.09*p.wob*Math.sin(time*19+p.z);p.m.updateMatrix()}}
  // spectators
  const d=G.dogPos?G.dogPos():{x:-70,z:24};
  FOLK.forEach((f,i)=>{f.c=Math.max(0,f.c-dt*.8);const hop=Math.abs(Math.sin(time*11+f.ph))*.2*Math.min(1,f.c),bob=Math.sin(time*1.7+f.ph)*.012;const yaw=Math.atan2(d.x-f.x,d.z-f.z);
    const y=f.y+bob+hop;_e.set(0,yaw,0);_q.setFromEuler(_e);
    _m.compose(_v.set(f.x,y+.3,f.z),_q,_s.set(.2,.3,.16));FOLK.ims[0].setMatrixAt(i,_m);
    _m.compose(_v.set(f.x,y+.7,f.z),_q,_s.set(.12,.13,.12));FOLK.ims[1].setMatrixAt(i,_m);
    _m.compose(_v.set(f.x-Math.sin(yaw)*.03,y+.78,f.z-Math.cos(yaw)*.03),_q,_s.set(.13,.08,.13));FOLK.ims[2].setMatrixAt(i,_m)});
  FOLK.ims.forEach(im=>im.instanceMatrix.needsUpdate=true);
  // judge
  const tgt=R&&!R.sim?d:G.player;const want=Math.atan2(tgt.x-JUDGE.x,tgt.z-JUDGE.z);judge.rotation.y+=angD(judge.rotation.y,want)*Math.min(1,dt*4);
  J.raise=Math.max(0,J.raise-dt);J.beat=Math.max(0,J.beat-dt);J.wave=Math.max(0,J.wave-dt);
  const ax=J.raise>0?-2.75:J.wave>0?-2.6+.35*Math.sin(time*11):J.beat>0?-1.7:-.12;jArm.rotation.x+=(ax-jArm.rotation.x)*Math.min(1,dt*10);
  jArm.rotation.z=J.wave>0?.25*Math.sin(time*11):0;if(!J.raise&&!J.wave&&jFlag.material!==mFlagW&&jArm.rotation.x>-.5)jFlag.material=mFlagW}

/* ───────── scoreboard ───────── */
let boardDirty=true,boardT=0;
function drawBoard(){const b=ext.board;if(!b||!G.S)return;const c=b.ctx,S=G.S,A=S.agility||{};
  c.fillStyle='#34393a';c.fillRect(0,0,256,160);c.strokeStyle='#9a6b47';c.lineWidth=10;c.strokeRect(5,5,246,150);c.textAlign='center';c.textBaseline='alphabetic';
  if(R&&!R.sim&&R.phase!=='done'){c.fillStyle='#cfc6bb';c.font='700 26px Caveat, cursive';c.fillText(R.D.name,128,36);
    c.fillStyle='#f6efe2';c.font='700 60px Caveat, cursive';c.fillText(R.time.toFixed(1)+' s',128,96);
    c.fillStyle=R.faults?'#e8806b':'#9fc7a0';c.font='700 26px Caveat, cursive';c.fillText(R.faults?`${R.faults} fault${R.faults>1?'s':''} · +${R.faults*PENALTY} s`:'clean so far',128,134)}
  else if(R&&R.phase==='done'&&R.result){const r=R.result;c.fillStyle='#cfc6bb';c.font='700 24px Caveat, cursive';c.fillText(R.D.name,128,34);
    if(r.medal){c.fillStyle=MCOL[r.medal];c.beginPath();c.arc(54,82,24,0,TAU);c.fill();c.fillStyle='#34393a';c.font='700 18px Nunito, sans-serif';c.fillText(r.medal[0].toUpperCase(),54,89)}
    c.fillStyle='#f3c95a';c.font='700 54px Caveat, cursive';c.fillText(r.final.toFixed(1)+' s',r.medal?150:128,98);
    c.fillStyle='#cfc6bb';c.font='700 22px Caveat, cursive';c.fillText(r.faults?`${r.faults} fault${r.faults>1?'s':''}`:'clear round!',128,136)}
  else{c.fillStyle='#f6efe2';c.font='700 30px Caveat, cursive';c.fillText('Best time',128,38);
    c.fillStyle='#f3c95a';c.font='700 50px Caveat, cursive';c.fillText(S.agilityBest?S.agilityBest.toFixed(1)+' s':'—',128,88);
    const best=A.best||{},md=A.medal||{};let x=40;c.font='700 20px Caveat, cursive';
    for(const k of['easy','hard']){if(md[k]){c.fillStyle=MCOL[md[k]];c.beginPath();c.arc(x,113,7,0,TAU);c.fill()}c.fillStyle='#cfc6bb';c.textAlign='left';c.fillText(`${k} ${best[k]?best[k].toFixed(1):'—'}`,x+11,120);x+=100}
    c.textAlign='center';c.fillStyle='#a79e94';c.font='700 18px Caveat, cursive';c.fillText('runs: '+(S.agilityRuns||0),128,144)}
  b.tex.needsUpdate=true}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{boardDirty=true}).catch(()=>{});

/* ───────── HUD ───────── */
const UI={};
function el(tag,cls,parent,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;if(parent)parent.appendChild(e);return e}
function ensureUI(){if(UI.hud)return;
  if(!document.getElementById('agCss')){const s=el('style');s.id='agCss';s.textContent=`
#agHud{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:45;display:flex;gap:14px;align-items:baseline;padding:4px 18px 6px;color:#3a3140;font:800 13px Nunito,system-ui,sans-serif;pointer-events:none;white-space:nowrap}
#agHud b{font:700 34px/1 Caveat,cursive;min-width:86px;text-align:center}#agHud .f{color:#d8634f}#agHud .ok{color:#3f7e8a}
#agCue{position:fixed;left:50%;bottom:128px;transform:translateX(-50%);z-index:45;width:240px;text-align:center;pointer-events:none}
#agCue svg{width:132px;height:132px;display:block;margin:0 auto}
#agCue .tg{fill:rgba(250,245,236,.55);stroke:#f3c95a;stroke-width:8}#agCue .cl{fill:none;stroke:#d8634f;stroke-width:5}#agCue .cl.in{stroke:#3f7e8a;stroke-width:7}
#agCue .ic{font:700 30px Caveat,cursive;fill:#3a3140}
#agCue .lbl{font:700 30px/1 Caveat,cursive;color:#3a3140;text-shadow:0 0 10px rgba(255,248,235,.95),0 0 3px rgba(255,248,235,.9)}
#agCue .nx{font:800 12px Nunito,sans-serif;color:#5d5560;text-shadow:0 0 8px rgba(255,248,235,.95)}
#agFb{position:fixed;left:50%;bottom:300px;transform:translate(-50%,0);z-index:46;font:700 40px/1 Caveat,cursive;pointer-events:none;opacity:0;white-space:nowrap;text-shadow:0 0 14px rgba(255,248,235,.95),0 0 4px rgba(255,248,235,.95)}
#agFb.agGo{animation:agPop 1s ease-out forwards}#agFb.long{animation-duration:1.7s}#agFb.perf{color:#c8911f}#agFb.good{color:#3f7e8a}#agFb.bad{color:#d8634f;font-size:32px}#agFb.warn{color:#7a6e74;font-size:28px}
@keyframes agPop{0%{opacity:0;transform:translate(-50%,14px) scale(.8)}12%{opacity:1;transform:translate(-50%,0) scale(1.08)}22%{transform:translate(-50%,0) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px)}}
#agBig{position:fixed;left:50%;top:36%;transform:translate(-50%,-50%);z-index:46;font:700 130px/1 Caveat,cursive;color:#fff8ee;pointer-events:none;opacity:0;text-shadow:0 4px 0 #d8634f,0 0 30px rgba(58,49,64,.35)}
#agBig.agGo{animation:agBig .9s ease-out forwards}#agBig.cnt{font-size:96px;text-shadow:0 4px 0 #3f7e8a,0 0 24px rgba(58,49,64,.3)}
@keyframes agBig{0%{opacity:0;transform:translate(-50%,-50%) scale(1.6)}20%{opacity:1;transform:translate(-50%,-50%) scale(1)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.9)}}
#agHud[hidden],#agCue[hidden],#agHelp[hidden]{display:none}
#agHelp{position:fixed;left:14px;bottom:14px;z-index:45;padding:6px 12px;font:700 12.5px Nunito,sans-serif;color:#5d5560;pointer-events:none}
.agMed{display:flex;align-items:center;gap:14px;margin:6px 0 8px}.agDisc{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;font:800 12px Nunito,sans-serif;letter-spacing:.08em;color:#3a3140;box-shadow:inset 0 -5px 0 rgba(0,0,0,.12),0 3px 10px rgba(60,40,30,.18);flex:none}
.agDisc.none{background:#e9e0cf;color:#7a6e74}.agFin{font:700 46px/1 Caveat,cursive}.agFin small{display:block;font:700 13px Nunito,sans-serif;color:#7a6e74}
.agRows{width:100%;border-collapse:collapse;font:700 13.5px Nunito,sans-serif;margin:4px 0}.agRows td{padding:4px 2px;border-bottom:1px dashed rgba(70,55,50,.15)}.agRows td:last-child{text-align:right}
.agNote{font:700 13px Nunito,sans-serif;color:#5d5560;margin:8px 0 2px}.agNote.pb{color:#c8911f;font:700 24px Caveat,cursive}.agNote.coin{color:#24545d}
.agHow{font:600 12.5px/1.45 Nunito,sans-serif;color:#5d5560;margin:8px 0 0}`;document.head.appendChild(s)}
  UI.hud=el('div','panel',document.body);UI.hud.id='agHud';UI.hud.hidden=true;UI.hc=el('span',null,UI.hud);UI.ht=el('b',null,UI.hud,'0.0');UI.hf=el('span',null,UI.hud);
  UI.cue=el('div',null,document.body);UI.cue.id='agCue';UI.cue.hidden=true;
  UI.cue.innerHTML='<svg viewBox="0 0 160 160"><circle class="tg" cx="80" cy="80" r="38"/><circle class="cl" cx="80" cy="80" r="70"/><text class="ic" x="80" y="90" text-anchor="middle">!</text></svg><div class="lbl"></div><div class="nx"></div>';
  UI.cl=UI.cue.querySelector('.cl');UI.ic=UI.cue.querySelector('.ic');UI.lbl=UI.cue.querySelector('.lbl');UI.nx=UI.cue.querySelector('.nx');
  UI.fb=el('div',null,document.body);UI.fb.id='agFb';UI.big=el('div',null,document.body);UI.big.id='agBig';
  UI.help=el('div','panel',document.body,'Space or click when the ring closes · Esc stops the run');UI.help.id='agHelp';UI.help.hidden=true}
function feedback(txt,cls,long){ensureUI();const f=UI.fb;f.textContent=txt;f.className='';void f.offsetWidth;f.className='agGo '+cls+(long?' long':'')}
function bigText(txt,cls){ensureUI();const b=UI.big;b.textContent=txt;b.className='';void b.offsetWidth;b.className='agGo'+(cls?' '+cls:'')}
function showHud(on){ensureUI();UI.hud.hidden=!on;UI.help.hidden=!on;if(!on){UI.cue.hidden=true;UI.fb.className='';UI.big.className=''}}
const ICON={jump:'⤴',hoop:'◯',weave:'≀',tunnel:'⌒',seesaw:'⟋',table:'▭'};
function updateUI(){if(!R||R.sim||!UI.hud)return;
  UI.hc.textContent=R.D.name;UI.ht.textContent=R.time.toFixed(1);UI.hf.textContent=R.faults?`${R.faults} fault${R.faults>1?'s':''}`:'clean';UI.hf.className=R.faults?'f':'ok';
  const ci=R.phase==='run'?cueInfo():null;
  if(ci&&ci.until<=R.D.lead){const k=clamp(ci.until/R.D.lead,0,1),a=Math.abs(ci.until);UI.cue.hidden=false;UI.cl.setAttribute('r',(38+60*k).toFixed(1));
    UI.cl.setAttribute('class','cl'+(a<=R.D.good?' in':''));UI.lbl.textContent=ci.leg.label;UI.ic.textContent=ICON[ci.leg.k]||'!';UI.nx.textContent=ci.leg.name}
  else UI.cue.hidden=true}

/* ───────── input ───────── */
const live=()=>R&&!R.sim&&(R.phase==='run'||R.phase==='count'||R.phase==='walk'||R.phase==='cele');
function press(){if(!R||R.sim)return;if(R.phase==='count'||R.phase==='walk'){feedback('Wait for GO!','warn');return}if(R.phase!=='run')return;
  const ci=cueInfo();if(!ci||ci.until>R.D.lead)return;
  const e=ci.until,a=Math.abs(e);grade(ci.leg,a<=R.D.perf?'perfect':a<=R.D.good?'good':e>0?'early':'late',e)}
window.addEventListener('keydown',e=>{if(!live())return;const k=e.key;
  if(k===' '||k==='Enter'){e.preventDefault();if(!e.repeat)press()}
  else if(k==='Escape'){e.preventDefault();abortRun('Run called off.')}},true);
let lastPress=0;
window.addEventListener('pointerdown',e=>{if(!live()||!e.target||e.target.tagName!=='CANVAS')return;const n=performance.now();if(n-lastPress<60)return;lastPress=n;press()},true);
try{G.onPick&&G.onPick(()=>live())}catch(e){}

/* ───────── start / finish / abort ───────── */
const SPEC={type:'drive',look:false,tick:(dt,D,t,time)=>stepRun(dt,D,t,time),
  anim:(rig,dt,time,D)=>{if(!R||R.sim)return;const L=R.legs&&R.legs[R.li];if(R.phase==='run'||R.phase==='cele'){if(L&&L.anim)L.anim(rig,dt,time,D)}},
  then:v=>{if(v==='done')finishRun()}};
function startRun(dk){const S=G.S;if(!S)return;
  if(S.need.energy<15){G.toast(`${nm()} is too tired for the course. Maybe after a nap.`);return}
  if(dk==='hard'&&G.level()<2){G.toast('The hard course opens at bond level 2.');return}
  par(dk);R=makeRun(dk,false,G.level(),S.need.energy);R.legs=buildLegs(dk);R.phase='walk';
  setupProps(dk);G.lockInput(true);showHud(true);boardDirty=true;
  G.toast(`${nm()} trots to the start line…`);
  const d=G.dogPos();if(Math.hypot(d.x-START.x,d.z-START.z)>45)G.setDog(START.x+2,START.z+3);
  const go=()=>{if(!R||R.phase!=='walk')return;const p=G.dogPos();if(Math.hypot(p.x-START.x,p.z-START.z)>1.2)G.setDog(START.x,START.z,-PI/2);
    R.phase='count';R.ct=0;R.lastBeat=0;G.dogScript(SPEC)};
  G.dogScript({type:'goto',x:START.x,z:START.z,speed:4,then:go})}
function onFinishLine(){bigText('Finish!');G.sfx('chime');cheer(1.6);J.wave=2.5;jFlag.material=mFlagW;
  for(let i=0;i<2;i++)G.emit('spark',V(FIN_X,2.2,24.3+i*3.4),5,{size:.2,spread:.8,up:.6})}
function abortRun(msg){if(!R)return;R=null;resetProps();showHud(false);G.camRelease();G.lockInput(false);try{G.dogFree()}catch(e){}if(msg)G.toast(msg);boardDirty=true}
function rank(m){return RANK[m]||0}
function finishRun(){const r=R;if(!r||r.sim)return;r.phase='done';showHud(false);
  const S=G.S,A=agS(),dk=r.dk,P=par(dk);
  const time=Math.round(r.time*100)/100,final=Math.round((r.time+PENALTY*r.faults)*100)/100,medal=medalFor(dk,final,P);
  const prev=A.best[dk],pb=!prev||final<prev,first=!(S.agilityRuns>0);
  if(pb)A.best[dk]=final;if(!S.agilityBest||final<S.agilityBest)S.agilityBest=final;
  S.agilityRuns=(S.agilityRuns||0)+1;A.runs[dk]=(A.runs[dk]|0)+1;
  if(medal&&rank(medal)>rank(A.medal[dk]))A.medal[dk]=medal;
  const day=today();if(A.day!==day){A.day=day;A.paid=0}
  let coins=0;if(medal&&A.paid<DAILY){coins=r.D.pay[medal];A.paid++}
  S.need.energy=cl(S.need.energy-r.D.en);S.need.joy=cl(S.need.joy+10);
  const perf=r.grades.filter(g=>g==='perfect').length,good=r.grades.filter(g=>g==='good').length,miss=r.grades.length-perf-good;
  A.last={dk,time,faults:r.faults,final,medal,perf,at:Date.now()};
  r.result={time,final,faults:r.faults,medal,pb,prev,coins,perf,good,miss,par:P};
  try{G.bond(medal==='gold'?2.5:medal==='silver'?2:medal?1.5:1,'agility');if(coins)G.earn(coins,`${medal} medal, ${r.D.name.toLowerCase()}`);
    const cn=r.D.name.toLowerCase(),fs=final.toFixed(1);
    G.moment('first-agility',`${nm()}'s first run on the agility course: ${fs} seconds, tail going the whole way round.`);
    if(dk==='hard')G.moment('agility-hard',`${nm()} took on the hard agility course for the first time: ${fs} seconds.`);
    if(!r.faults)G.moment('agility-clean',`A clear round! ${nm()} ran the whole ${cn} without a single fault.`);
    if(medal==='gold')G.moment('agility-gold-'+dk,`Gold on the ${cn}! ${fs} seconds. The judge's flag went straight up.`);
    if(r.grades.length&&perf===r.grades.length)G.moment('agility-perfect',`Every command perfectly timed. You and ${nm()} moved like one dog.`);
    if(pb&&prev){A.pbs++;if(A.pbs<=8)G.moment('agility-pb-'+A.pbs,`New personal best on the ${cn}: ${fs} s, ${(prev-final).toFixed(1)} s faster than before.`);G.emit('heart',dogHead(),4,{size:.18,spread:.6,up:.7})}
    if(final<P*.92)G.moment('agility-ace',`${nm()} flew round the ${cn} in ${fs} seconds. The bleachers went wild.`)}catch(e){console.error(e)}
  boardDirty=true;
  setTimeout(()=>{if(R===r)showResults(r)},350)}
function showResults(r){const res=r.result,dk=r.dk;
  const title=res.medal?res.medal[0].toUpperCase()+res.medal.slice(1)+' medal!':res.faults?'Course complete':'Clear round!';
  const body=G.sheet(title,`${nm()} ran the ${r.D.name.toLowerCase()}.`);
  if(!body){endAll();return}r.sheet=true;
  const md=el('div','agMed',body),disc=el('div','agDisc'+(res.medal?'':' none'),md,res.medal?res.medal.toUpperCase():'NO MEDAL');if(res.medal)disc.style.background=MCOL[res.medal];
  const fin=el('div','agFin',md,res.final.toFixed(2)+' s');el('small',null,fin,res.faults?`${res.time.toFixed(2)} s + ${res.faults} × ${PENALTY} s`:'no faults');
  const tb=el('table','agRows',body),row=(a,b)=>{const tr=el('tr',null,tb);el('td',null,tr,a);el('td',null,tr,b)};
  row('Run time',res.time.toFixed(2)+' s');row('Faults',res.faults?r.flist.join(', '):'none');
  row('Timing',`${res.perf} perfect · ${res.good} good · ${res.miss} missed`);
  const m=r.D.medal;row('Medal times',`gold ≤ ${(res.par*m[0]).toFixed(1)} · silver ≤ ${(res.par*m[1]).toFixed(1)} · bronze ≤ ${(res.par*m[2]).toFixed(1)}`);
  if(res.pb&&res.prev)el('div','agNote pb',body,`New personal best! (was ${res.prev.toFixed(1)} s)`);else if(res.pb)el('div','agNote pb',body,'First time on the board!');
  else el('div','agNote',body,`Personal best: ${agS().best[dk].toFixed(1)} s`);
  el('div','agNote coin',body,res.coins?`+${res.coins} coins`:res.medal?`Prize runs used up for today (${DAILY}/${DAILY}). Times still count.`:`Medals pay coins (up to ${DAILY} prize runs a day).`);
  const rowB=el('div','plRow',body);rowB.style.marginTop='10px';
  if(G.S.need.energy>=15){const b=el('button','plIt',rowB,'Run it again');b.type='button';b.onclick=()=>{r.again=dk;G.closeSheet()}}
  const c=el('button','plIt',rowB,'Choose a course');c.type='button';c.onclick=()=>{r.again='menu';G.closeSheet()};
  const d=el('button','plIt',rowB,'Done');d.type='button';d.onclick=()=>G.closeSheet()}
function endAll(){const r=R;R=null;resetProps();showHud(false);G.camRelease();G.lockInput(false);try{G.dogFree()}catch(e){}boardDirty=true;
  if(r&&r.again==='menu')setTimeout(openMenu,60);else if(r&&r.again)setTimeout(()=>startRun(r.again),60)}

/* ───────── course chooser ───────── */
function openMenu(){const S=G.S;if(!S)return;const lv=G.level(),A=agS(),left=paidLeft();
  const body=G.sheet('Agility yard',`Run the course with ${nm()}. You call the commands.`);if(!body){startRun('easy');return}
  const tired=S.need.energy<15;
  const mk=(dk,desc,lock)=>{const D=DIFF[dk],b=el('button','plIt',body);b.type='button';b.style.width='100%';b.style.marginTop='8px';
    const best=A.best[dk],md=A.medal[dk];const sw=el('span','sw',b);sw.style.background=md?MCOL[md]:'#e9e0cf';
    const tx=el('span',null,b);el('span',null,tx,D.name);el('small',null,tx,lock||desc);el('small',null,tx,(best?`best ${best.toFixed(1)} s`:'no time yet')+` · gold pays ${D.pay.gold}, silver ${D.pay.silver}, bronze ${D.pay.bronze}`);
    if(lock||tired)b.disabled=true;else b.onclick=()=>{G.closeSheet();startRun(dk)}};
  mk('easy','9 obstacles: jumps, hoop, weave, tunnel, see-saw and the pause table. Roomy timing.');
  mk('hard','Raised bars, a spread jump and tight timing. Pays more.',lv<2?'Unlocks at bond level 2.':'');
  el('p','agHow',body,tired?`${nm()} is too tired to run. Let them rest or nap first.`:
    `How to play: a ring closes in on a gold circle before each obstacle. Press Space or click as it lands. Perfect timing is fast. Early, late or no command means a refusal or a knocked bar: +${PENALTY} s each. A higher bond and more energy make ${nm()} quicker.`);
  el('p','agHow',body,left?`Prize runs left today: ${left} of ${DAILY}.`:`No prize runs left today. Times still count for your best.`)}
window.VENUE_OVERRIDES.agility=function(){try{if(R){G.toast(`${nm()} is busy right now.`);return}openMenu()}catch(e){console.error('agility',e)}};

/* ───────── per-frame ───────── */
const CAM_ANCHOR={x:-69,z:-24};
function update(dt,time){dt=Math.min(dt,.1);
  try{updateProps(dt,time)}catch(e){console.error(e)}
  if(R&&!R.sim){
    if((R.phase==='count'||R.phase==='run'||R.phase==='cele')&&G.dogState&&G.dogState()!=='script'){abortRun(`${nm()} lost interest in the course.`);return}
    if(R.phase==='walk'&&G.dogState&&!['script','scriptHold'].includes(G.dogState())){abortRun(null);return}
    if(R.phase==='walk'||R.phase==='count'){G.camHold(V(-53.4,2.3,17.6),V(-60.5,.35,14));
      if(R.phase==='count'){const n=3-Math.floor(R.ct);if(n!==R.lastBeat){R.lastBeat=n;if(n>=1)bigText(String(n));else bigText('GO!')}}}
    else{const d=G.dogPos();let ax=CAM_ANCHOR.x-d.x,az=CAM_ANCHOR.z-d.z;const l=Math.hypot(ax,az)||1;ax/=l;az/=l;
      const close=R.phase==='cele'||R.phase==='done',dist=close?3.6:6,h=close?1.5:2.6;
      G.camHold(V(d.x+ax*dist,h,d.z+az*dist),V(d.x,.45+d.y*.5,d.z))}
    if(R.phase==='done'&&R.sheet&&!document.getElementById('plSheet'))endAll();
    updateUI();
    boardT-=dt;if(boardT<=0&&(R&&R.phase!=='done')){boardT=.1;boardDirty=true}}
  if(boardDirty&&G.S){boardDirty=false;try{drawBoard()}catch(e){console.error(e)}}}

return{boxes,circles,places:[],update,interact(){}}
}});
})();
