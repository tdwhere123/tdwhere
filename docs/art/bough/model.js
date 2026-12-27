import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import diffuse from './bark/diff.jpg'
import normal from './bark/nor_gl.jpg'
import height from './bark/disp.jpg'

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
function imagePixels(tex){
  const c=document.createElement('canvas'),im=tex.image
  c.width=im.width;c.height=im.height
  const ctx=c.getContext('2d');ctx.drawImage(im,0,0)
  const data=ctx.getImageData(0,0,c.width,c.height).data
  return (u,v)=>{
    const x=Math.floor(T.MathUtils.euclideanModulo(u,1)*c.width),y=Math.floor(T.MathUtils.euclideanModulo(-v,1)*c.height)
    return data[(y*c.width+x)*4]/255
  }
}
async function timber(root,wood,stems){
  const loader=new T.TextureLoader()
  const [base,nrm,disp]=await Promise.all([diffuse,normal,height].map(f=>loader.loadAsync(f)))
  base.colorSpace=T.SRGBColorSpace
  for(const t of [base,nrm]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
  const sample=imagePixels(disp)
  const bark=mat('Weathered bark',{map:base,normalMap:nrm,normalScale:new T.Vector2(.88,.88)})
  const line=new T.CatmullRomCurve3([
    [-2.63,-.34,.02],[-2.26,-.35,.04],[-1.9,-.39,.065],[-1.55,-.36,.04],[-1.02,-.35,-.03],[-.64,-.36,-.05],[-.33,-.33,-.025],[.08,-.315,.02],[.49,-.31,.04],[.89,-.265,.01],[1.16,-.21,-.02],[1.46,-.12,.03],[1.75,.045,.09],[1.97,.16,.06]
  ].map(point))
  const m=100,n=344,f=line.computeFrenetFrames(n,false)
  // Staggered, torn ends. A dark seam is sculpted into the old wood.
  function surface(u,v){
    const a=u*tau,j=Math.round(n*v)
    const ripple=sin(a*4+v*12)+.58*sin(a*11+v*24)+.27*sin(a*19-v*15)
    const U=u+.011*sin(a*4+v*13)+.018*cos(v*12+a*2)
    const W=2.21*v+.04*sin(3*a+v*6)
    const grey=sample(U,W)
    const t=v+(.012*sin(a*3)+.008*sin(a*8)+.009*sin(a*17)+.004*sin(a*38))*exp(-v*46)
    const center=line.getPointAt(Math.max(0,t))
    if(t<0)center.addScaledVector(f.tangents[0],t*4.65)
    let r=(.252-.131*v-.063*pow(v,7)+.016*cos(31*v)+.011*sin(46*v))*(1+.087*ripple+.19*(grey-.45))
    const crack=exp(-pow(abs(sin(a-.17*sin(v*8)-.21)),2)*170)*ease(.05,.24,v)*(1-ease(.41,.55,v))
    r-=crack*.043
    const radial=f.normals[j].clone().multiplyScalar(cos(a)).addScaledVector(f.binormals[j],sin(a))
    const p=center.addScaledVector(radial,r)
    const c=col(0xffd7bc).multiplyScalar((.84+grey*.62)*(.97-.64*crack))
    return [p,c,U,W,radial]
  }
  mesh(root,'OldWood',patch(m,n,surface,true),bark)
  for(const at of [0,1]){
    const g=patch(m,30,(u,v)=>{
      const [p]=surface(u,at),center=line.getPointAt(at)
      const t=1-v*.99999
      const w=t+.013*sin(u*tau*4+.4*sin(t*13))
      const split=abs(sin(u*tau*4+.03*sin(w*37)))<.07&&t>.34
      const c=col(0x9c6441).lerp(col(0xe3b57f),.41+sin(w*82)*.21+.13*sin(w*48))
      c.multiplyScalar((.76+rnd()*.27)*(split?.21:1)*(.51+.49*ease(0,.55,t)))
      return [p.lerp(center,1-t).addScaledVector(f.tangents[at],(at?1:-1)*t*.009*sin(35*u+11*w)),c]
    },true)
    wood.push(g)
  }
  for(let i=0;i<27;i++){
    const a=rnd(),p=surface(a,.008)[0],tip=p.clone().add(V(-range(.023,.099),range(-.04,.04),range(-.03,.03)))
    wood.push(branch([p,tip],range(.005,.022),.0003,col(0xb78858),2,5).g)
  }
  const moss=[]
  for(let i=0;i<105;i++){
    const v=range(.04,.83),u=rnd(),d=surface(u,v)[4]
    if(d.y<.3||sin(v*38+d.z)<-.25)continue
    for(let k=0;k<24;k++){
      const [p,,, ,dir]=surface(u+range(-.047,.047),v+range(-.034,.034))
      const r=range(.003,.012)
      moss.push(ovoid(p,V(r*1.24,r*.45,r*.86),col(0x323f15).lerp(col(0x898e39),rnd()*.78),dir,5,3))
    }
  }
  if(moss.length)mesh(root,'Lichen',moss,mat('Moss'))
  for(const [a,b,c,r] of [
    [[-.92,-.38,.01],[-.94,-.22,.075],[-1.02,-.058,.13],.062],
    [[.015,-.32,-.02],[.17,-.12,.035],[.307,.028,.025],.082],
    [[.13,-.14,.05],[.23,-.08,.10],[.32,-.028,.125],.045],
    [[-2.02,-.4,.04],[-2.16,-.48,-.13],[-2.28,-.55,-.24],.049],
    [[-.47,-.34,.02],[-.44,-.35,.135],[-.48,-.35,.19],.07]
  ]){
    const end=point(c).sub(point(b)).normalize()
    stems.push(branch([a,b,c],r,r*.34,col(0x62422d),14,11).g)
    wood.push(ovoid(point(c),V(r*.35,.003,r*.35),col(0xc08b5e),end))
  }
  disp.dispose()
  return {base,nrm}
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
  const bend=range(-.33,.17),twist=range(-.9,.85),width=range(.205,.299),bias=range(-.09,.09)
  const base=col(young?0x75952d:0x183e21).lerp(col(0x729328),range(.01,.51))
  return patch(16,38,(u,t)=>{
    const s=2*u-1,k=abs(s),lobe=pow(Math.max(0,sin(PI*t)),.77)
    const edge=1+(.016*cos(tau*t*18)+.009*cos(tau*t*9))*k*k
    const x=s*width*lobe*edge, z=x*twist*t+.062*k*k*lobe+.06*lobe+bend*t*t+.018*cos(t*25)*k*k
    const pos=p.clone().addScaledVector(forward,len*t).addScaledVector(across,len*(x+bias*lobe)).addScaledVector(up,len*z)
    const vein=pow(.5+.5*cos((t-k*.14)*tau*7),12)*(1-k)
    const color=base.clone().multiplyScalar((.69+.49*t+.22*vein+.06*cos(t*24+s*5))*(.87+.12*s))
    if(k===0)color.lerp(col(0xa8af49),.46)
    if(k>.98)color.lerp(col(0xaaba45),.19)
    return [pos,color]
  })
}
function growingTips(stems,leaves){
  // Foliage is concentrated on the living end, with a separate rear fork.
  const shoots=[
    [[.22,-.31,.02],[.48,-.085,.075],[.50,.17,.10],[.39,.48,.045]],
    [[.42,-.28,0],[.70,-.06,-.19],[.84,.22,-.22],[.77,.443,-.24]],
    [[.7,-.29,.05],[.865,-.44,.23],[.73,-.678,.265],[.86,-.91,.23]],
    [[.9,-.27,.04],[1.155,-.27,.23],[1.31,-.57,.37],[1.49,-.71,.47]],
    [[.85,-.27,0],[1.19,-.06,.07],[1.18,.22,.04],[1.03,.53,.13],[1.10,.69,.03]],
    [[1.02,-.19,-.01],[1.33,.02,-.25],[1.61,.48,-.36],[1.69,.99,-.32],[1.58,1.26,-.26]],
    [[1.04,-.23,-.02],[1.03,.12,-.33],[1.23,.42,-.52],[1.33,.82,-.51]],
    [[1.24,-.15,.03],[1.62,.01,-.12],[2.03,.49,-.04],[2.22,.93,-.15],[2.42,1.29,-.13]],
    [[1.74,.015,.08],[2.03,.17,.065],[2.28,.50,.09],[2.52,.65,.06]],
    [[1.4,-.11,.02],[1.75,-.15,.125],[1.94,-.359,.23],[2.09,-.54,.18]],
    [[1.2,-.195,-.02],[1.27,-.26,-.44],[1.63,-.46,-.53],[1.8,-.64,-.57]],
    [[1.39,-.14,.04],[1.62,.13,.09],[1.73,.39,-.045],[1.94,.68,-.06]],
    [[1.33,-.14,0],[1.62,.05,-.3],[1.98,.13,-.46],[2.23,.36,-.52]]
  ]
  for(const [j,pts] of shoots.entries()){
    const {g,path}=branch(pts,j===7||j===5?.06:.034,.005,col(j%2?0x674326:0x7e502a),24,9)
    stems.push(g)
    const count=Math.ceil(5*path.getLength())+2
    for(let i=0;i<count;i++){
      const t=.28+.72*(i+1)/count,p=path.getPointAt(t),d=path.getTangentAt(t)
      const a=2.46*i+j*1.42
      const lateral=V(cos(a),.19,sin(a))
      lateral.addScaledVector(d,-lateral.dot(d)).normalize()
      const main=d.clone().multiplyScalar(.55+.55*t).addScaledVector(lateral,1.2-.4*t).normalize()
      const base=p.clone().addScaledVector(main,.055)
      stems.push(branch([p,base],.005,.0025,col(0x85733a),2,4).g)
      const blade=leaf(base,main,range(.26,.435)*(1-.43*ease(.7,1,t)),V(range(-.63,.61),range(.25,1),range(.2,1)),t>.85)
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
// Corolla along local +Z. Each petal has three distinct surface states.
function petal(form,variant){
  const phase=variant*2.17
  return patch(18,21,(u,t)=>{
    const s=u*2-1,b=abs(s),lip=pow(t,6),span=pow(Math.max(0,sin(PI*(.008+.981*pow(t,1.37)))),.54)
    const mid=sin(t*PI),fold=.011*sin(17*s+phase)+.013*sin(8*s+4*t+phase)
    let x=s*.532*span, y=.061+t*.925
    let z=.196*mid+.121*t+.149*b*b*span+.05*sin(phase+1.6*s)*t*t+.026*s*mid
    y-=lip*(span*(.026*exp(-s*s*12)+.012*cos(phase+5*s)))
    z+=t*fold+.076*s*span+.055*span*lip*cos(phase+4*s)
    if(form===1){
      const arc=.041*(1-t)+.25*mid
      x=s*span*.282;y=arc*(1-.48*s*s)+.029*span+.006*s;z=.757*t+.005*s
    }
    if(form===2){z+=.25*t*t+.12*s*mid;y-=.29*t*t;x*=.83}
    const vein=pow(.5+.5*cos((s+.057*sin(6*t+phase+s*4))*39),6)*.12
    const c=col(0xb02955).lerp(col(0xffa5b4),ease(.01,.53,t+fold*2))
      .lerp(col(0xffede2),ease(.32,1,t)*.91+.05*s)
    c.lerp(col(0xb74261),vein*(1-t*.73))
    return [V(x,y,z),c]
  })
}
function petalGeometry(i){
  const g=petal(0,i),poses=[petal(1,i),petal(2,i)]
  for(const att of ['position','normal'])g.morphAttributes[att]=poses.map(p=>p.attributes[att])
  return g
}
function crown(){
  const parts=[ovoid(V(0,0,.047),V(.119,.09,.119),col(0xcca229),Z,12,8)]
  for(let i=0;i<38;i++){
    const a=i*2.4,v=Math.sqrt((i+.5)/38),h=range(.186,.281)-.067*v,r=v*range(.139,.25)
    const tip=V(cos(a)*r,sin(a)*r,h)
    const p=V(tip.x*.33,tip.y*.33,.038)
    parts.push(branch([p,p.clone().lerp(tip,.54).multiply(V(.72,.72,1)),tip],.008,.0039,col(0xffdb82),4,4).g)
    parts.push(ovoid(tip,V(.014,.024,.015),col(i%2?0xffb51c:0xe68608),V(cos(a),sin(a),.12),6,4))
  }
  return mergeGeometries(parts)
}
function calyx(){
  const parts=[ovoid(V(0,0,-.065),V(.139,.177,.139),col(0x57721e),Z,14,9)]
  for(let i=0;i<5;i++){
    const q=axis(Z,i*tau/5)
    parts.push(patch(6,12,(u,t)=>{
      const s=2*u-1
      return [V(.107*s*sin(PI*t),.075+.31*t,-.095+.066*sin(t*PI)-.048*t*t+.041*s*s).applyQuaternion(q),col(0x486023).lerp(col(0xa59842),t)]
    }))
  }
  return mergeGeometries(parts)
}

// Base on wood, sepal position, facing, bloom radius, opening offset, detachment.
const flowers=[
  [[.36,-.29,.04],[.837,.025,.406],[.08,.42,1],.223,.14,.69],
  [[1.12,-.14,.03],[1.03,.629,.24],[-.73,.49,.70],.177,.26,.72],
  [[1.3,-.11,.05],[1.557,.315,.524],[-.23,.15,1],.258,.08,.57],
  [[1.56,-.055,.02],[2.012,.429,.41],[.52,.38,.91],.222,.03,.77],
  [[1.32,-.145,.045],[1.609,.919,.205],[.13,.33,1],.224,.176,.63],
  [[.94,-.251,.03],[1.268,-.23,.505],[.16,-.25,1],.279,.002,.65],
  [[.8,-.246,.05],[1.008,-.721,.58],[-.445,-.51,.83],.196,.195,.69],
  [[1.4,-.1,-.04],[1.46,.68,-.647],[-.33,.39,-1],.231,.13,.61],
  [[.56,-.32,-.035],[.78,.116,-.494],[-.69,.54,-.84],.21,.054,.748],
  [[1.65,-.019,-.03],[2.06,.1,-.468],[.58,.16,-1],.206,.20,.66],
  [[1.17,-.189,.02],[1.496,-.485,-.593],[.06,-.49,-1],.234,.09,.58],
  [[1.09,-.197,.035],[1.321,.654,.39],[.46,.8,.49],.15,.29,.781],
  [[1.93,.13,.082],[2.276,.781,.182],[.61,.7,.2],.14,.38,.71]
]
export async function makeBough(){
  seed=937216
  const root=new T.Group();root.name='Bough';root.scale.setScalar(.1)
  const stems=[],wood=[],leaves=[],tracks=[]
  const {base,nrm}=await timber(root,wood,stems)
  growingTips(stems,leaves)
  const variants=Array.from({length:5},(_,i)=>petalGeometry(i))
  const silk=mat('Blush silk',{roughness:.64}), filament=mat('Pollen')
  const budGreen=mat('Sepals'),cup=calyx(),pollen=crown()
  function animate(obj,key,ts,values,Kind){
    tracks.push(new Kind(obj.name+'.'+key,ts.map(x=>x*seconds),values.flat()))
  }
  for(const [j,[origin,position,normal,size,start,drop]] of flowers.entries()){
    const facing=point(normal).normalize(),center=point(position)
    const end=center.clone().addScaledVector(facing,-.16*size)
    const foot=point(origin),elbow=foot.clone().lerp(end,.58).add(V(-.045,.065,0))
    stems.push(branch([foot,elbow,end.clone().addScaledVector(facing,-.080),end],.017,.0065,col(0x69802b),16,7).g)
    const pose=Q().setFromUnitVectors(Z,facing).multiply(axis(Z,j*2.38))
    const flower=new T.Group()
    flower.quaternion.copy(pose);flower.position.copy(center);flower.scale.setScalar(size)
    flower.name='Flower_'+j;root.add(flower)
    mesh(flower,'Calyx_'+j,cup,budGreen)
    const stamens=mesh(flower,'Heart_'+j,pollen,filament)
    const scales=[.14,.15,.74,1,1,.62,.62]
    animate(stamens,'scale',[0,start+.036,start+.143,start+.218,drop,drop+.136,1],scales.map(s=>[s,s,s]),T.VectorKeyframeTrack)
    for(let i=0;i<5;i++){
      const o=mesh(flower,'Petal_'+j+'_'+i,variants[(j+i)%5],silk)
      const spin=axis(Z,i*tau/5+range(-.08,.08))
      const tilt=axis(X,range(-.036,.048))
      const rest=spin.multiply(tilt)
      const delay=start+.014+rnd()*.044
      const off=drop+range(.001,.075)
      const len=range(.092,.139),endT=off+len
      const fold=[delay,delay+.026,delay+.103,delay+.168,off-.046,off,off+.04,endT]
      animate(o,'morphTargetInfluences',fold,[[1,0],[.94,0],[.37,0],[0,0],[0,0],[0,.5],[0,.16],[0,.56]],T.NumberKeyframeTrack)
      const scale=range(.945,1.024)
      animate(o,'scale',[0,delay,delay+.134,endT-.012,endT],[.63,.63,scale,scale,.0001].map(x=>[x,x,x]),T.VectorKeyframeTrack)
      const inv=pose.clone().invert(),phase=rnd()*tau
      const worldTurn=pose.clone().multiply(rest)
      const times=[],locs=[],turns=[]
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
  mesh(root,'Branches',twigs,mat('Twigs',{map:base,normalMap:nrm,normalScale:new T.Vector2(.55,.55)}));mesh(root,'Fracture',wood,mat('Heartwood'))
  mesh(root,'Foliage',leaves,mat('New growth',{roughness:.61,map:venation()}))
  root.traverse(obj=>{
    if(obj.material?.normalMap)obj.geometry.computeTangents()
    if(obj.isMesh&&!obj.material.map)obj.geometry.deleteAttribute("uv")
    const values=obj.geometry?.attributes.color?.array
    if(values)for(let i=0;i<values.length;i++)values[i]=T.MathUtils.clamp(values[i],0,1)
  })
  const clip=new T.AnimationClip('Blossom',seconds,tracks)
  return {root,clip}
}
