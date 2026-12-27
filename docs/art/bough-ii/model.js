import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import diffuse from '../bough/bark/diff.jpg'
import normal from '../bough/bark/nor_gl.jpg'
import {timber} from './timber.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion()
const X=V(1),Y=V(0,1),Z=V(0,0,1),{sin,cos,pow,abs,exp,PI}=Math, tau=PI*2
const col=h=>new T.Color(h),mix=(a,b,t)=>a+(b-a)*t
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const axis=(v,a)=>Q().setFromAxisAngle(v,a)
const point=a=>Array.isArray(a)?V(...a):a.clone()
let seed
function rnd(){ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
const range=(lo,hi)=>mix(lo,hi,rnd())
const unit=()=>V(range(-1,1),range(-1,1),range(-1,1)).normalize()
export const seconds=16

// A regular parametric surface with authored normals at joined edges.
function patch(m,n,fn,wrap=false){
  const pos=[],uv=[],color=[],idx=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const [p,c,u=i/m,v=j/n]=fn(i/m,j/n)
    pos.push(p.x,p.y,p.z);color.push(c.r,c.g,c.b);uv.push(u,v)
    if(i<m&&j<n){const a=j*(m+1)+i,b=a+m+1;idx.push(a,a+1,b,b,a+1,b+1)}
  }
  const g=new T.BufferGeometry()
  for(const [key,data,s] of [['position',pos,3],['color',color,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,s))
  g.setIndex(idx);g.computeVertexNormals()
  if(wrap){
    const norm=g.attributes.normal
    for(let j=0;j<=n;j++){
      const a=j*(m+1),b=a+m
      const avg=V().fromBufferAttribute(norm,a).add(V().fromBufferAttribute(norm,b)).normalize()
      for(const k of [a,b])norm.setXYZ(k,avg.x,avg.y,avg.z)
    }
  }
  return g
}
function ovoid(p,r,c,dir=Y,m=8,n=5){
  const q=Q().setFromUnitVectors(Y,dir.clone().normalize())
  return patch(m,n,(u,v)=>{
    const a=tau*u,b=(v-.5)*PI
    return [V(cos(a)*cos(b)*r.x,sin(b)*r.y,-sin(a)*cos(b)*r.z).applyQuaternion(q).add(p),c.clone().multiplyScalar(.79+.24*v)]
  },true)
}
function branch(points,r0,r1,c,steps=12,sides=8){
  const path=new T.CatmullRomCurve3(points.map(point))
  const frames=path.computeFrenetFrames(steps,false)
  const g=patch(sides,steps,(u,v)=>{
    const j=Math.round(steps*v),a=tau*u,r=mix(r0,r1,v)*(.98+.035*cos(v*16))
    const p=path.getPointAt(v).addScaledVector(frames.normals[j],cos(a)*r).addScaledVector(frames.binormals[j],sin(a)*r)
    return [p,c.clone().multiplyScalar(.76+.22*v+.105*sin(a*3+.7*v))]
  },true)
  return {g,path}
}
function mat(name,extra={}){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide,...extra})
  m.name=name;return m
}
function mesh(parent,name,g,m){
  const obj=new T.Mesh(Array.isArray(g)?mergeGeometries(g):g,m)
  obj.castShadow=obj.receiveShadow=true;obj.name=name;parent.add(obj);return obj
}
// Fine branches from midrib to edge in lamina coordinates.
function venation(){
  const cv=document.createElement('canvas');cv.width=256;cv.height=512
  const ctx=cv.getContext('2d')
  ctx.fillStyle='#e9efd7';ctx.fillRect(0,0,256,512)
  ctx.strokeStyle='#ffffde';ctx.lineWidth=3;ctx.beginPath()
  ctx.moveTo(128,512);ctx.lineTo(128,0);ctx.stroke()
  for(const sign of [-1,1])for(let j=0;j<10;j++){
    const y=498-j*47+sign*6
    ctx.beginPath();ctx.moveTo(128,y)
    ctx.bezierCurveTo(128+sign*28,y-37,128+sign*96,y-53,128+sign*128,y-85)
    ctx.lineWidth=1.35;ctx.stroke()
    ctx.lineWidth=.8
    for(let a=1;a<6;a++){
      const x=128+sign*19*a
      ctx.beginPath();ctx.moveTo(x,y-13*a-7)
      ctx.quadraticCurveTo(x+sign*4,y-24-13*a,x+sign*17,y-54-13*a)
      ctx.stroke()
    }
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex
}
// The lamina folds at the midrib. Serration, stepped vein pairs and twist
// follow the leaf coordinates, so silhouettes remain intact at grazing angles.
function leaf(p,dir,len,facing,young){
  const forward=dir.clone().normalize(), across=forward.clone().cross(facing).normalize()
  const up=across.clone().cross(forward).normalize()
  const bend=range(-.33,.17),twist=range(-.9,.85),width=range(.173,.242),bias=range(-.09,.09)
  const base=col(young?0x805526:0x173923).lerp(col(0x73843e),range(.01,.51))
  return patch(16,38,(u,t)=>{
    const s=2*u-1,k=abs(s),lobe=pow(Math.max(0,sin(PI*t)),.77)
    const edge=1+(.016*cos(tau*t*18)+.009*cos(tau*t*9))*k*k
    const x=s*width*lobe*edge, z=x*twist*t+.062*k*k*lobe+.06*lobe+bend*t*t+.018*cos(t*25)*k*k
    const pos=p.clone().addScaledVector(forward,len*t).addScaledVector(across,len*(x+bias*lobe)).addScaledVector(up,len*z)
    const vein=pow(.5+.5*cos((t-k*.14)*tau*7),12)*(1-k)
    const color=base.clone().multiplyScalar((.69+.49*t+.22*vein+.06*cos(t*24+s*5))*(.87+.12*s))
    if(k===0)color.lerp(col(0xa8af49),.29)
    if(k>.98)color.lerp(col(0xaaba45),.09)
    return [pos,color]
  })
}
function growingTips(root,stems,leaves){
  // Foliage is concentrated on the living end, with a separate rear fork.
  const shoots=[
    [[.33,-.49,.04],[.33,-.325,-.091],[.124,-.143,-.122],[.078,.02,-.039]],
    [[.42,-.48,.03],[.645,-.224,-.156],[.691,-.05,-.194],[.626,.23,-.21]],
    [[.8,-.452,-.05],[.81,-.523,.137],[.66,-.657,.182],[.534,-.763,.135]],
    [[1.025,-.322,-.09],[1.33,-.38,.127],[1.44,-.547,.201],[1.78,-.644,.28]],
    [[.86,-.451,-.08],[1.07,-.06,.07],[1.12,.212,.04],[1.036,.53,-.022],[1.11,.781,-.025]],
    [[1.32,-.122,-.06],[1.46,.128,-.178],[1.66,.38,-.321],[1.7,.83,-.22],[1.92,1.16,-.325]],
    [[1.04,-.328,-.086],[1.03,.12,-.33],[1.23,.42,-.52],[1.125,.8,-.45]],
    [[1.56,.06,-.01],[1.68,.16,-.118],[1.95,.54,-.125],[2.03,.825,-.07],[2.25,.97,-.12]],
    [[1.74,.145,.047],[2.03,.244,.067],[2.338,.23,.08],[2.581,.323,.115]],
    [[1.39,-.06,-.05],[1.711,-.139,.127],[1.844,-.306,.13],[2.11,-.388,.201]],
    [[1.2,-.21,-.1],[1.27,-.26,-.44],[1.55,-.45,-.53],[1.711,-.61,-.57]],
    [[1.5,.024,-.044],[1.667,.18,.09],[1.8,.33,-.045],[1.87,.66,-.04]],
    [[1.5,.024,-.044],[1.59,.122,-.26],[1.98,.13,-.46],[2.23,.36,-.52]]
  ]
  for(const [j,pts] of shoots.entries()){
    pts[0]=anchor(root,pts[0])
    const {g,path}=branch(pts,j===7||j===5?.034:.023,.003,col(j%2?0x674326:0x7e502a),24,9)
    stems.push(g)
    const count=Math.ceil(3.9*path.getLength())+1
    for(let i=0;i<count;i++){
      const t=.28+.72*(i+1)/count,p=path.getPointAt(t),d=path.getTangentAt(t)
      const a=2.46*i+j*1.42
      const lateral=V(cos(a),.19,sin(a))
      lateral.addScaledVector(d,-lateral.dot(d)).normalize()
      const main=d.clone().multiplyScalar(.55+.55*t).addScaledVector(lateral,1.2-.4*t).normalize()
      const base=p.clone().addScaledVector(main,.055)
      stems.push(branch([p,base],.005,.0025,col(0x85733a),2,4).g)
      const blade=leaf(base,main,range(.19,.34)*(1-.43*ease(.7,1,t)),V(range(-.63,.61),range(.25,1),range(.2,1)),t>.85)
      // Keep room for the corolla to unfold at the ends of the shoots.
      const near=flowers.some(([,where,,size])=>{
        const ctr=point(where),pos=blade.attributes.position,v=V()
        if(ctr.distanceTo(base)>.45+size)return false
        for(let k=0;k<pos.count;k+=4)if(v.fromBufferAttribute(pos,k).distanceTo(ctr)<size*.98)return true
        return false
      })
      if(!near)leaves.push(blade)
      else stems.pop()
    }
  }
}
// Longitudinal pigment capillaries fan out with each petal's UVs.
function silkGrain(){
  const cv=document.createElement('canvas');cv.width=512;cv.height=512
  const ctx=cv.getContext('2d')
  ctx.fillStyle='#fffaf7';ctx.fillRect(0,0,512,512)
  for(let i=0;i<250;i++){
    const h=range(90,610),x=rnd()*512,off=range(-44,44)
    ctx.lineWidth=range(.45,1.9)
    ctx.strokeStyle='rgba(162,39,50,'+range(.035,.21)+')'
    ctx.beginPath();ctx.moveTo(x,512)
    ctx.bezierCurveTo(x+off,512-.46*h,x-off*.3,512-.67*h,x+off*.5,512-h)
    ctx.stroke()
    if(i%3===0){
      ctx.beginPath();ctx.moveTo(x+off*.32,512-h*.47)
      ctx.quadraticCurveTo(x+off*.41,512-h*.68,x+off*1.5,512-h*.95);ctx.stroke()
    }
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;return map
}
function petal(form,variant){
  const ph=variant*2.161
  const cup=.16+.067*sin(ph),slope=.076*cos(ph*2.3)
  return patch(26,27,(u,t)=>{
    const s=u*2-1,b=abs(s),lip=pow(t,4),m=sin(t*PI)
    const span=pow(Math.max(0,sin(PI*(.003+.996*pow(t,1.38)))),.55)
    const vein=sin(s*23+ph+1.4*t)+.48*sin(s*39+ph*3-1.5*t)+.2*cos(s*63-2*t+ph)
    const fold=.025*sin(5*s+ph+1.6*t)+.006*vein+.106*s
    const cut=.057*exp(-pow(s*span*4+.42*sin(ph),2))
    const w=(.477+.049*sin(ph*3))*(1+s*.092*sin(ph)+.02*sin(t*17+ph*s))
    let x=s*w*span+.045*sin(ph*1.9)*t*t
    let y=.041+.963*t+lip*(span*(.012*vein+.025*sin(8*s+ph))-cut)-.07*span*b*b
    let z=.126*m+(cup+slope)*t+.088*s*s*span+fold*span*t+.046*sin(t*4+ph)*lip-.046*lip
    if(form===1){
      x=s*m*.28+.012*s*m
      y=(.05*(1-t)+.335*m)*(1-.48*s*s)+.016*s*m+.02*span
      z=.752*t+.001*s+.002*vein*m
    }
    if(form===2){z+=.21*t*t+.089*s*m;y-=.26*t*t;x*=.83}
    const tone=t+kink(s,t,ph)+.011*vein
    const c=col(0x9f2136).lerp(col(0xffa2a6),ease(0,.33,tone))
      .lerp(col(0xffefe7),ease(.2,.86,tone)*.87)
    c.lerp(col(0xd96369),(.09+.08*sin(7*s+ph))*lip+.096*pow(b,6))
    c.multiplyScalar(.72+.26*ease(.03,.69,t)+.018*vein)
    return [V(x,y,z),c]
  })
}
function kink(s,t,phase){return .035*cos(s*11+phase+t)+.075*s*sin(phase)}
function petalGeometry(i){
  const g=petal(0,i),poses=[petal(1,i),petal(2,i)]
  for(const att of ['position','normal'])g.morphAttributes[att]=poses.map(p=>p.attributes[att])
  return g
}
function crown(){
  const parts=[ovoid(V(0,0,.047),V(.119,.09,.119),col(0xcca229),Z,12,8)]
  for(let i=0;i<48;i++){
    const a=i*2.4,v=Math.sqrt((i+.5)/48),h=range(.267,.432)-.089*v,r=v*range(.12,.294)
    const tip=V(cos(a)*r,sin(a)*r,h)
    const p=V(tip.x*.33,tip.y*.33,.038)
    parts.push(branch([p,p.clone().lerp(tip,.54).multiply(V(.72,.72,1)),tip],.006,.0031,col(0xffe6c8),4,4).g)
    parts.push(ovoid(tip,V(.014,.024,.015),col(i%2?0xffb51c:0xe68608),V(cos(a),sin(a),.12),6,4))
  }
  return mergeGeometries(parts)
}
function calyx(){
  const parts=[ovoid(V(0,0,-.065),V(.139,.177,.139),col(0x842735),Z,14,9)]
  for(let i=0;i<5;i++){
    const q=axis(Z,i*tau/5)
    parts.push(patch(6,12,(u,t)=>{
      const s=2*u-1
      return [V(.107*s*sin(PI*t),.069+.21*t,-.095+.074*sin(t*PI)+.032*t*t+.041*s*s).applyQuaternion(q),col(0x511d20).lerp(col(0x923e36),t)]
    }))
  }
  return mergeGeometries(parts)
}

// Origin on wood, calyx, normal, radius, opening time, fall time, petal count.
// Small buds keep their sepals and stay on the wood through the last shot.
const flowers=[
  [[.41,.085,.21],[.515,.21,.436],[-.62,.21,.87],.168,.238,.71,7],
  [[.9,.33,.29],[.868,.629,.573],[-.53,.6,.76],.196,.185,.72,10],
  [[1.45,-.03,-.04],[1.57,.364,.472],[-.32,.23,1],.227,.069,.60,12],
  [[1.77,.18,.068],[2.027,.354,.287],[.72,.14,.68],.182,.307,.737,8],
  [[1.26,.443,.106],[1.489,.787,.192],[.36,.41,.74],.192,.127,.665,9],
  [[1.02,-.344,-.06],[1.22,-.14,.427],[.16,-.3,1],.255,.002,.674,14],
  [[.91,-.39,-.068],[.956,-.606,.425],[-.635,-.54,.575],.161,.377,.78,6],
  [[1.32,-.108,-.083],[1.4,.336,-.605],[-.33,.39,-1],.202,.13,.61,12],
  [[.55,-.5,-.03],[.65,-.038,-.36],[-.69,.54,-.84],.168,.081,.748,9],
  [[1.65,.08,0],[2.014,.046,-.587],[.62,.14,-1],.198,.273,.71,10],
  [[1.17,-.234,-.089],[1.45,-.397,-.617],[.12,-.49,-1],.219,.09,.58,10],
  [[1.27,.45,.114],[1.207,.534,.344],[.37,.82,.28],.161,.427,.76,7],
  [[2.073,.26,-.018],[2.215,.51,.142],[.16,.72,.83],.171,.397,.69,9],
  [[.23,-.5,.087],[.454,-.346,.376],[-.275,.73,.61],.139,.353,.71,6],
  [[1.72,.14,.023],[1.782,-.034,.292],[.62,-.56,.58],.123,.49,.776,6]
]
const buds=[
  [[.4,.088,.2],[.33,.278,.314],.054],[[.42,.09,.22],[.397,.197,.348],.037],
  [[.93,.379,.3],[.743,.487,.36],.057],[[.935,.4,.303],[.84,.594,.249],.041],
  [[1.39,.631,.05],[1.428,.995,.1],.053],[[1.4,.632,.05],[1.6,.88,.046],.048],
  [[1.72,.14,.025],[1.85,.18,.285],.053],[[2.2,.38,-.038],[2.39,.482,.074],.06],
  [[2.35,.54,-.087],[2.542,.788,-.098],.042],[[2.35,.54,-.087],[2.397,.737,-.086],.03],
  [[.945,-.377,-.087],[.86,-.482,.347],.049],[[.949,-.375,-.082],[.845,-.553,.283],.04],
  [[1.51,.02,-.058],[1.618,.228,-.297],.066],[[1.51,.02,-.058],[1.765,.186,-.333],.044],
  [[.22,-.46,.065],[.326,-.317,.248],.049],[[1.17,-.254,-.103],[1.403,-.55,-.287],.044]
]
function anchor(root,from){
  const p=point(from)
  let best=Infinity,nearest
  for(const obj of root.children){
    if(!['Bole','Leader','BrokenFork'].includes(obj.name))continue
    const verts=obj.geometry.attributes.position,norm=obj.geometry.attributes.normal,v=V()
    for(let k=0;k<verts.count;k++){
      const d=v.fromBufferAttribute(verts,k).distanceToSquared(p)
      if(d<best){best=d;nearest=v.clone().addScaledVector(V().fromBufferAttribute(norm,k),-.021)}
    }
  }
  return nearest
}
function addBuds(root,stems){
  const parts=[]
  for(const [from,to,r] of buds){
    const a=anchor(root,from),b=point(to),d=b.clone().sub(a).normalize(),q=Q().setFromUnitVectors(Z,d)
    stems.push(branch([a,a.clone().lerp(b,.65).add(V(.02,-.038,.03)),b],.011,.006,col(0x614436),8,7).g)
    parts.push(ovoid(b.clone().addScaledVector(d,-r*.46),V(.93*r,.87*r,.93*r),col(0x721f2b),d,16,10))
    for(let j=0;j<5;j++){
      const rot=q.clone().multiply(axis(Z,tau*j/5))
      parts.push(patch(10,16,(u,t)=>{
        const s=2*u-1,a=s*.78+.23*t,m=sin(.21+2.89*t)*r
        return [V(m*sin(a),m*cos(a)+m*s*.08,r*(-.76+2.17*t-.2*s*s)).applyQuaternion(rot).add(b),
          col(0x820f22).lerp(col(0xff8e89),t*t).lerp(col(0xffcdc8),.38*pow(abs(s),7))]
      }))
    }
  }
  mesh(root,'Unopened',parts,mat('Rose buds'))
}
export async function makeBough(){
  seed=937216
  const root=new T.Group();root.name='Bough';root.scale.setScalar(.1)
  const stems=[],leaves=[],tracks=[]
  await timber(root)
  const loader=new T.TextureLoader()
  const [base,nrm]=await Promise.all([diffuse,normal].map(url=>loader.loadAsync(url)))
  base.colorSpace=T.SRGBColorSpace

  growingTips(root,stems,leaves)
  addBuds(root,stems)
  const variants=Array.from({length:13},(_,i)=>petalGeometry(i))
  const silk=mat('Blush silk',{roughness:.73,map:silkGrain()}), filament=mat('Pollen')
  const budGreen=mat('Sepals'),cup=calyx(),pollen=crown()
  function animate(obj,key,ts,values,Kind){
    tracks.push(new Kind(obj.name+'.'+key,ts.map(x=>x*seconds),values.flat()))
  }
  for(const [j,[origin,position,normal,size,start,drop,count]] of flowers.entries()){
    const facing=point(normal).normalize(),center=point(position)
    const end=center.clone().addScaledVector(facing,-.135*size)
    const foot=anchor(root,origin),elbow=foot.clone().lerp(end,.58).add(V(-.045,.065,0))
    stems.push(branch([foot,elbow,end.clone().addScaledVector(facing,-.080),end],.017,.0065,col(0x815137),16,7).g)
    const pose=Q().setFromUnitVectors(Z,facing).multiply(axis(Z,j*2.38))
    const flower=new T.Group()
    flower.quaternion.copy(pose);flower.position.copy(center);flower.scale.setScalar(size)
    flower.name='Flower_'+j;root.add(flower)
    mesh(flower,'Calyx_'+j,cup,budGreen)
    const stamens=mesh(flower,'Heart_'+j,pollen,filament)
    const scales=[.14,.15,.74,1,1,.62,.62]
    animate(stamens,'scale',[0,start+.036,start+.143,start+.218,drop,drop+.136,1],scales.map(s=>[s,s,s]),T.VectorKeyframeTrack)
    for(let i=0;i<count;i++){
      const level=i<5?0:i<10?1:2
      const whorl=level===0?5:level===1?Math.min(5,count-5):count-10
      const o=mesh(flower,'Petal_'+j+'_'+i,variants[(j*7+i)%13],silk)
      const spin=axis(Z,(i%5)*tau/whorl+level*.67+range(-.123,.123))
      const tilt=axis(X,range(-.11,.04)+level*.193+(j%3)*.044)
      const rest=spin.clone().multiply(tilt)
      const delay=start+.005+level*.028+rnd()*.037
      const off=drop+range(.001,.066)+level*.013
      const len=range(.095,.126),endT=off+len
      const fold=[delay,delay+.033,delay+.112,delay+.17,off-.046,off,off+.04,endT]
      animate(o,'morphTargetInfluences',fold,[[1,0],[.94,0],[.37,0],[0,0],[0,0],[0,.5],[0,.16],[0,.56]],T.NumberKeyframeTrack)
      const scale=range(.912,1.074)*(1-level*.156)
      animate(o,'scale',[0,delay,delay+.134,endT-.012,endT],[.72-level*.117,.72-level*.117,scale,scale,.0001].map(x=>[x,x,x]),T.VectorKeyframeTrack)
      const inv=pose.clone().invert(),phase=rnd()*tau
      const worldTurn=pose.clone().multiply(rest)
      const times=[delay,delay+.158],locs=[[0,0,0],[0,0,0]],turns=[spin.toArray(),rest.toArray()]
      const away=unit(),speed=range(.78,1.18)
      for(let f=0;f<=32;f++){
        const u=f/32,sec=len*seconds*u
        const flutter=sin(phase+sec*5)-sin(phase)
        // Integrate gravity with linear drag, plus a small lateral draft.
        const p=V(-(.22+.13*cos(phase))*sec+.116*flutter,
          -1.98*(sec-.233*(1-exp(-sec/.233)))+.061*sin(6*sec+phase)*sin(PI*u),
          Math.sign(center.z)*(.385*(1-exp(-4*sec))+.102*flutter))
        const q=axis(away,sec*speed*3.28).multiply(axis(X,flutter*.66)).multiply(worldTurn)
        locs.push(p.applyQuaternion(inv).multiplyScalar(1/size).toArray())
        turns.push(inv.clone().multiply(q).toArray());times.push(off+u*len)
      }
      animate(o,'position',times,locs,T.VectorKeyframeTrack)
      animate(o,'quaternion',times,turns,T.QuaternionKeyframeTrack)
    }
  }
  const twigs=mergeGeometries(stems)
  const uv=twigs.attributes.uv,c=twigs.attributes.color
  for(let i=0;i<c.count;i++){
    uv.setXY(i,uv.getX(i)*.24+.12,uv.getY(i)*.52)
    c.setXYZ(i,c.getX(i)*5.4,c.getY(i)*6.8,c.getZ(i)*7.1)
  }
  mesh(root,'Branches',twigs,mat('Twigs',{map:base,normalMap:nrm,normalScale:new T.Vector2(.55,.55)}));
  mesh(root,'Foliage',leaves,mat('New growth',{roughness:.61,map:venation()}))
  root.traverse(obj=>{
    if(obj.material?.normalMap&&obj.material.name==='Twigs'){obj.material.map.userData.mimeType='image/jpeg';obj.material.normalMap.userData.mimeType='image/jpeg'}
    if(obj.material?.normalMap&&!obj.geometry.attributes.tangent)obj.geometry.computeTangents()
    if(obj.isMesh&&!obj.material.map)obj.geometry.deleteAttribute("uv")
    const values=obj.geometry?.attributes.color?.array
    if(values)for(let i=0;i<values.length;i++)values[i]=T.MathUtils.clamp(values[i],0,1)
  })
  const clip=new T.AnimationClip('Blossom',seconds,tracks)
  return {root,clip}
}
