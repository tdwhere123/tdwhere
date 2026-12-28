import * as T from 'three'

// Retain only samples that the corresponding Cycles camera could see.
// Rebuild first-hit depths using the same tessellation as the moving view.
export function probes(car,parts,textures){
 const stage=new T.Scene(),uniforms={offset:{value:0}}
 const opaque=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 for(const {name,g} of parts){
   if(/ghost|cotton|Turned edge|Heading|armchair/.test(name))continue
   const cutout=/fern|leaves/.test(name)
   const mat=cutout?new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,map:textures[name],alphaTest:.45}):opaque
   stage.add(new T.Mesh(g,mat))
 }
 const probes=['L','C','R'].map((suffix,i)=>{
   const side=i-1,trainFront=car&&!side
   const x=side*(car?.96:1.54)
   const camera=new T.PerspectiveCamera()
   camera.position.set((car?0:-.148)+x,car?1.207:1.065,car?2.54:4.43)
   const half=18/(trainFront?52:car?41:37)
   const cx=(car?0:.02156)-x/(car?2.19:3.84)
   const cy=trainFront?0:car?-.03668:-.02464
   if(trainFront)camera.rotation.x=-.03666063
   camera.updateMatrixWorld()
   const n=.65
   camera.projectionMatrix.makePerspective((cx-half)*n,(cx+half)*n,(cy+half)*n,(cy-half)*n,n,16)
   uniforms['reproject'+suffix]={value:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)}
   const width=i===1?1280:896
   const depth=new T.DepthTexture(width,width)
   const target=new T.WebGLRenderTarget(width,width,{depthTexture:depth})
   const light={value:null}
   uniforms['shadow'+suffix]={value:depth}
   uniforms['light'+suffix]=light
   return {target,camera,light,suffix}
 })
 let valid=false
 return {uniforms,update(renderer,x,dusk){
   uniforms.offset.value=x/(car?.96:1.54)
   for(const {target,camera,light,suffix} of probes){
     if(!valid){
       renderer.setRenderTarget(target);renderer.render(stage,camera)
     }
     light.value=textures[(car?'car':dusk?'home':'day')+suffix]
   }
   valid=true
 },invalidate(){valid=false},dispose(){
   for(const {target} of probes)target.dispose()
   for(const material of new Set(stage.children.map(mesh=>mesh.material)))material.dispose()
 }}
}
export const sampling=`
uniform float offset;
uniform sampler2D lightL,lightC,lightR,shadowL,shadowC,shadowR;
uniform mat4 reprojectL,reprojectC,reprojectR;
vec4 probe(mat4 frame,sampler2D depthMap,sampler2D photo,vec3 world,float weight){
 vec4 q=frame*vec4(world,1.);
 vec3 coord=.5+.5*q.xyz/q.w;
 // Slope-aware depth tolerance for foreshortened plaster and narrow mouldings.
 vec2 edge=min(coord.xy,1.-coord.xy);
 float w=smoothstep(.003,.035,min(edge.x,edge.y));
 float gap=abs(texture2D(depthMap,coord.xy).x-coord.z)*q.w*q.w;
 w*=1.-smoothstep(.009,.034,gap);
 // The colour map is filtered. Near an occluder a single nearest depth
 // test leaks lamp, furniture and window colours onto a wall behind them.
 if(cameraPosition.z<2.57){
   vec2 px=1.45/vec2(textureSize(depthMap,0));
   vec4 taps=vec4(texture2D(depthMap,coord.xy+px).r,texture2D(depthMap,coord.xy-px).r,
      texture2D(depthMap,coord.xy+vec2(px.x,-px.y)).r,texture2D(depthMap,coord.xy+vec2(-px.x,px.y)).r);
   vec4 err=abs(taps-coord.z)*q.w*q.w;
   float border=max(max(err.x,err.y),max(err.z,err.w));
   float guard=1.-smoothstep(.042,.16,border);
   float moving=1.-smoothstep(1.6,2.57,cameraPosition.z);
   w*=mix(1.,guard,moving);
 }
 vec3 c=texture2D(photo,coord.xy,-.32).rgb;
 return vec4(c,1.)*w*weight;
}
vec3 relight(vec3 fallback,vec3 world,float confidence){
 float x=clamp(offset,-1.,1.);
 float right=smoothstep(.0,1.,x),left=smoothstep(.0,1.,-x);
 // In a close dolly, a region hidden by furniture in the front plate can
 // occupy most of the screen. Trust the two side plates where depth agrees.
 float fill=mix(.004,.135,1.-smoothstep(1.3,2.5,cameraPosition.z));
 vec4 sum=probe(reprojectC,shadowC,lightC,world,1.006-.99*(left+right))
         +probe(reprojectL,shadowL,lightL,world,fill+left)
         +probe(reprojectR,shadowR,lightR,world,fill+right);
 return mix(fallback,sum.rgb/max(sum.a,.00001),confidence*smoothstep(.0,.035,sum.a));
}`
