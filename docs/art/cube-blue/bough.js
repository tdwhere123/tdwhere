import * as T from 'three'

// A single moving light source per opening. Project the sill back into
// the branch camera's metre-scale coordinates. Hide the source behind the
// bark as the corresponding room turns away.
export function lightRig(renderer,scene,camera,key,sky,rim,fill,{level=-.093,resolution=.46,offset=0,reflectionShader}={}){
  const lights=Array.from({length:4},()=>{
    const l=new T.PointLight(0xffffff,0,.295,2)
    scene.add(l)
    return l
  })
  const linear=renderer.extensions.has('EXT_color_buffer_float')
  const main=new T.WebGLRenderTarget(32,32,{samples:2,type:linear?T.HalfFloatType:T.UnsignedByteType})
  const reflection=new T.WebGLRenderTarget(32,32)
  const mirror=new T.PerspectiveCamera()
  const cover=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
    map:main.texture,transparent:true,depthTest:false,depthWrite:false
  }))
  cover.material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>','gl_Position=vec4(position.xy,0.,1.);')
  }
  cover.frustumCulled=false;cover.renderOrder=20
  const waterLine=new T.Vector3()
  let dirty=true,last='',wasSolo=false
  function solo(active){
    if(active===wasSolo)return
    wasSolo=active;dirty=true
    if(active){
      sky.color.set(0xe9f0ff);sky.groundColor.set(0xd1aba5);sky.intensity=1.02
      key.color.set(0xffeddc);key.intensity=2.65
      rim.color.set(0xffe6ce);rim.intensity=3.12;fill.intensity=.62
      lights.forEach(l=>l.intensity=0)
    }
  }
  function prepare({angle,zoom,dx,dy,pixels,dusk,painting,night}){
    const opacity=1-T.MathUtils.smoothstep(zoom,.018,.31)
    cover.visible=opacity>0
    cover.material.opacity=opacity
    if(!cover.visible)return
    const w=renderer.domElement.width,h=renderer.domElement.height
    const stamp=[w,h,angle.toFixed(3),zoom.toFixed(2),dusk,painting,night].join(':')
    if(!dirty&&last===stamp)return
    dirty=false;last=stamp
    camera.updateMatrixWorld()
    waterLine.set(0,level,0).project(camera)
    sky.color.set(night?0x9bbef7:0xe4ede6)
    sky.groundColor.set(night?0x445375:0xafa397)
    sky.intensity=night?.88:.96
    key.color.set(night?0xb0cffd:0xffefda);key.intensity=night?1.38:2.18
    rim.color.set(night?0xa7cfff:0xffeddb);rim.intensity=night?3.50:2.35
    fill.intensity=night?.53:.58
    const colors=[dusk?0x92c8ff:0xffe7bc,[0xffad63,0xff944a,0xffbf99,0xffda9a,0xfabe8d,0xffb974][painting],0x6bd4a9,0xffca91]
    const world=new T.Vector3(),aim=new T.Vector3()
    camera.getWorldDirection(aim)
    const distance=(camera.position.z-.018)/-aim.z
    lights.forEach((l,i)=>{
      const yaw=angle+i*Math.PI/2
      const projected=dx+pixels*.51*Math.sin(yaw)
      world.set(2*projected/innerWidth,-2*(dy+.34*pixels)/innerHeight,0).unproject(camera)
      world.sub(camera.position).normalize()
      l.position.copy(camera.position).addScaledVector(world,distance/world.dot(aim))
      l.position.z=.043
      l.color.set(colors[i])
      l.intensity=(night?.099:.077)*Math.pow(Math.max(0,Math.cos(yaw)),1.2)
    })
    main.setSize(w,h)
    renderer.setRenderTarget(main)
    renderer.render(scene,camera)
    // Reflect the camera about the water plane, retaining the perspective
    // and the underside of the actual moving flowers. Flip V in the water.
    mirror.copy(camera)
    mirror.position.y=2*level-camera.position.y
    aim.y*=-1
    mirror.lookAt(aim.add(mirror.position))
    // Reserve space above the mirrored frustum for blossoms at wide aspect ratios.
    if(offset)mirror.setViewOffset(w,h,0,-offset*h,w,h)
    reflection.setSize(Math.ceil(w*resolution),Math.ceil(h*resolution))
    renderer.setRenderTarget(reflection)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
  }
  return {cover,reflectionShader,waterLine,reflection:reflection.texture,prepare,solo,mark(){dirty=true}}
}
