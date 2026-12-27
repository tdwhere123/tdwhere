import * as T from 'three'
const pi=Math.PI, quarter=pi/2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
// Each room lives in its own metre-wide space. Its opening is the square at z=0.
// Reproject the eye through that square, keeping near and far occlusion in 3D.
const vs=`
varying vec3 p, n;
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  n=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fs=`
varying vec3 p,n;
uniform vec3 base;
uniform float clock,mode,kind,side;
uniform sampler2D reflection;
float hash(vec2 p){return fract(sin(dot(p,vec2(45.2,78.3)))*5143.2);}
float noise(vec2 v){
  vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  if(cameraPosition.y<-.5&&kind!=2.&&p.y<-.501)discard; float z=-p.z;
  vec3 col=base;
  vec3 normal=gl_FrontFacing?n:-n;
  float day=1.-step(.5,mode);
  float blue=1.-step(.5,abs(mode-1.));
  float grain=hash(floor((p.xy+p.z*vec2(.4,.73))*650.));
  if(kind==1.){
    vec2 uv=gl_FragCoord.xy/side;
    vec2 w=p.xz*vec2(18.,133.);
    float r=noise(w+vec2(.25,-1.)*clock)*.58+noise(w*2.57+clock*.73)*.27+noise(w*5.-clock*.71)*.15;
    float d=r-.5;
    vec2 offset=vec2(.02*d,.137*d)*(.6+.81*(1.-uv.y));
    vec3 mirror=texture2D(reflection,vec2(uv.x,1.-uv.y)+offset).rgb;
    vec3 water=mix(vec3(.016,.153,.174),vec3(.002,.014,.04),blue);
    float streak=smoothstep(.59,.88,r)*(.09+.29*pow(1.-abs(uv.x-.55),10.));
    col=mix(water,mirror,clamp(.30+.21*z+.36*d,.16,.74))+streak*vec3(.84,.9,1.);
  }else if(kind==2.){
    float t=smoothstep(-.33,.87,p.y);
    vec3 horizon=mix(vec3(1.12,1.028,.78),vec3(.106,.214,.45),blue);
    vec3 zenith=mix(vec3(.219,.525,.70),vec3(.004,.014,.082),blue);
    col=mix(horizon,zenith,t);
    float mist=noise(p.xy*vec2(3.,7.))+.3*noise(p.xy*vec2(11.,31.));
    col+=mix(vec3(.65,.54,.43),vec3(.03,.045,.093),blue)*smoothstep(.54,.97,mist)*(1.-t);
    if(mode>2.5){
      col=mix(vec3(.164,.313,.411),vec3(.644,.74,.78),clamp(.66-p.y,0.,1.));
      float x=(p.x+.081*p.y)*91.;
      float y=fract(p.y*.74+clock*(.65+hash(vec2(floor(x),0.)))+15.*hash(vec2(floor(x),3.)));
      col+=.62*smoothstep(.75,1.,y)*(1.-smoothstep(.0,.116,abs(fract(x)-.5)));
    }
    if(blue>.5){
      float d=length(p.xy-vec2(.094,.101));
      col+=vec3(.51,.68,.88)*exp(-6.*d);
      col+=vec3(1.33,1.22,.91)*(1.-smoothstep(.196,.201,d));
    }
  }else if(kind==3.){
    col=base;
  }else{
    vec3 L=normalize(vec3(-.43,.88,.1));
    float sun=smoothstep(-.015,.015,.19-p.y-.88*p.x-.36*z);
    sun*=smoothstep(.07,.094,z)*(1.-smoothstep(.79,.81,z));
    float bounce=.26+.2*(1.-abs(p.y))+.20*max(0.,-normal.x)+.09*max(0.,normal.z);
    float corner=1.-.24*exp(-13.*max(.0,p.y+.5))-.11*exp(-16.*abs(.5-abs(p.x)));
    float diffuse=.32+.67*max(0.,dot(normal,L));
    vec3 ambient=mix(vec3(1.,.90,.76),vec3(.37,.58,.91),blue);
    col=base*(ambient*bounce*corner+mix(vec3(1.86,1.51,.97),vec3(.25,.32,.5),blue)*sun*diffuse);
    if(mode>2.5){
      float shadow=mix(1.,smoothstep(.009,.02,mod((p.x+.48*p.y)*2.,.25)),.66*(1.-smoothstep(-.40,-.16,p.y)));
      col*=.66+.71*shadow;
      col+=base*vec3(.45,.24,.12)*exp(-3.7*length(p-vec3(.12,.08,-.57)));
    }
    if(kind==4.){
      col=base*(.36+.55*max(0.,dot(normal,L))+.082*normal.x);
      col*=.67+.33*smoothstep(0.,.046,mod(p.y+.31,.067));
    }
    col*=.965+.043*grain+.04*noise((p.xy+p.z)*46.);
    float h=p.y+.5;
    col+=vec3(.072,.112,.115)*exp(-10.*abs(h))*(.24+.7*noise(p.xz*vec2(15.,13.)+h*17.+clock*.27));
    col+=mix(vec3(.21,.152,.08),vec3(.04,.065,.112),blue)*pow(clamp(z*.89,0.,1.),2.);
  }
  gl_FragColor=vec4(col,1.);
}`
function room(index){
  const scene=new T.Scene(), lens=new T.PerspectiveCamera()
  const target=new T.WebGLRenderTarget(480,480,{samples:2})
  const reflection=new T.WebGLRenderTarget(320,320)
  const clock={value:0},side={value:480}
  const plaster=['#f6e3c5','#506881','#df8a67','#9b7254'][index]
  const mats=new Map()
  function add(geometry,x,y,z,color,k=0){
    const id=color+k
    if(!mats.has(id))mats.set(id,new T.ShaderMaterial({
      uniforms:{clock,side,base:{value:new T.Color(color)},kind:{value:k},mode:{value:index},reflection:{value:k===1?reflection.texture:null}},
      vertexShader:vs,fragmentShader:fs,side:T.DoubleSide
    }))
    const o=new T.Mesh(geometry,mats.get(id));o.position.set(x,y,z);scene.add(o);return o
  }
  const box=(x,y,z,w,h,d,col=plaster,k=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,col,k)
  const cylinder=(x,y,z,r,h,col=plaster)=>add(new T.CylinderGeometry(r,r,h,48),x,y,z,col)
  box(0,.52,-.65,1.1,.04,1.3)
  box(0,0,-1.9,7,6,.02,'#ffffff',2)
  for(const s of [-1,1]){
    box(.526*s,0,-.115,.052,1,.23)
    box(.526*s,0,-.922,.052,1,.435)
    box(.526*s,.406,-.46,.052,.19,.55)
    box(.526*s,-.367,-.46,.052,.31,.55)
    box(.527*s,0,-.455,.015,1,.029)
    box(s*(index===1?.407:.352),0,-1,index===1?.19:.314,1,.061)
  }
  box(0,.417,-1,index===1?.63:.41,.166,.061)
  let water
  if(index<2){
    // Shallow water, real columns and a recessed opening to the sky.
    water=add(new T.PlaneGeometry(4,2.15),0,-.5,-1.074,'#123a43',1)
    water.rotation.x=-pi/2
    if(index===0){
      cylinder(-.222,0,-.45,.059,1.003)
      cylinder(.335,0,-.762,.044,1.01)
      box(.37,-.47,-.49,.245,.094,.88)
      box(.416,-.434,-.515,.155,.115,.86)
      box(.45,-.397,-.53,.088,.155,.82)
    }else{
      for(const s of [-1,1]){
        box(.33*s,0,-.43,.055,1,.061)
        box(.33*s,0,-.76,.055,1,.061)
      }
      box(0,.342,-.408,.73,.056,.067)
      box(0,-.484,-.94,1,.044,.23)
    }
  }else if(index===2){
    box(0,-.54,-.65,1,.08,1.3)
    for(let j=0;j<12;j++){
      const h=.042+j*.054
      box(-.115+j*.014,-.5+h/2,-.096-j*.072,.443,h,.074,'#edb598',4)
    }
    box(.352,-.212,-.715,.285,.47,.48,'#b6644b')
    cylinder(.283,.10,-.68,.042,.82,'#ffd7aa')
  }else{
    box(0,-.61,-.66,1,.22,1.32)
    for(let j=-2;j<3;j++)box(.074*j,0,-.95,.012,.75,.02,'#51372b')
    for(const s of [-1,1])for(let j=1;j<=5;j++)box(.495*s,.32-j*.092,-.465,.038,.012,.52,'#714229')
    box(.04,-.053,-.49,.58,.027,.24,'#754329')
    for(const x of [-.205,.283])for(const z of [-.413,-.568])box(x,-.282,z,.025,.445,.025,'#533121')
    box(-.098,-.027,-.466,.172,.021,.111,'#fff7e4').rotation.y=.25
    cylinder(.181,.023,-.54,.046,.142,'#4d7072')
    cylinder(.181,.103,-.54,.026,.041,'#446970')
    cylinder(.014,.264,-.474,.003,.49,'#2a1916')
    add(new T.SphereGeometry(.052,28,16),.014,.116,-.474,'#fff3ca',3)
  }
  function render(renderer,eye,time,res){
    clock.value=time
    if(res!==target.width){target.setSize(res,res);reflection.setSize(res*.75,res*.75)}
    function pass(camY,buffer){
      const k=.02/eye.z
      lens.position.set(eye.x,camY,eye.z)
      lens.projectionMatrix.makePerspective((-.5-eye.x)*k,(.5-eye.x)*k,(.5)*k,(-.5)*k,.02,20)
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
      renderer.setRenderTarget(buffer);renderer.render(scene,lens)
    }
    if(water){
      water.visible=false
      pass(-1-eye.y,reflection)
      water.visible=true
    }
    side.value=res
    pass(eye.y,target)
  }
  return {render,map:target.texture}
}
export function makeRooms(stage){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  const canvas=renderer.domElement
  canvas.id='rooms';stage.append(canvas)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.03,100)
  const rooms=Array.from({length:4},(_,i)=>room(i))
  const faces=rooms.map(r=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:r.map}))
    scene.add(mesh);return mesh
  })
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  let angle=-.60,zoom=0,visible=false,raf=0,goal=null,last=0,phase=0,peek=0
  const label=document.querySelector('#roomLabel')
  function draw(){
    const h=innerHeight,w=innerWidth,portrait=w<h
    const pixels=T.MathUtils.lerp(Math.min(h*.233,w*.297),Math.min(h*.63,w*.586),zoom)
    const dx=T.MathUtils.lerp(portrait?-.095:-.105,0,zoom)*w
    const dy=T.MathUtils.lerp(portrait?-.119:-.15,-.025,zoom)*h
    const distance=h/(2*Math.tan(pi/9)*pixels)+.5
    camera.position.set(0,0,distance)
    camera.setViewOffset(w,h,-dx,-dy,w,h)
    const normal=new T.Vector3(0,0,1)
    for(let i=0;i<4;i++){
      const a=angle+i*quarter,face=faces[i],z=distance*Math.cos(a)-.5
      face.visible=z>.002
      if(!face.visible)continue
      face.rotation.y=a;face.position.copy(normal).applyEuler(face.rotation).multiplyScalar(.5)
      const ex=-distance*Math.sin(a)
      // Keep both interiors readable at a shared corner. Limit the virtual
      // eye's lateral excursion and let the actual cube control foreshortening.
      const vz=1.38-zoom*.49
      const eye={x:vz*(.52*Math.tanh(ex/distance*1.37)+peek),y:0,z:vz}
      rooms[i].render(renderer,eye,phase,Math.min(896,Math.max(256,Math.ceil(pixels*renderer.getPixelRatio()/64)*64)))
    }
    renderer.setRenderTarget(null);renderer.render(scene,camera)
    label.textContent=['水庭','雨室','石阶','月池'][((Math.round(angle/quarter)%4)+4)%4]
    stage.firstElementChild.style.opacity=1-clamp((zoom-.04)*1.53)
  }
  function loop(now){
    raf=0
    if(!visible||document.hidden)return
    const dt=last?Math.min((now-last)/1000,.1):0
    if(goal===null&&dt>0&&dt<.033){wake();return}
    if(goal!==null){
      angle=calm?goal:angle+(goal-angle)*(1-Math.exp(-10*dt))
      if(Math.abs(angle-goal)<.001){angle=goal;goal=null}
    }
    if(!calm)phase+=dt
    last=now;draw()
    if(goal!==null||(!calm&&visible&&Math.cos(angle)>-.99))wake()
  }
  function wake(){if(visible&&!raf&&!document.hidden)raf=requestAnimationFrame(loop)}
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,2000/Math.max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight);wake()
  }
  const points=new Map()
  function scale(delta){zoom=clamp(zoom+delta);wake()}
  function turn(dir){goal=(Math.round((goal??angle)/quarter)-dir)*quarter;wake()}
  const spread=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});goal=null}
  canvas.onpointermove=e=>{
    const prev=points.get(e.pointerId)
    if(!prev){if(!calm&&e.pointerType==='mouse'){peek=.089*(e.clientX/innerWidth-.5);wake()}return}
    const d=points.size===2?spread():0
    if(points.size===1)angle+=(e.clientX-prev.x)*pi/Math.min(innerWidth*.91,710)
    prev.x=e.clientX;prev.y=e.clientY
    if(d)scale((spread()-d)/230)
    wake()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId)
  canvas.onwheel=e=>{e.preventDefault();scale(-e.deltaY*.0011)}
  canvas.ondblclick=()=>scale(zoom>.4?-1:1)
  document.addEventListener('visibilitychange',()=>{last=0;wake()})
  function reset(){angle=-.60;zoom=0;goal=null;peek=0;wake()}
  function show(on){
    visible=on;canvas.hidden=!on;canvas.style.display=on?'block':'none';document.body.classList.toggle('composition',on)
    stage.firstElementChild.style.opacity=1;points.clear()
    if(on){resize();draw()}
  }
  return {show,resize,scale,turn,reset,inspect:(a,z)=>{angle=a;goal=null;zoom=z;draw()}}
}
