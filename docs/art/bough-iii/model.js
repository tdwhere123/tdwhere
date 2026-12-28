import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import diffuse from '../bough/bark/diff.jpg'
import normal from '../bough/bark/nor_gl.jpg'
import {timber} from '../bough-ii/timber.js'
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
import petals from './botany/corolla.bin'
import blades from './botany/blade.bin'
import rose from './botany/periwinkle_plant_Diffuse.jpg'
import roseN from './botany/periwinkle_plant_nor_gl.jpg'
import foliage from './botany/pachira_aquatica_01_leaves_diff.jpg'
import foliageN from './botany/pachira_aquatica_01_leaves_nor_gl.jpg'
const surfaceData=[petals,blades].map(a=>new Float32Array(a.buffer,a.byteOffset,a.byteLength/4))
// Crop unused atlas islands before sending textures to the GPU and GLB.
const tiles=[[568,470,550,550],[50,52,930,1072]]
function botanical(l,i,u,t){
  const cols=l?13:21,rows=l?25:27
  const offset=((i*rows+Math.round(t*(rows-1)))*cols+Math.round(u*(cols-1)))*5
  const src=surfaceData[l], [left,top,w,h]=tiles[l]
  return [src[offset],src[offset+1],src[offset+2],(src[offset+3]*2048-left)/w,1-(src[offset+4]*2048-top)/h]
}
async function atlasTexture(url,i,isColor){
  const img=await new T.ImageLoader().loadAsync(url)
  const cv=document.createElement('canvas')
  const [left,top,w,h]=tiles[i]
  cv.width=w;cv.height=h
  const ctx=cv.getContext('2d')
  ctx.drawImage(img,left,top,w,h,0,0,w,h)
  if(i===0&&isColor){
    // Light blush cultivar. Preserve variations in the real petal's albedo.
    const data=ctx.getImageData(0,0,w,h),a=data.data
    for(let j=0;j<a.length;j+=4){
      const light=.53*a[j]+.27*a[j+1]+.20*a[j+2]-153
      a[j]=241+light*.99
      a[j+1]=183+light*1.47+.22*(a[j+1]-103)
      a[j+2]=181+light*1.21
    }
    ctx.putImageData(data,0,0)
  }
  const tex=new T.CanvasTexture(cv)
  if(isColor)tex.colorSpace=T.SRGBColorSpace
  tex.userData.mimeType='image/jpeg';tex.anisotropy=4
  return tex
}
function leaf(p,dir,len,facing,young){
  const forward=dir.clone().normalize(),across=forward.clone().cross(facing).normalize()
  const up=across.clone().cross(forward).normalize()
  const i=Math.floor(rnd()*5),fall=range(-.23,.065),twist=range(-.62,.71)
  const tone=col(young?0xf6d6ae:0xbcded5).lerp(col(0xf6f9da),rnd()*.91)
  return patch(12,24,(u,t)=>{
    const [x,y,z,a,b]=botanical(1,i,u,t)
    const v=p.clone().addScaledVector(forward,len*y).addScaledVector(across,len*x)
      .addScaledVector(up,len*(z+x*twist*y+fall*y*y))
    return [v,tone.clone().multiplyScalar(.71+.29*t),a,b]
  })
}
function growingTips(root,stems,leaves,flowers,shoots,leafScale){
  // Foliage is concentrated on the living end, with a separate rear fork.
  shoots??=[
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
    const anchored=[anchor(root,pts[0]),...pts.slice(1)]
    const {g,path}=branch(anchored,j===7||j===5?.034:.023,.003,col(j%2?0x674326:0x7e502a),24,9)
    stems.push(g)
    const count=Math.ceil(5.4*path.getLength())+1
    for(let i=0;i<count;i++){
      const t=.28+.72*(i+1)/count,p=path.getPointAt(t),d=path.getTangentAt(t)
      const a=2.46*i+j*1.42
      const lateral=V(cos(a),.19,sin(a))
      lateral.addScaledVector(d,-lateral.dot(d)).normalize()
      const main=d.clone().multiplyScalar(.55+.55*t).addScaledVector(lateral,1.2-.4*t).normalize()
      const base=p.clone().addScaledVector(main,.055)
      stems.push(branch([p,base],.005,.0025,col(0x85733a),2,4).g)
      const blade=leaf(base,main,leafScale*range(.26,.44)*(1-.43*ease(.7,1,t)),V(range(-.63,.61),range(.25,1),range(.2,1)),t>.85)
      // Keep room for the corolla to unfold at the ends of the shoots.
      const near=flowers.some(([,where,,size])=>{
        const ctr=point(where),pos=blade.attributes.position,v=V()
        if(ctr.distanceTo(base)>.45+size)return false
        for(let k=0;k<pos.count;k+=4)if(v.fromBufferAttribute(pos,k).distanceTo(ctr)<size*.91)return true
        return false
      })
      if(!near)leaves.push(blade)
      else stems.pop()
    }
  }
}
function petal(form,i){
  const phase=i*2.17
  return patch(20,26,(u,t)=>{
    const [x,y,z,a,b]=botanical(0,i%5,u,t)
    const s=2*u-1,mid=sin(PI*t)
    // Local petal axes are width, base-to-tip and normal.
    const w=x*1.12, length=y+.049
    const arch=.086*sin(y*PI)+(.142+.088*sin(phase))*y
    const cup=.108*s*s*mid+.148*x+.027*mid*sin(phase+s*7)+.062*y*y*sin(phase+x*7)+.01*sin(41*x+phase)*y*y
    const point=V(w,length,z+cup+arch)
    if(form===1){
      const r=.285*mid+.041*(1-t)
      const azimuth=s*.789+.72*t
      point.set(r*sin(azimuth),r*cos(azimuth)+.012*s*mid,.739*t+mid*(.06*z+.022*s))
    }
    if(form===2){
      point.x*=.80
      point.y-=.245*y*y
      point.z+=.315*y*y+.102*mid*s
    }
    const c=col(0x9e2845).lerp(col(0xffc9d2),ease(.015,.34,t)).lerp(col(0xffffff),ease(.21,.75,t))
    return [point,c,a,b]
  })
}
function petalGeometry(i){
  const g=petal(0,i),poses=[petal(1,i),petal(2,i)]
  for(const att of ['position','normal'])g.morphAttributes[att]=poses.map(p=>p.attributes[att])
  return g
}
function crown(){
  const parts=[ovoid(V(0,0,.047),V(.119,.09,.119),col(0xb8a344),Z,12,8)]
  for(let i=0;i<36;i++){
    const a=i*2.4,v=Math.sqrt((i+.5)/36),h=range(.20,.339)-.077*v,r=v*range(.131,.28)
    const tip=V(cos(a)*r,sin(a)*r,h)
    const p=V(tip.x*.33,tip.y*.33,.038)
    parts.push(branch([p,p.clone().lerp(tip,.54).multiply(V(.72,.72,1)),tip],.006,.0031,col(0xffedc7),4,4).g)
    parts.push(ovoid(tip,V(.018,.025,.014),col(i%2?0xf3bb47:0xdb882a),V(cos(a),sin(a),.12),6,4))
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
  [[.41,.085,.21],[.515,.21,.436],[-.62,.21,.87],.168,.238,.71,5],
  [[.9,.33,.29],[.868,.629,.573],[-.53,.6,.76],.196,.185,.72,5],
  [[1.45,-.03,-.04],[1.57,.364,.472],[-.32,.23,1],.227,.069,.60,5],
  [[1.77,.18,.068],[2.027,.354,.287],[.72,.14,.68],.182,.307,.737,5],
  [[1.26,.443,.106],[1.489,.787,.192],[.36,.41,.74],.192,.127,.665,5],
  [[1.02,-.344,-.06],[1.22,-.14,.427],[.16,-.3,1],.255,.002,.674,5],
  [[.91,-.39,-.068],[.956,-.606,.425],[-.635,-.54,.575],.161,.377,.78,5],
  [[1.32,-.108,-.083],[1.4,.336,-.605],[-.33,.39,-1],.202,.13,.61,5],
  [[.55,-.5,-.03],[.65,-.038,-.36],[-.69,.54,-.84],.168,.081,.748,5],
  [[1.65,.08,0],[2.014,.046,-.587],[.62,.14,-1],.198,.273,.71,5],
  [[1.17,-.234,-.089],[1.45,-.397,-.617],[.12,-.49,-1],.219,.09,.58,5],
  [[1.27,.45,.114],[1.207,.534,.344],[.37,.82,.28],.161,.427,.76,5],
  [[2.073,.26,-.018],[2.215,.51,.142],[.16,.72,.83],.171,.397,.69,5],
  [[.23,-.5,.087],[.454,-.346,.376],[-.275,.73,.61],.139,.353,.71,5],
  [[1.72,.14,.023],[1.782,-.034,.292],[.62,-.56,.58],.123,.49,.776,5]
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
function addBuds(root,stems,silk,buds){
  const parts=[],tips=[]
  for(const [from,to,r] of buds){
    const a=anchor(root,from),b=point(to),d=b.clone().sub(a).normalize(),q=Q().setFromUnitVectors(Z,d)
    stems.push(branch([a,a.clone().lerp(b,.65).add(V(.018,-.023,.02)),b],.009,.004,col(0x794b37),7,6).g)
    const rb=r*range(.67,.98)
    parts.push(ovoid(b.clone().addScaledVector(d,-rb*.39),V(.76*rb,.89*rb,.76*rb),col(0x71372c),d,12,7))
    for(let j=0;j<5;j++){
      const rot=q.clone().multiply(axis(Z,tau*j/5))
      tips.push(patch(8,10,(u,t)=>{
        const s=u*2-1,phi=s*.804+.61*t,R=rb*(.50+.42*sin(t*PI)-.478*t*t+.03*s)
        const [,,,a,c]=botanical(0,j,u,t)
        return [V(R*sin(phi),R*cos(phi),rb*(-.27+1.69*t+.072*s*sin(t*PI))).applyQuaternion(rot).add(b),
          col(0x7a1622).lerp(col(0xffa8aa),ease(.22,1,t)),a,c]
      }))
      parts.push(patch(4,5,(u,t)=>{
        const s=u*2-1
        return [V(rb*.42*s*(1-t*t),rb*(.31+.52*sin(t*2.3)-.11*s*s),rb*(-.98+1.68*t)).applyQuaternion(rot).add(b),
          col(0x50201f).lerp(col(0x9a6435),t)]
      }))
    }
  }
  mesh(root,'BudCups',parts,mat('Rose buds'))
  mesh(root,'Unopened',tips,silk)
}
export async function makeBough(study={}){
  const blossoms=study.flowers??flowers
  seed=937216
  const root=new T.Group();root.name='Bough';root.scale.setScalar(.1)
  const stems=[],leaves=[],tracks=[]
  await timber(root,study.shape)
  const loader=new T.TextureLoader()
  const [base,nrm]=await Promise.all([diffuse,normal].map(url=>loader.loadAsync(url)))
  base.colorSpace=T.SRGBColorSpace

  study.grow?.(root,base,nrm)
  growingTips(root,stems,leaves,blossoms,study.shoots,study.leafScale??1)
  const [flowerMap,flowerNormal,leafMap,leafNormal]=await Promise.all([
    atlasTexture(rose,0,true),atlasTexture(roseN,0,false),
    atlasTexture(foliage,1,true),atlasTexture(foliageN,1,false)])

  const variants=Array.from({length:10},(_,i)=>petalGeometry(i))
  const silk=mat('Blush silk',{roughness:.69,map:flowerMap,normalMap:flowerNormal,normalScale:new T.Vector2(.67,.67)}), filament=mat('Pollen')
  addBuds(root,stems,silk,study.buds??buds)
  const budGreen=mat('Sepals'),cup=calyx(),pollen=crown()
  function animate(obj,key,ts,values,Kind){
    tracks.push(new Kind(obj.name+'.'+key,ts.map(x=>x*seconds),values.flat()))
  }
  for(const [j,[origin,position,normal,size,start,drop,count]] of blossoms.entries()){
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
      const o=mesh(flower,'Petal_'+j+'_'+i,variants[(j*3+i)%10],silk)
      const spin=axis(Z,(i%5)*tau/whorl+level*.67+range(-.052,.056))
      const tilt=axis(X,range(-.108,.047)+(j%4)*.099)
      const rest=spin.clone().multiply(tilt)
      const delay=start+.005+level*.028+rnd()*.037
      const off=drop+range(.001,.093)+level*.013
      const len=range(.115,.125),endT=off+len
      const fold=[delay,delay+.033,delay+.112,delay+.17,off-.046,off,off+.04,endT]
      animate(o,'morphTargetInfluences',fold,[[1,0],[.94,0],[.37,0],[0,0],[0,0],[0,.5],[0,.16],[0,.56]],T.NumberKeyframeTrack)
      const scale=range(.933,1.053)*(1-level*.156)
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
  mesh(root,'Foliage',leaves,mat('New growth',{roughness:.59,map:leafMap,normalMap:leafNormal,normalScale:new T.Vector2(.78,.78)}))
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
