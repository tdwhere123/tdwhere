import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {cos,sin,exp,PI}=Math
const bell=x=>exp(-x*x)
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
// Keep the grain and split left end of the original log. Bend its central
// axis down to the water then raise it beneath the new growth.
export function shape(v){
  const {x,y,z}=v
  const a=-2.77+.906*(x+2.72)
  const rise=-.49+.162*bell((a+.72)/.67)+.394*bell((a-.93)/.71)
  const old=-.39+.195*bell((x+1.19)/.19)+.23*bell((x-.27)/.255)-.126*bell((x-.98)/.48)+.68*smooth(1,2.45,x)
  const h=rise+(y-old)*.83+.028*cos(10*a)
  v.set(a,h<-.60?-.60-.15*Math.tanh((-h-.60)/.15):h,z*.84)
  return v
}

export function grow(root,base,nrm){
  let seed=217
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const parts=[]
  // Art-directed spines in millimetres, swept with a twisted, fluted cross
  // section. The different depths are visible in the reflection.
  function limb(radius,tip,points,warm=1){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const length=path.getLength(),n=Math.ceil(length/(radius>5?3:4))+5,m=radius>6?13:8
    const {normals,binormals}=path.computeFrenetFrames(n,false)
    const pos=[],uv=[],colors=[],ix=[],phase=rand()*18,offset=rand(),shade=warm*(.78+.22*rand())
    for(let i=0;i<=n;i++){
      const t=i/n,s=t*length
      const p=path.getPointAt(t),u=normals[i],v=binormals[i]
      const r=(radius+(tip-radius)*Math.pow(t,1.32))*(1+.08*cos(.27*s+phase)+.136*sin(.103*s+phase)+.33*Math.pow(Math.max(0,cos(.073*s+phase)),12))
      p.addScaledVector(u,r*.18*sin(s*.19+phase)).addScaledVector(v,r*.21*cos(s*.097+phase))
      for(let j=0;j<=m;j++){
        const angle=j*2*PI/m,a=angle+s*.019
        const ridge=1+.083*sin(a*5+phase)+.098*sin(a*3-.03*s)+.061*cos(7*angle+s*.095)
        const b=p.clone().addScaledVector(u,cos(angle)*r*ridge).addScaledVector(v,sin(angle)*r*.86*ridge)
        pos.push(b.x*.01,b.y*.01,b.z*.01)
        uv.push(offset+j/m*radius*.036,offset+s*.0057)
        const value=shade*ridge*.98
        colors.push(value,value*.929,value*.812)
        if(i&&j){
          const k=i*(m+1)+j
          ix.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(ix);g.computeVertexNormals()
    parts.push(g)
  }
  // Long, shallow gestures. Break each line before it can close a contour.
  limb(12,1,[[95,2,4],[70,9,14],[45,1,23],[10,-12,26],[-41,-10,17],[-76,-11,21],[-125,-29,22],[-142,-26,16],[-162,-32,8]])
  limb(6,.65,[[55,1,21],[26,-1,22],[2,-6,21],[-31,-4,19],[-60,-7,15],[-92,0,12],[-112,-7,2]])
  limb(9,1,[[69,-9,6],[28,-29,3],[-7,-36,14],[-33,-33,25],[-64,-40,27],[-126,-43,12],[-169,-54,5],[-231,-48,-2],[-260,-34,-10]])
  limb(9,.6,[[-46,-36,10],[-91,-54,11],[-136,-50,19],[-172,-42,18],[-199,-46,21],[-233,-49,14],[-257,-46,8],[-283,-29,5]])
  limb(7,1,[[-131,-50,0],[-163,-60,7],[-216,-62,9],[-248,-68,11],[-265,-61,6],[-280,-58,0]])
  limb(5,.5,[[-123,-44,10],[-155,-27,2],[-183,-34,-5],[-215,-38,3],[-233,-29,2],[-237,-19,2]])
  limb(4,.45,[[-183,-57,15],[-214,-58,18],[-226,-51,18],[-250,-53,19],[-267,-42,16]])
  limb(5,.6,[[-105,-34,14],[-74,-45,28],[-31,-52,21],[-4,-50,18],[31,-60,15],[72,-59,10],[81,-52,0]])
  limb(6,.55,[[108,9,-3],[65,20,-3],[31,12,-9],[5,1,-6],[-20,-2,-8]])
  // The long fork turns back under the knot. Leave a wedge of blue.
  limb(14,2,[[40,-24,-8],[82,-34,-7],[117,-58,1],[143,-66,4],[158,-59,7],[176,-29,6],[196,-10,8],[226,-3,12]])
  limb(9,.5,[[80,0,2],[105,-39,16],[132,-61,12],[145,-67,11],[158,-67,7],[186,-31,2],[212,-14,1],[236,-9,-7]])
  limb(5,.25,[[95,-30,5],[119,-59,21],[141,-68,18],[155,-62,18],[168,-36,12],[181,-22,9],[185,-12,10]])
  limb(4,.6,[[197,-11,7],[181,-30,16],[176,-43,15],[162,-61,18],[157,-74,17]])
  limb(7,.25,[[103,-43,2],[81,-49,8],[58,-50,19],[39,-45,25],[14,-51,20],[-27,-42,15],[-53,-45,6]])
  // An interrupted whorl of fibres cradles the living end.
  limb(15,1,[[54,-4,0],[94,7,5],[123,-1,6],[145,0,6],[173,17,9],[196,19,12],[224,41,3],[242,41,0],[254,48,-6]])
  limb(12,1,[[99,-9,-4],[126,-8,-1],[158,6,-6],[186,36,-7],[210,47,-3],[236,44,-2],[254,30,3],[244,8,8],[229,3,8]])
  limb(13,1,[[119,-4,0],[154,-8,0],[191,1,12],[217,-1,6],[240,6,5],[255,25,0],[252,46,-3],[259,58,-10]])
  limb(9,.6,[[133,-7,4],[163,12,18],[198,27,25],[221,30,27],[244,22,22],[252,19,13],[266,22,2]])
  limb(7,.5,[[164,12,3],[178,37,2],[193,43,5],[211,56,8],[233,58,0],[249,51,1],[257,38,4]])
  limb(5,1,[[152,8,2],[174,16,5],[198,41,17],[227,46,13],[241,59,4],[250,60,0]])
  limb(6,.35,[[175,10,10],[204,5,17],[227,13,23],[243,26,17],[247,37,7],[267,51,5]])
  limb(4,.2,[[128,-4,12],[155,-4,17],[179,7,25],[203,11,23],[229,26,26],[247,24,19],[268,38,13]])
  limb(5,.4,[[202,1,7],[224,7,10],[234,2,12],[255,8,8],[264,26,7],[260,35,3]])
  // Smaller, broken grain ties the long gestures back into the trunk.
  limb(9,.7,[[83,-1,0],[54,-12,7],[36,-29,19],[19,-34,23],[-17,-30,24],[-58,-20,26],[-83,-32,23],[-117,-35,9]])
  limb(6,.2,[[94,-29,9],[64,-45,13],[38,-38,22],[1,-37,22],[-41,-48,21],[-62,-55,11],[-83,-51,9],[-92,-57,3]])
  limb(4,.4,[[117,-55,4],[86,-58,9],[43,-67,4],[18,-63,13],[-16,-70,14],[-44,-61,6],[-79,-54,4]])
  limb(3,.5,[[62,-52,15],[37,-55,22],[10,-46,26],[-17,-46,21],[-54,-31,24],[-83,-27,20],[-109,-31,12]])
  limb(3,.3,[[122,-12,3],[112,4,13],[84,12,17],[57,9,24],[26,15,13],[11,13,11],[-12,2,10]])
  limb(4,.55,[[110,-53,14],[93,-49,19],[65,-25,29],[43,-14,29],[22,-9,26],[-21,-9,27],[-68,-2,20],[-90,-5,12]])
  limb(3,.4,[[31,-31,22],[17,-22,34],[-13,-18,30],[-46,-25,25],[-85,-24,26],[-131,-48,29],[-169,-50,18]])
  limb(3,.25,[[61,-19,9],[42,-10,16],[21,-11,18],[-18,-25,28],[-62,-38,25],[-94,-44,29],[-115,-55,24],[-138,-58,16],[-166,-71,10]])
  limb(4,.7,[[-64,-48,12],[-106,-51,17],[-146,-62,8],[-185,-55,5],[-207,-61,13],[-232,-61,18],[-263,-51,18]])
  limb(2,.25,[[-43,-30,20],[-82,-19,28],[-128,-20,22],[-148,-32,18],[-165,-29,2],[-184,-17,-11],[-194,-17,-11]])
  limb(3,.3,[[-149,-48,11],[-178,-43,26],[-202,-45,21],[-237,-35,19],[-257,-39,11],[-286,-19,3]])
  limb(2,.4,[[-198,-46,14],[-239,-40,22],[-256,-32,18],[-266,-14,12]])
  limb(3,.25,[[146,-62,6],[133,-67,12],[119,-61,24],[102,-44,27],[85,-21,23],[71,-12,27],[64,3,22],[37,15,23]])
  limb(4,.55,[[173,-32,10],[184,-12,15],[199,-6,23],[234,3,22],[248,17,20],[252,36,12],[245,62,2]])
  limb(2.4,.2,[[159,-60,14],[178,-40,21],[189,-20,17],[211,-14,8],[227,-3,8],[239,11,12]])
  limb(5,.25,[[184,18,14],[199,36,20],[220,40,24],[233,34,25],[236,18,28],[254,6,19],[267,6,6]])
  limb(4,.3,[[131,-3,10],[160,4,15],[190,25,21],[210,39,22],[228,39,23],[244,54,16],[254,69,13]])
  limb(2,.3,[[111,-8,6],[149,4,16],[165,23,13],[176,42,5],[191,48,6],[205,62,7],[224,58,7]])
  limb(3,.25,[[143,2,4],[160,10,7],[167,30,2],[181,36,5],[194,53,5],[217,60,-4],[235,56,-8],[241,66,-12]])
  limb(2,.3,[[167,12,15],[194,8,24],[226,19,28],[253,18,24],[260,16,20],[277,27,16]])
  // Living fork, mostly behind the driftwood.
  limb(8,.5,[[64,4,-8],[99,22,-12],[110,49,-11],[143,74,-9],[153,92,-15],[183,109,-13],[219,139,-12],[244,155,-20],[272,167,-18],[283,182,-15]])
  limb(4,.35,[[120,57,-10],[151,75,-20],[184,81,-24],[215,94,-12],[246,92,-15],[283,102,-14],[300,118,-18]])
  limb(3,.3,[[178,107,-13],[201,126,-12],[213,155,-22],[231,168,-28]])
  limb(3,.2,[[65,3,0],[93,29,-5],[95,46,-6],[87,62,-7]])
  for(const t of [base,nrm])t.wrapS=t.wrapT=T.RepeatWrapping
  // A second, shorter piece of the same split wood, turned end for end.
  const core=root.getObjectByName('Bole').clone()
  core.name='Knot'
  core.scale.set(.25,.71,.84)
  core.rotation.z=-2.77
  core.position.set(1.93,-.035,-.06)
  root.add(core)
  const mat=new T.MeshStandardMaterial({map:base,normalMap:nrm,vertexColors:true,roughness:.86})
  const tree=new T.Mesh(mergeGeometries(parts),mat)
  const positions=tree.geometry.attributes.position
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i)
    const fold=smooth(1.31,2.72,x)*(1-smooth(.65,.83,y))
    positions.setXYZ(i,x-.19*fold,y+.032*fold,positions.getZ(i))
  }
  tree.geometry.computeVertexNormals()
  tree.name='Leader';tree.castShadow=tree.receiveShadow=true;root.add(tree)
}
