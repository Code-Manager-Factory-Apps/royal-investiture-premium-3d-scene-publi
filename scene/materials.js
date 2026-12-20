import * as THREE from 'three';

const N = 256;
const rng = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

function tex(paint, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  paint(c.getContext('2d'), N, rng(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

function woven(base, seed, { step = 5, diagonal = false, accent } = {}) {
  return tex((g, n, r) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += step) for (let x = 0; x < n; x += step) {
      const hi = r() > .5; g.fillStyle = hi ? 'rgba(255,255,255,.075)' : 'rgba(0,0,0,.12)';
      g.fillRect(x + (hi ? 1 : 0), y, step * .58, step * .65);
      g.fillStyle = hi ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.075)'; g.fillRect(x, y + step*.7, step*.55, step*.25);
    }
    if (diagonal) { g.strokeStyle = accent || 'rgba(205,220,235,.2)'; g.lineWidth = 1; for (let x=-n;x<2*n;x+=9) { g.beginPath();g.moveTo(x,0);g.lineTo(x-n,n);g.stroke(); } }
    for (let i=0;i<430;i++) { g.fillStyle = r()>.5?'rgba(255,255,255,.08)':'rgba(0,0,0,.09)';g.fillRect(r()*n,r()*n,1+r()*2,1); }
  }, seed);
}

function goldMap() {
  return tex((g,n,r) => {
    const grad=g.createLinearGradient(0,0,n,n); [['0','#80551e'],['.2','#e1bf69'],['.48','#a87528'],['.72','#efd47e'],['1','#78501b']].forEach(([p,c])=>grad.addColorStop(+p,c));
    g.fillStyle=grad;g.fillRect(0,0,n,n);
    for(let x=0;x<n;x+=3){g.fillStyle=x%6?'rgba(255,245,190,.18)':'rgba(48,29,8,.18)';g.fillRect(x,0,1,n);}
    for(let i=0;i<500;i++){g.fillStyle=r()>.5?'rgba(255,255,220,.2)':'rgba(55,32,7,.16)';g.fillRect(r()*n,r()*n,1,1);}
  },21);
}

function carpetMap() {
  return tex((g,n,r)=>{
    g.fillStyle='#873128';g.fillRect(0,0,n,n);
    for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){g.fillStyle=r()>.5?'rgba(255,196,105,.18)':'rgba(45,15,16,.2)';g.fillRect(x,y,2,2);}
    for(let y=-32;y<n+32;y+=32)for(let x=-32;x<n+32;x+=32){g.strokeStyle='#d5a954';g.lineWidth=1.3;g.beginPath();g.moveTo(x+16,y+3);g.lineTo(x+29,y+16);g.lineTo(x+16,y+29);g.lineTo(x+3,y+16);g.closePath();g.stroke();g.strokeRect(x+8,y+8,16,16);g.fillStyle='#e7c77a';g.beginPath();g.arc(x+16,y+16,2,0,7);g.fill();}
  },31);
}

function woodMap() {
  return tex((g,n,r)=>{
    g.fillStyle='#604027';g.fillRect(0,0,n,n);
    for(let row=0;row<16;row++)for(let col=0;col<5;col++){
      const x=col*64+(row%2?-32:0),y=row*16;g.fillStyle=r()>.5?'#94663b':'#79512f';g.fillRect(x,y,64,16);g.strokeStyle='rgba(36,21,11,.75)';g.lineWidth=1.4;g.strokeRect(x,y,64,16);
      g.strokeStyle='rgba(236,186,111,.23)';g.lineWidth=1;for(let k=0;k<4;k++){g.beginPath();g.moveTo(x+4,y+3+k*3);g.bezierCurveTo(x+20,y+k*3,x+43,y+8+k,y+60,y+4+k*3);g.stroke();}
    }
  },42);
}

function musicMap() {
  return tex((g,n,r)=>{
    g.fillStyle='#f1ead6';g.fillRect(0,0,n,n);g.fillStyle='#302923';g.font='bold 12px serif';g.fillText('♬  Andante  ♬',22,28);
    for(let row=0;row<3;row++){const y=53+row*65;g.strokeStyle='#534d43';g.lineWidth=1;for(let l=0;l<5;l++){g.beginPath();g.moveTo(16,y+l*5);g.lineTo(240,y+l*5);g.stroke();}
      for(let i=0;i<8;i++){const x=28+i*27+r()*5,yy=y+10+Math.floor(r()*4)*5;g.fillStyle='#201e1a';g.beginPath();g.ellipse(x,yy,4,3,-.3,0,7);g.fill();g.fillRect(x+3,yy-23,1.4,23);}}
    for(let i=0;i<240;i++){g.fillStyle='rgba(115,98,73,.1)';g.fillRect(r()*n,r()*n,1,1);}
  },57);
}

function skinMap(base, warm, highlight, seed) {
  return tex((g, n, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    // Subtle organic tonal variation & soft pore grain (no woven fabric grid)
    for (let i = 0; i < 65; i++) {
      const x = r() * n, y = r() * n, rad = 16 + r() * 34;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, i % 2 ? warm : highlight);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,240,225,0.035)' : 'rgba(65,30,18,0.035)';
      g.fillRect(r() * n, r() * n, 1.5, 1.5);
    }
  }, seed);
}

function hairMap(base, light, dark, seed) {
  return tex((g, n, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 420; i++) {
      const y = r() * n;
      g.strokeStyle = r() > 0.45 ? light : dark;
      g.lineWidth = 0.8 + r() * 1.4;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(n * 0.33, y + (r() - 0.5) * 6, n * 0.66, y + (r() - 0.5) * 6, n, y);
      g.stroke();
    }
  }, seed);
}

const std = (color,map,roughness,metalness=0,extra={}) => new THREE.MeshStandardMaterial({color,map,roughness,metalness,...extra});

export function createMaterials() {
  const skinA=std('#d8ac90',skinMap('#d4a689','rgba(196,120,98,0.09)','rgba(242,216,194,0.08)',3),.60), skinB=std('#aa7250',skinMap('#a46c4a','rgba(142,80,48,0.10)','rgba(202,150,112,0.08)',4),.58);
  const hairA=std('#b8b5ae',hairMap('#aca9a2','rgba(232,230,224,0.28)','rgba(110,108,104,0.22)',5),.74), hairB=std('#1d1917',hairMap('#1b1715','rgba(68,58,52,0.26)','rgba(8,6,6,0.32)',6),.68);
  const navyTunic=std('#111a2b',woven('#101a2b',7),.63), navyVelvet=std('#171a2a',woven('#171a2a',8,{step:8}),.92), navyTrousers=std('#151c2b',woven('#151d2b',9),.8);
  const blueSuit=std('#244c70',woven('#244d72',10,{diagonal:true}),.57), whiteShirt=std('#e9e5d9',woven('#e8e4da',11,{step:10}),.45);
  const tieSilk=std('#21456d',tex((g,n)=>{g.fillStyle='#183b60';g.fillRect(0,0,n,n);g.strokeStyle='rgba(208,182,117,.5)';g.lineWidth=2;for(let x=-n;x<2*n;x+=15){g.beginPath();g.moveTo(x,0);g.lineTo(x-n,n);g.stroke();}for(let y=12;y<n;y+=32)for(let x=10;x<n;x+=32){g.fillStyle='#dfc783';g.beginPath();g.moveTo(x,y-5);g.lineTo(x+4,y);g.lineTo(x,y+5);g.lineTo(x-4,y);g.closePath();g.fill();}},12),.28);
  const redVelvet=std('#681d2d',woven('#581a2a',13,{step:8}),.93), carpet=std('#842c25',carpetMap(),.9), parquetWood=std('#80552f',woodMap(),.48);
  const guestWine=std('#692139',tex((g,n,r)=>{g.fillStyle='#632039';g.fillRect(0,0,n,n);for(let i=0;i<520;i++){g.fillStyle=r()>.5?'#f0cb83':'#b9844a';g.beginPath();g.arc(r()*n,r()*n,1+r(),0,7);g.fill();}},15),.34,.18);
  const guestDark=std('#222a32',woven('#242b32',16,{step:7}),.78), goldBraid=std('#d7ad50',goldMap(),.34,.58);
  const goldOrnament=new THREE.MeshPhysicalMaterial({color:'#d8b45d',map:goldMap(),metalness:.78,roughness:.25,clearcoat:.24,clearcoatRoughness:.25});
  const beltMap=tex((g,n)=>{const a=g.createLinearGradient(0,0,0,n);a.addColorStop(0,'#e6c46c');a.addColorStop(.48,'#a77424');a.addColorStop(1,'#e3bf62');g.fillStyle=a;g.fillRect(0,0,n,n);for(let y=18;y<n;y+=64){g.fillStyle='#742331';g.fillRect(0,y,n,16);g.fillStyle='rgba(255,226,150,.6)';g.fillRect(0,y-3,n,2);g.fillRect(0,y+16,n,2);}for(let x=0;x<n;x+=32){g.strokeStyle='rgba(255,238,172,.35)';g.beginPath();g.moveTo(x,0);g.lineTo(x,n);g.stroke();}},17);
  const goldBelt=std('#d0a646',beltMap,.36,.55), silverMetal=new THREE.MeshPhysicalMaterial({color:'#c4cbd0',metalness:.82,roughness:.23,clearcoat:.28});
  const insigniaEnamel=new THREE.MeshPhysicalMaterial({color:'#b88f37',metalness:.68,roughness:.24,clearcoat:.8,clearcoatRoughness:.16});
  const leatherBlack=std('#171719',woven('#171719',18,{step:9}),.34), palaceWall=std('#d8c8a4',woven('#d4c29b',19,{step:16}),.78);
  const palaceMarble=std('#e8dfcb',tex((g,n)=>{g.fillStyle='#e4dcc8';g.fillRect(0,0,n,n);g.strokeStyle='rgba(142,116,85,.17)';g.lineWidth=2;for(let k=0;k<8;k++){g.beginPath();g.moveTo(k*40-30,0);g.bezierCurveTo(k*40+45,70,k*40-30,150,k*40+25,n);g.stroke();}},20),.26);
  const glassLens=new THREE.MeshPhysicalMaterial({color:'#8298a7',metalness:.15,roughness:.12,transmission:.12,transparent:true,opacity:.78,ior:1.5,thickness:.025,clearcoat:1});
  const crystal=new THREE.MeshPhysicalMaterial({color:'#eaf2f3',metalness:.05,roughness:.08,transmission:.82,transparent:true,opacity:.35,ior:1.52,thickness:.08,clearcoat:1});
  const candleGlow=new THREE.MeshStandardMaterial({color:'#ffd17a',emissive:'#ff9d32',emissiveIntensity:1.35,roughness:.3});
  const sheetMusic=std('#eee7d4',musicMap(),.88), darkWood=std('#40291e',woodMap(),.42);
  return {skinA,skinB,hairA,hairB,navyTunic,navyVelvet,navyTrousers,blueSuit,whiteShirt,tieSilk,redVelvet,carpet,parquetWood,guestWine,guestDark,goldBraid,goldOrnament,goldBelt,silverMetal,insigniaEnamel,leatherBlack,palaceWall,palaceMarble,glassLens,crystal,candleGlow,sheetMusic,darkWood};
}

export function createLoftGeometry(rings, closedCaps = true) {
  if (!Array.isArray(rings)||rings.length<2||!rings.every(r=>Array.isArray(r)&&r.length===rings[0].length&&r.length>=3)) throw new TypeError('Expected at least two equal-length rings');
  const count=rings[0].length, pos=[], uv=[], idx=[];
  for(let j=0;j<rings.length;j++)for(let i=0;i<count;i++){const p=rings[j][i];pos.push(p[0],p[1],p[2]);uv.push(i/count,j/(rings.length-1));}
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<count;i++){const a=j*count+i,b=j*count+(i+1)%count,c=(j+1)*count+(i+1)%count,d=(j+1)*count+i;idx.push(a,b,d,b,c,d);}
  if(closedCaps)for(const end of [0,rings.length-1]){let x=0,y=0,z=0;for(const p of rings[end]){x+=p[0]/count;y+=p[1]/count;z+=p[2]/count;}const center=pos.length/3;pos.push(x,y,z);uv.push(.5,.5);const first=pos.length/3;for(const p of rings[end]){pos.push(...p);uv.push(.5+p[0]-x,.5+p[2]-z);}for(let i=0;i<count;i++){const a=first+i,b=first+(i+1)%count;idx.push(...(end===0?[center,b,a]:[center,a,b]));}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo;
}

export function createTube(points, radius = 0.01, tubularSegs = 24, radialSegs = 10) {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>p.isVector3?p:new THREE.Vector3(p[0],p[1],p[2])));
  return new THREE.TubeGeometry(curve,tubularSegs,radius,radialSegs,false);
}
