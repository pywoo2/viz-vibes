/* dog.js — the puppy model (the original cute design) plus look options.
   window.makeDogBuilder({mk,SPH,gm}) → buildDog(coat, ears, opts)
     coat: key of DOG_COATS, or a look object {coat,ears,tail,mark,size}
     ears: 'floppy' | 'pointy' | 'button' | 'long'
     opts: {tail:'wag'|'curl'|'plume'|'stub', mark:'classic'|'socks'|'blaze'|'mask'|'patch', size:'petite'|'standard'|'big'}
   Rig: {root, body, neck, head, eyes[2], ears[2], tongue, mouth, tail, legs[4], floppy} */
(function(){
const COATS={
  honey:{b:0xd9a066,l:0xf4dfbf,d:0x8a5a32,sw:'#d9a066'},
  cocoa:{b:0x7b5338,l:0xcfa786,d:0x3f2a1c,sw:'#7b5338'},
  cream:{b:0xeedfc2,l:0xfbf4e6,d:0xb89c78,sw:'#eedfc2'},
  ginger:{b:0xcb7a44,l:0xf3d6b4,d:0x7a3f22,sw:'#cb7a44'},
  charcoal:{b:0x55555e,l:0xa7a7b0,d:0x2d2d33,sw:'#55555e'},
  midnight:{b:0x2f2c33,l:0x8a8590,d:0x19171b,sw:'#2f2c33'},
  silver:{b:0x9ba4ae,l:0xe2e6eb,d:0x5b636d,sw:'#9ba4ae'},
  spotted:{b:0xf3eee5,l:0xffffff,d:0x34343a,spots:1,sw:'radial-gradient(circle at 30% 30%,#34343a 13%,transparent 15%),radial-gradient(circle at 70% 58%,#34343a 11%,transparent 13%),radial-gradient(circle at 38% 74%,#34343a 8%,#f3eee5 10%)'},
  tricolor:{b:0xc98a4b,l:0xfaf3e8,d:0x2c2a2e,saddle:1,sw:'linear-gradient(180deg,#2c2a2e 0 38%,#c98a4b 38% 72%,#faf3e8 72%)'}
};
const LOOKS={
  ears:[['floppy','Floppy'],['pointy','Pointy'],['button','Button'],['long','Long']],
  tail:[['wag','Wagger'],['curl','Curly'],['plume','Fluffy'],['stub','Stubby']],
  mark:[['classic','Classic'],['socks','Socks'],['blaze','Blaze'],['mask','Mask'],['patch','Eye patch']],
  size:[['petite','Petite'],['standard','Standard'],['big','Big']]
};
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const texCache={};
// Spots and saddles are painted into the coat texture (sphere UVs), so nothing bulges off the body.
function coatTex(kind,C,seed){const k=kind+seed+C.b;if(texCache[k])return texCache[k];
  const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');x.fillStyle=hex(C.b);x.fillRect(0,0,256,128);
  if(kind==='spots'){let s=seed*7919;const r=()=>(s=(s*9301+49297)%233280)/233280;x.fillStyle=hex(C.d);
    for(let i=0;i<22;i++){const px=r()*256,py=18+r()*92,rad=3.5+r()*5.5;for(const o of[-256,0,256]){x.beginPath();x.ellipse(px+o,py,rad*1.25,rad,r()*3,0,Math.PI*2);x.fill()}}}
  if(kind==='saddle'){x.fillStyle=hex(C.d);x.beginPath();x.moveTo(0,0);x.lineTo(256,0);x.lineTo(256,44);
    for(let i=16;i>=0;i--){x.lineTo(i*16,44+Math.sin(i*1.3)*5)}x.closePath();x.fill()}
  const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;return texCache[k]=t}

window.DOG_COATS=COATS;window.DOG_LOOKS=LOOKS;
window.makeDogBuilder=function(K){const {mk,SPH,gm}=K;
  const CURL=new THREE.TorusGeometry(.085,.032,8,16,Math.PI*1.4);
  return function buildDog(coat,ears,opts){
    if(coat&&typeof coat==='object'){opts=coat;ears=coat.ears;coat=coat.coat}
    opts=opts||{};const tailT=opts.tail||'wag',mark=opts.mark||'classic',size=opts.size||'standard';ears=ears||'floppy';
    const C=COATS[coat]||COATS.honey,T=(c,o)=>new THREE.MeshToonMaterial(Object.assign({color:c,gradientMap:gm},o||{}));
    const tex=C.spots?'spots':C.saddle?'saddle':null;
    const mb=T(C.b),ml=T(C.l),md=T(C.d),dark=T(0x2a2224),white=T(0xffffff);
    const mBody=tex?T(0xffffff,{map:coatTex(tex,C,3)}):mb,mHead=C.spots?T(0xffffff,{map:coatTex('spots',C,11)}):mb,mLeg=C.spots?T(0xffffff,{map:coatTex('spots',C,5)}):mb;
    const root=new THREE.Group(),body=new THREE.Group();body.position.set(0,.44,-.22);root.add(body);
    mk(SPH,mBody,0,.02,.24,body).scale.set(.25,.24,.43);
    mk(SPH,ml,0,-.07,.26,body).scale.set(.21,.18,.36);
    mk(SPH,ml,0,.02,.5,body).scale.set(.19,.2,.16);
    const neck=new THREE.Group();neck.rotation.order='YXZ';neck.position.set(0,.14,.55);body.add(neck);
    mk(SPH,mb,0,.06,0,neck).scale.set(.13,.16,.13);
    const col=mk(new THREE.TorusGeometry(.125,.022,8,20),T(0xd2504a),0,.02,0,neck);col.rotation.x=Math.PI/2+.25;
    mk(SPH,T(0xe8c45a),0,-.04,.13,neck).scale.setScalar(.03);
    const head=new THREE.Group();head.position.set(0,.17,.06);neck.add(head);
    mk(SPH,mHead,0,0,0,head).scale.set(.19,.18,.19);
    mk(SPH,ml,0,-.05,.15,head).scale.set(.105,.085,.12);
    if(mark==='blaze')mk(SPH,ml,0,.08,.13,head).scale.set(.032,.085,.06);
    if(mark==='mask')for(const s of[1,-1])mk(SPH,md,s*.08,.04,.115,head).scale.set(.07,.06,.05);
    if(mark==='patch')mk(SPH,md,-.085,.045,.115,head).scale.set(.065,.062,.05);
    mk(SPH,dark,0,-.015,.265,head).scale.setScalar(.038);
    const eyes=[1,-1].map(s=>{const e=mk(SPH,dark,s*.085,.04,.14,head);e.scale.setScalar(.034);mk(SPH,white,.3,.35,.75,e).scale.setScalar(.33);return e});
    const earG=[1,-1].map(s=>{const g=new THREE.Group();
      if(ears==='pointy'){g.position.set(s*.1,.14,-.02);mk(new THREE.ConeGeometry(.075,.18,10),mb,0,.08,0,g);mk(new THREE.ConeGeometry(.045,.11,8),ml,0,.06,.025,g)}
      else if(ears==='button'){g.position.set(s*.12,.14,.0);mk(SPH,md,0,-.03,.02,g).scale.set(.045,.075,.075)}
      else if(ears==='long'){g.position.set(s*.15,.08,-.01);mk(SPH,md,0,-.15,0,g).scale.set(.045,.19,.09)}
      else{g.position.set(s*.15,.1,-.01);mk(SPH,md,0,-.1,0,g).scale.set(.045,.13,.09)}
      head.add(g);return g});
    const tongue=mk(new THREE.BoxGeometry(.06,.012,.1),T(0xe98a8a),0,-.1,.2,head);tongue.visible=false;
    const mouth=new THREE.Object3D();mouth.position.set(0,-.09,.27);head.add(mouth);
    const tail=new THREE.Group();tail.position.set(0,.1,-.16);body.add(tail);
    if(tailT==='curl'){const c=mk(CURL,mb,0,.09,.06,tail);c.rotation.y=Math.PI/2;c.rotation.z=-.6;mk(SPH,ml,0,.19,.04,tail).scale.setScalar(.034)}
    else if(tailT==='plume'){for(let k=0;k<5;k++){const r=.045+k*.012;mk(SPH,k>3?ml:mb,0,.05+k*.06,-.01*k,tail).scale.set(r,r*1.25,r)}}
    else if(tailT==='stub'){mk(SPH,mb,0,.04,0,tail).scale.set(.05,.07,.05)}
    else{mk(new THREE.CylinderGeometry(.03,.045,.3,8),mb,0,.15,0,tail);mk(SPH,ml,0,.3,0,tail).scale.setScalar(.035)}
    const legs=[[.13,.46],[-.13,.46],[.13,.02],[-.13,.02]].map(([x,z],i)=>{const p=new THREE.Group();p.position.set(x,-.02,z);body.add(p);
      if(i>1)mk(SPH,mLeg,0,-.02,0,p).scale.set(.1,.15,.14);
      if(mark==='socks'){mk(new THREE.CylinderGeometry(.055,.05,.2,8),mLeg,0,-.1,0,p);mk(new THREE.CylinderGeometry(.051,.045,.17,8),ml,0,-.275,0,p)}
      else mk(new THREE.CylinderGeometry(.055,.045,.36,8),mLeg,0,-.18,0,p);
      mk(SPH,ml,0,-.38,.02,p).scale.set(.065,.045,.08);return p});
    root.scale.setScalar(size==='petite'?.88:size==='big'?1.14:1);
    root.traverse(o=>{if(o.isMesh)o.castShadow=true});
    return {root,body,neck,head,eyes,ears:earG,tongue,mouth,tail,legs,floppy:ears!=='pointy'};
  }};
})();
