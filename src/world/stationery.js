import * as THREE from '../../vendor/three/build/three.module.min.js';
import { mergeGeometries } from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

// One stock of patterned sheets, shared by the houses, garden cutouts and streets.
const sheets = new Map();
export function paperStock(name) {
  if (!sheets.has(name)) {
    const map = new THREE.TextureLoader().load(new URL(`../../assets/papercut/stationery/${name}.jpg`, import.meta.url).href);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    sheets.set(name, map);
  }
  return sheets.get(name);
}

const inks = new Map();
let season = 'summer';
function updateInk(mat) {
  const mask = mat.userData.seasonMask;
  mat.visible = mask === 'leaves' ? season !== 'winter' : mask === 'all' || mask === season;
  if (mask === 'leaves') mat.userData.leafInk.set({
    spring: 0xa6c479, summer: 0x428260, autumn: 0xe49545, winter: 0xffffff,
  }[season]);
}
export function setStationerySeason(value) {
  season = value;
  inks.forEach(updateInk);
}

function printedInk(print, mask) {
  const key = print + '/' + mask;
  if (!inks.has(key)) {
    const mat = new THREE.MeshLambertMaterial({map:paperStock(mask === 'winter' && print === 'fiber' ? 'snow' : print),vertexColors:true,
      emissive:0x473124,emissiveIntensity:.19});
    mat.userData.seasonMask=mask;
    if (mask === 'leaves') {
      mat.userData.leafInk=new THREE.Color();
      mat.onBeforeCompile=shader=>{
        shader.uniforms.leafInk={value:mat.userData.leafInk};
        shader.fragmentShader='uniform vec3 leafInk;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          diffuseColor.rgb=mix(diffuseColor.rgb,leafInk*(.70+1.4*value),.63);
        `);
      };
      mat.customProgramCacheKey=()=>'orchard-seasonal-ink';
    }
    updateInk(mat);
    inks.set(key,mat);
  }
  return inks.get(key);
}

const paints = {
  rodi:   { ink: 0x354158, trim: 0xdaaa56, bloom: 0xc86c49 },
  jarvis: { ink: 0x943e2e, trim: 0xe7b857, bloom: 0xe78e4b },
  yul:    { ink: 0x316e62, trim: 0xc8b36e, bloom: 0xf1b357 },
  ludwig: { ink: 0x3f4c72, trim: 0xcba455, bloom: 0xbe8493 },
  anne:   { ink: 0x845867, trim: 0xe6bc81, bloom: 0xd8878a },
};
const rect = (w,h) => [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
const leaf = [[0,0],[-.33,.24],[-.45,.53],[-.3,.79],[0,1],[.28,.74],[.34,.41],[.22,.18]];
const star = Array.from({length:16}, (_,i) => {
  const angle = i*Math.PI/8, r = i%2 ? .22 : i%4 ? .68 : 1;
  return [Math.sin(angle)*r,Math.cos(angle)*r];
});
const scallop = [[-.5,.46],[.5,.46],[.5,-.12],[.38,-.34],[.16,-.47],[-.12,-.49],[-.38,-.37],[-.5,-.14]];
const unit = new THREE.Vector3(1,1,1);

function press() {
  const stock = new Map();
  function piece(shape, color, { at=[0,0,0], rot=[0,0,0], size=[1,1], depth=.07, print='fiber', uvScale=1, when='all' }={}) {
    const outline = new THREE.Shape(shape.map(([x,y])=>new THREE.Vector2(x*size[0],y*size[1])));
    const sheet = new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:1,steps:1});
    sheet.translate(0,0,-depth/2);
    const n=sheet.attributes.normal, pos=sheet.attributes.position, uv=sheet.attributes.uv;
    const face=new THREE.Color(color), edge=face.clone().lerp(new THREE.Color(0xe7c69a),.52);
    const colors=new Float32Array(n.count*3);
    for (let i=0;i<n.count;i++) {
      (Math.abs(n.getZ(i))>.5 ? face : edge).toArray(colors,i*3);
      uv.setXY(i, pos.getX(i)/uvScale+.5, pos.getY(i)/uvScale+.5);
    }
    sheet.setAttribute('color',new THREE.BufferAttribute(colors,3));
    sheet.clearGroups();
    sheet.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot,'YXZ')),unit));
    const key=print+'/'+when;
    if (!stock.has(key)) stock.set(key,[]);
    stock.get(key).push(sheet);
  }
  function finish() {
    const root=new THREE.Group();
    for (const [key,pieces] of stock) {
      const geo=mergeGeometries(pieces,false);
      pieces.forEach(p=>p.dispose());
      const mat=printedInk(...key.split('/'));
      const mesh=new THREE.Mesh(geo,mat);
      mesh.castShadow=true;
      // Contact color is already printed into the layers. Avoid self-shadow noise at globe scale.
      mesh.receiveShadow=false;
      root.add(mesh);
    }
    return root;
  }
  return {piece,finish};
}

// Folded shrubs have a dark outside leaf, a smaller lit face and a printed midrib.
function sprig(p, x, y, z, scale, yaw, flower) {
  const greens=[0x325c48,0x537a4e,0x849347,0x427562,0x9ca65b];
  for(let i=0;i<5;i++) {
    const a=yaw+i*2.4, lean=(i%2 ? .64 : .39), height=scale*(.85+(i%3)*.16);
    const at=[x+Math.sin(a)*scale*.10,y,z+Math.cos(a)*scale*.10];
    const rot=[lean,a,(i-2)*.19];
    p(leaf,greens[i],{at,rot,size:[scale*.69,height],depth:.048*scale,when:'leaves'});
    const offset=[at[0]+Math.sin(a)*.036*scale,at[1]+.035*scale,at[2]+Math.cos(a)*.036*scale];
    p([[0,0],[-.3,.45],[-.16,.75],[0,.95]],0x9eaf68,{at:offset,rot,size:[scale*.59,height*.9],depth:.02*scale,when:'leaves'});
  }
  p(leaf,0xf4eee0,{at:[x,y,z],rot:[-.98,yaw,.3],size:[scale*.9,scale*.56],depth:.095*scale,when:'winter'});
  p(leaf,0xc57337,{at:[x,y+.10,z],rot:[-1.28,yaw,.27],size:[scale*.78,scale*.66],depth:.035*scale,when:'autumn'});
  if (flower) {
    for(let i=0;i<3;i++){
      const a=yaw+i*2.1, at=[x+Math.sin(a)*.20*scale,y+scale*(.56+i*.11),z+Math.cos(a)*.20*scale];
      p(star,flower,{at,rot:[-.56,a,0],size:[scale*.15,scale*.18],depth:.045*scale,when:'spring'});
    }
  }
}

function layeredTree(p,x,z,h,angle) {
  p([[-.19,0],[.12,0],[.08,.86],[-.09,1]],0x815a41,{at:[x,0,z],rot:[0,angle,0],size:[h*.63,h*.8],depth:.12*h});
  const crown=[[-.48,0],[-.60,.28],[-.53,.60],[-.27,.82],[-.09,1],[.16,.93],[.36,.70],[.53,.57],[.58,.25],[.39,.03],[.12,-.07],[-.20,-.08]];
  // Branches remain visible when the broad leaves fall.
  for (let i=0;i<6;i++) {
    const a=angle+i*2.4, y=h*(.34+i*.06);
    const branch=[[-.04,0],[.055,0],[.26,.25],[.33,.52],[.26,.51],[.19,.29],[.10,.23]];
    p(branch,0x895e43,{at:[x,y,z],rot:[0,a,0],size:[h,h],depth:h*.055});
    p(rect(.12,.31),0xf7eacc,{at:[x+h*.24*Math.cos(a),y+h*.32,z-h*.24*Math.sin(a)],rot:[0,a,-.32],size:[h,h],depth:.045,when:'winter'});
    // Small five-petalled apple blossom and a contrasting ripe fruit sit on the branch tips.
    const tip=[x+Math.cos(a)*h*.35,y+h*.44,z-Math.sin(a)*h*.35];
    const blossom=Array.from({length:20},(_,j)=>{const r=j%4===0 ? .42 : .94; return [Math.cos(j*Math.PI/10)*r,Math.sin(j*Math.PI/10)*r];});
    p(blossom,0xffc6bd,{at:tip,rot:[-.48,a,0],size:[h*.14,h*.14],depth:h*.034,when:'spring'});
    p(scallop,0xd85633,{at:tip,rot:[-.23,a,0],size:[h*.18,h*.21],depth:h*.07,when:'autumn'});
  }
  // A blossom crown sits outside the leaf volume, visible even from the opening camera.
  const petals=Array.from({length:20},(_,i)=>{
    const a=i*Math.PI/10, r=i%4===0 ? .48 : .98;
    return [Math.cos(a)*r,Math.sin(a)*r];
  });
  for (let i=0;i<7;i++) {
    const a=angle+i*2.4, ring=i===6 ? .09 : .42;
    const at=[x+h*Math.sin(a)*ring,h*(i===6?1.06:.78+.13*Math.sin(i*1.7)),z+h*Math.cos(a)*ring];
    p(petals,i%2?0xffddd5:0xf9babc,{at,rot:[-.54,a,.18],size:[h*.21,h*.21],depth:h*.053,when:'spring'});
    p(star,0xe2b66b,{at:[at[0]+Math.sin(a)*h*.05,at[1]+h*.022,at[2]+Math.cos(a)*h*.05],rot:[-.54,a,.18],size:[h*.065,h*.065],depth:h*.018,when:'spring'});
  }
  for(let i=0;i<3;i++){
    const a=angle+i*Math.PI/3;
    for(const [layer,tint] of [[0,0x476650],[1,0x75905c],[2,0xa2ad69]]){
      const inset=1-layer*.17;
      p(crown,tint,{at:[x+Math.sin(a)*h*.047*layer,h*(.43+layer*.07),z+Math.cos(a)*h*.047*layer],rot:[0,a,0],size:[h*.87*inset,h*.70*inset],depth:h*.06,when:'leaves'});
    }
  }
}

export function makeStationeryHouse(owner) {
  const paint=paints[owner]; if (!paint) return new THREE.Group();
  const {piece:p,finish}=press();
  const gold=paint.trim, ink=paint.ink;
  const roofY = owner==='jarvis'?3.13:2.70;
  const apex=roofY+1.11, pitch=Math.atan2(1.11,2.02), length=Math.hypot(2.02,1.11);
  if(owner!=='ludwig') {
    // Two physically folded roof planes; the gable closes the view at either end.
    for(const z of [-1.84,1.84]){
      p([[-2.02,0],[2.02,0],[0,1.11]],ink,{at:[0,roofY,z],depth:.12});
      p([[-1.70,0],[1.70,0],[0,.92]],gold,{at:[0,roofY+.035,z+Math.sign(z)*.076],depth:.05});
      p([[-1.45,0],[1.45,0],[0,.78]],ink,{at:[0,roofY+.065,z+Math.sign(z)*.122],depth:.04});
      p(star,gold,{at:[0,roofY+.40,z+Math.sign(z)*.17],size:[.22,.24],depth:.045});
    }
    for(const side of [-1,1]){
      // Plane X runs along the ridge and Y runs up the slope.
      const rot=[pitch-Math.PI/2,side*Math.PI/2,0];
      const center=[side*1.01,(roofY+apex)/2,0];
      p(rect(4.06,length+.16),ink,{at:center,rot,depth:.14});
      for(let row=0;row<4;row++){
        const t=(row+.36)/4;
        const z=side*2.02*(1-t);
        for(let col=0;col<6;col++){
          const light=new THREE.Color(ink).lerp(new THREE.Color(owner==='jarvis'?0xe79759:0xdfc783),.09+((row+col*3)%5)*.07);
          const at=[z+side*.065,roofY+t*1.11+.074+row*.017,-1.68+col*.67];
          p(scallop,light,{at,rot,size:[.68,.79],depth:.07});
        }
      }
      const snowEdge=[[-.5,-.14],[-.42,-.21],[-.34,-.16],[-.25,-.22],[-.12,-.11],[.02,-.19],[.15,-.25],[.29,-.14],[.44,-.21],[.5,-.16],[.5,.38],[-.5,.38]];
      p(snowEdge,0xfffaee,{at:[side*.56,apex+.005,0],rot,size:[4.08,1.56],depth:.125,when:'winter'});
      // The print shop's back slope carries the illustrated red roofing stock.
      if(owner==='jarvis') p(rect(3.91,length-.13),0xffffff,{at:[center[0]+side*.11,center[1]+.22,0],rot,depth:.045,print:'shingles',uvScale:2.30});
    }
  } else {
    // Bound-book ribs and a gilded constellation on the library's vaulted cover.
    for(let i=0;i<12;i++){
      const a=(i+.5)*Math.PI/12;
      p(rect(4.0,.54),0xffffff,{at:[2*Math.cos(a),2.72+1.08*Math.sin(a),0],rot:[-Math.atan2(2*Math.sin(a),1.08*Math.cos(a)),Math.PI/2,0],depth:.045,print:'endpaper',uvScale:1.85});
    }
    p(scallop,0xf9f3dc,{at:[0,3.85,0],rot:[-Math.PI/2,0,0],size:[1.03,3.86],depth:.09,when:'winter'});
    p(star,gold,{at:[0,3.24,1.99],size:[.36,.36],depth:.12});
  }
  // Printed fascia, striped shop canopy, deep paper shutters and a tiled stoop.
  p(rect(3.68,.44),gold,{at:[0,2.50,1.84],depth:.09});
  p(rect(3.48,.30),0xffffff,{at:[0,2.50,1.91],print:'endpaper',uvScale:1.3,depth:.05});
  for(let i=0;i<9;i++){
    const x=(i-4)*.415, stripe=i%2 ? 0xf6dfae : ink;
    p(rect(.415,.68),stripe,{at:[x,2.22,1.99],rot:[-1.26,0,0],depth:.06});
    p(scallop,stripe,{at:[x,2.08,2.32],size:[.415,.26],depth:.05});
  }
  for(const x of [-1.12,1.12]){
    for(const side of [-1,1]) p(rect(.18,.84),ink,{at:[x+side*.5,1.44,1.81],depth:.08});
    p(rect(1.16,.26),ink,{at:[x,.92,1.90],depth:.25});
    for(const s of [-1,1]) sprig(p,x+s*.23,1.0,1.98,.33,x+s,paint.bloom);
  }
  for(const side of [-1,1]){
    const yaw=side*Math.PI/2;
    p(rect(3.18,.43),0xffffff,{at:[side*1.87,.67,0],rot:[0,yaw,0],print:'endpaper',uvScale:1.4});
    p(rect(3.23,.14),gold,{at:[side*1.88,.93,0],rot:[0,yaw,0]});
    p(rect(3.20,.14),ink,{at:[side*1.88,2.39,0],rot:[0,yaw,0]});
    for(const z of [-1.31,1.31]) p(rect(.15,1.48),ink,{at:[side*1.88,1.66,z],rot:[0,yaw,0]});
  }
  for(let i=0;i<3;i++){
    p(rect(1.46-i*.12,.56),0xffffff,{at:[0,.13+i*.07,2.27-i*.25],rot:[-Math.PI/2,0,0],depth:.12,print:'paving',uvScale:1.8});
  }
  for(const side of [-1,1]){
    sprig(p,side*1.72,.24,1.97,.83,side,paint.bloom);
    sprig(p,side*1.97,.16,.69,1.00,side*2,null);
    layeredTree(p,side*2.04,-1.12,side===1?2.17:1.66,side*.65);
  }
  return finish();
}

// Separate cut-card clusters keep sight lines and door approaches open.
export function makeGardenBed(seed, scale=1) {
  const {piece:p,finish}=press();
  const shape=[[-1,-.27],[-.75,-.53],[-.25,-.63],[.58,-.50],[1,-.12],[.83,.31],[.32,.55],[-.46,.47],[-.92,.22]];
  for(let i=0;i<3;i++) p(shape,[0xa37752,0xe2bf82,0x829759][i],{at:[0,.03+i*.048,0],rot:[-Math.PI/2,0,0],size:[1.34-i*.07,1.07-i*.055],depth:.07});
  p(shape,0xf8f4e9,{at:[0,.185,0],rot:[-Math.PI/2,0,0],size:[1.04,.83],depth:.046,when:'winter'});
  layeredTree(p,-.52,-.07,1.27+.15*Math.sin(seed),seed);
  for(let i=0;i<5;i++) sprig(p,-.34+i*.29,.11,.04+.23*Math.sin(seed+i*2),.38+.16*(i%2),seed+i,i%2 ? 0xe1ac50 : 0xc07a5f);
  const bed=finish(); bed.scale.setScalar(scale); return bed;
}

// Project the paper grain onto the spherical scenery so the print stays fixed as guests orbit.
export function printLandscape(material, sea=false) {
  const previous=material.onBeforeCompile.bind(material);
  const previousKey=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    shader.uniforms.landscapeFiber={value:paperStock('fiber')};
    shader.vertexShader='varying vec3 vStockDir;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvStockDir=position;');
    shader.fragmentShader='varying vec3 vStockDir; uniform sampler2D landscapeFiber;\n'+shader.fragmentShader;
    const print=sea ? `
      vec2 tide=vec2(uvCard.x*31., uvCard.y*38.);
      float row=floor(tide.y);
      float u=fract(tide.x+.41*row+.14*sin(row*3.21))-.5;
      float v=fract(tide.y)-.39-.22*u*u*4.;
      float width=max(fwidth(v),.017);
      float line=(1.-smoothstep(.032,.032+width,abs(v)))*(1.-smoothstep(.28,.41,abs(u)));
      float sparse=step(.32,fract(sin(dot(vec2(floor(tide.x+.41*row+.14*sin(row*3.21)),row),vec2(12.98,78.23)))*4375.21));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.81,.71),line*sparse*.53);
      diffuseColor.rgb*=.90+.12*smoothstep(-.15,.25,sin(tide.y*1.25+.62*sin(tide.x*.78)));
    ` : '';
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 nCard=normalize(vStockDir);
      vec2 uvCard=vec2(atan(nCard.x,nCard.z),asin(clamp(nCard.y,-1.,1.)));
      float tooth=texture2D(landscapeFiber,uvCard*3.8).g;
      diffuseColor.rgb*=.82+.27*tooth;
      ${print}`);
  };
  material.customProgramCacheKey=()=>previousKey+(sea?'-sea-paper':'-ground-paper');
  return material;
}

export function makeWinterFir(seed) {
  const {piece,finish}=press();
  piece(rect(.16,.56),0x795744,{at:[0,.28,0],depth:.18});
  const bough=[[-.51,-.17],[-.39,-.15],[-.29,-.22],[-.16,-.17],[-.05,-.23],[.09,-.17],[.23,-.21],[.36,-.16],[.50,-.15],[.30,.19],[.16,.37],[0,.60],[-.21,.32]];
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
    const a=seed+j*Math.PI/3, w=1.08-i*.23, height=.46+i*.36;
    piece(bough,[0x396654,0x598369,0x8a9d70][i],{at:[0,height,0],rot:[0,a,0],size:[w,w],depth:.14});
    piece(bough,0xf5ead6,{at:[Math.sin(a)*.09,height+.16,Math.cos(a)*.09],rot:[0,a,0],size:[w*.74,w*.76],depth:.042,when:'winter'});
  }
  return finish();
}

export function makeHarborSail() {
  const {piece,finish}=press();
  piece(rect(.05,1.65),0x805b40,{at:[0,1.06,0],depth:.07});
  piece([[-.05,0],[-1,.08],[-.66,.48],[-.05,1]],0xf7deb0,{at:[0,.68,0],rot:[0,.68,0],size:[.79,1.08],depth:.043});
  piece([[-.05,0],[-.6,.05],[-.05,1]],0xffedc6,{at:[0,.69,.033],rot:[0,.68,0],size:[.79,1.08],depth:.038});
  piece([[.06,0],[.56,.08],[.08,.81]],0xc56a4c,{at:[0,.70,0],rot:[0,.42,0],size:[.92,1.0],depth:.045});
  piece([[0,0],[.30,.09],[0,.17]],0xb55138,{at:[0,1.75,0],depth:.04});
  return finish();
}
