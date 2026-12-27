import {bake} from './indirect.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {noise,functions} from './tide.js'
const V=(...v)=>new T.Vector3(...v),pi=Math.PI
import {review,workshop} from './interiors.js'
const state={wood:1,plaster:2,cloth:3,leaf:4,metal:5,lamp:6,velvet:7,glass:8,screen:9,beacon:10,paper:11,gear:12,orbit:13,sky:14,plan:15,light:16}
const vertexShader=`
attribute vec4 dye;
varying vec4 kind;
varying vec3 p,n;
uniform float clock;
void main(){
  kind=dye;n=normal;p=position;
  if(dye.a==12.||dye.a==13.){
    float d=dye.a==12.?-.29*clock:.29*clock*1.65;
    vec2 axis=dye.a==12.?vec2(-.063,.048):vec2(.145,.128);
    mat2 turn=mat2(cos(d),sin(d),-sin(d),cos(d));
    p.xy=axis+turn*(p.xy-axis);n.xy=turn*n.xy;
  }
  if(dye.a==3.){
    p.z+=.022*sin(2.*clock+p.y*6.+p.x*5.)*(.46-p.y);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragmentShader=functions+`
varying vec4 kind;
varying vec3 p,n;
uniform float clock;
uniform vec3 skyDir;
uniform highp sampler3D proximity;
vec3 garden(vec2 q){
  float d=F(q*3.);
  float f=F(q*10.+d+clock*.035);
  float h=q.y+.44*(f-.5)+.43*(d-.5)+.066*sin(21.*q.x);
  float leaf=N(q*130.+d+clock*.19);
  vec3 greens=mix(vec3(.10,.28,.21),vec3(.79,.86,.45),smoothstep(.17,.82,f+.42*(leaf-.5)));
  greens=mix(greens,vec3(.81,.90,.79),smoothstep(-.12,.34,h)*.82);
  vec3 sky=mix(vec3(1.,.99,.83),vec3(.68,.87,.89),smoothstep(.1,.44,h));
  return mix(greens,sky,smoothstep(.045,.135,h+.032*(leaf-.5)))+vec3(.22,.16,.075)*exp(-9.*sq(q.x+.14)-12.*sq(q.y-.16));
}
vec3 midnight(vec2 q){
  float w=q.y-.007;
  bool sea=w<0.;
  float s=F(q*vec2(15.,278.)+clock*.35);
  q.y=abs(w);
  if(sea)q+=vec2(.022,.08)*(s-.5);
  vec2 coord=q+vec2(.009*clock,0.);
  float dust=F(coord*6.);
  vec3 c=mix(vec3(.074,.224,.363),vec3(.016,.034,.118),smoothstep(.0,.38,q.y));
  float mist=F(coord*vec2(4.,20.)+dust*2.);
  c+=vec3(.35,.35,.38)*sq(mist)*exp(-14.*q.y);
  c+=vec3(.095,.12,.19)*dust*smoothstep(.36,.69,F(coord*18.));
  vec2 grid=coord*48.;
  float star=N(floor(grid)*2.);
  c+=smoothstep(.92,.99,star)*exp(-48.*sq(length(fract(grid)-.5)))*.69;
  float l=distance(q,vec2(.225,.181));
  c+=vec3(.96,.92,.72)*(1.-smoothstep(.046,.049,l))+.37*vec3(.65,.86,1.)*exp(-l*10.);
  // The other carriage passes in the distance, its windows reflected below.
  float u=q.x+.117*clock;
  if(q.y<.052&&q.y>.004&&abs(mod(u+1.6,3.2)-1.6)<.91){
    float pane=smoothstep(.13,.18,fract(25.*u))*(1.-smoothstep(.78,.86,fract(25.*u)));
    float lamp=pane*smoothstep(.013,.019,q.y)*(1.-smoothstep(.033,.039,q.y));
    c=mix(c*.22,vec3(1.,.73,.36),lamp*(.52+.6*N(vec2(floor(u*25.),.3))));
    c+=.55*exp(-sq((q.y-.048)/.0025));
  }
  if(sea)c=c*vec3(.63,.79,.96)*(.42+s)+smoothstep(.7,.88,s)*.17;
  return c;
}
void main(){
  if(cameraPosition.y<-.5&&p.y<-.308)discard;
  vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 albedo=kind.rgb;
  float id=floor(kind.a+.5);
  vec3 eye=normalize(cameraPosition-p);
  vec2 q=abs(m.y)>.73?p.xz:(abs(m.x)>.73?p.zy:p.xy);
  float grainy=N(q*510.)-.5;
  float g=F(q*11.);
  float ao=1.-.39*exp(-max(0.,.499-abs(p.x))*20.)-.21*exp(-max(0.,p.z+.972)*23.);
  if(abs(m.x)>.73)ao+=.34;
  if(m.z>.73&&p.z<-.93)ao+=.16;
  if(id==1.)albedo*=.75+.37*F(q*vec2(11.,134.)+2.*g)+.2*grainy;
  if(id==2.){
    float wet=p.y+.073+.026*(F(q*28.)-.5)+.003*grainy;
    albedo*=.76+g*.38+.127*grainy;
    albedo=mix(albedo,vec3(.202,.42,.393)*(.6+g),1.-smoothstep(-.006,.002,wet));
    albedo*=1.-.41*exp(-abs(wet)*120.)-.31*smoothstep(.7,.85,F(q*32.)+.17*grainy);
  }
  if(id==7.)albedo*=.96+.15*grainy+.27*pow(1.-abs(dot(m,eye)),2.);
  vec3 c;
  // Cool reflected sky from the opening, fixed in exterior space.
  vec3 outside=vec3(.60,.81,.83)*(.55+.45*max(0.,dot(m,skyDir)))*exp(1.9*p.z);
  #ifdef REVIEW
    vec3 l=vec3(-.056,.002,-.378)-p;
    float k=length(l);
    float glow=(.48+.52*dot(m,normalize(l)))*.82/(1.+18.*k*k);
    vec3 beacon=vec3(.26,.22,-.44)-p;
    float red=1./(.7+33.*dot(beacon,beacon));
    float bars=.28+.72*smoothstep(.24,.34,fract(17.*(p.y-.45*p.z)));
    c=albedo*(vec3(.07,.11,.16)+vec3(.29,.55,.65)*bars*max(0.,dot(m,normalize(vec3(-.5,.45,-.96))))+vec3(.27,1.47,.88)*glow+red*vec3(1.07,.135,.035))*ao;
    if(id==8.){
      vec2 cell=vec2(p.x*29.,p.y*31.);
      float f=F(p.xy*5.);
      float level=.11+.24*N(vec2(floor(cell.x),.9));
      c=mix(vec3(.03,.14,.158),vec3(.19,.39,.45),f);
      if(p.y<level){
        c*=.32;
        if(N(floor(cell))>.71&&fract(cell.y)<.43&&fract(cell.x)<.63)
          c+=mix(vec3(.3,.75,.72),vec3(1.,.55,.22),N(floor(cell)+12.));
      }
      c+=.116*pow(N(floor(vec2(p.x*215.,p.y*1.9+clock))),8.);
    }
    if(id==9.){
      vec2 pos=(p.xy-vec2(-.056,.002))/vec2(.267,.166);
      float r=length(pos*vec2(1.4,1.));
      float signal=exp(-sq((pos.y-.033*sin(29.*pos.x+clock)-.17*exp(-sq((pos.x+.17)*16.))*sin(pos.x*97.-clock*3.))/.013));
      float grid=step(.93,max(fract(pos.x*14.),fract(pos.y*9.)));
      c=vec3(.20,1.,.67)*(.28+.05*sin(417.*pos.y)+grid*.095+signal+.45*step(.28,pos.y)*step(.34,abs(pos.x))*step(.67,fract(49.*pos.x)))*(1.25-.68*r);
    }
    if(id==10.){
      c=mix(vec3(.71,.022,.008),vec3(1.3,.58,.13),pow(abs(m.z),4.)*(.45+.39*cos(8.*m.x+clock*3.)));
      c+=.28*pow(abs(m.y),6.);
    }
    if(id==11.)c*=1.-.43*step(.68,fract(144.*p.z))*step(.29,N(vec2(floor(144.*p.z),0.)));
    c+=vec3(.12,.84,.48)*.21*exp(-8.*length(cross(eye,l)));
    c+=vec3(1.,.12,.006)*.52*exp(-16.*length(cross(eye,beacon)));
  #elif defined(SHOP)
    vec3 v=normalize(vec3(-.51,.72,-.7));
    float shaft=1.-smoothstep(.21,.25,length(p.zy-vec2(-.51,.18)+vec2(-.7,.72)*(.5+p.x)));
    float d=.27+.63*max(0.,dot(m,v))+.31*shaft;
    c=albedo*(vec3(.32,.39,.43)+vec3(1.03,.73,.38)*d)*ao;
    if(id==5.||id==12.||id==13.){
      float shine=abs(dot(normalize(eye+v),m));
      c=albedo*(.48+.29*m.y+.18*m.x+1.08*pow(abs(m.y),9.)+.49*pow(abs(m.z),5.)+.07*grainy);
      c+=pow(shine,21.)*.94+pow(1.-abs(dot(eye,m)),4.)*.43;
    }
    if(id==14.)c=mix(vec3(.99,.91,.64),vec3(.38,.73,.81),smoothstep(-.14,.41,p.y))+.27*F(q*5.);
    if(id==15.)c+=.39*step(.94,max(fract(37.*q.x),fract(37.*q.y)))+.48*(1.-smoothstep(.001,.004,abs(length(q-vec2(-.23,-.38))-.061)));
    if(id==16.)c=vec3(1.,.95,.67);
    c*=1.-.59*smoothstep(.242,.49,-p.y)*exp(-2.7*sq(p.x)-3.2*sq(p.z+.5));
    c+=vec3(.96,.62,.19)*.34*exp(-5.*length(p-vec3(-.44,.3,-.52)));
  #elif defined(NIGHT)
    vec3 light=vec3(-.116,-.005,-.51)-p;
    float dist=length(light);
    float diffuse=max(0.,dot(m,normalize(light)));
    float warm=(.18+.82*diffuse)/(.57+13.*dist*dist);
    warm*=1.-.72*smoothstep(.18,.34,-p.y);
    float blue=(.25+.75*max(0.,dot(m,normalize(vec3(0.,.19,-.92)-p))))*exp(-1.38*(p.z+1.));
    c=albedo*(vec3(.19,.23,.34)+vec3(.31,.58,1.)*blue+vec3(1.7,1.01,.47)*warm)*ao;
    float shine=abs(dot(normalize(eye+normalize(light)),m));
    c+=vec3(1.,.76,.44)*warm*pow(shine,39.)*(id==5.?1.8:.17);
    if(id==5.)c+=vec3(.61,.43,.24)*pow(1.-abs(dot(eye,m)),3.);
    if(id==6.)c=vec3(1.26,.81,.37)*(.91+.06*sin(atan(p.z+.51,p.x+.116)*32.))+.16*exp(-sq(p.y/.041));
    if(p.y<-.485)c*=1.-.78*exp(-13.*sq(p.x)-14.*sq(p.z+.54));
    if(id==8.)c=midnight(p.xy);
    c+=vec3(1.,.54,.17)*.35*exp(-13.*length(cross(eye,light)));
  #else
    vec3 sun=normalize(vec3(-.71,.53,-1.));
    vec2 a=p.xy+sun.xy*(p.z+.94);
    vec2 edge=abs(a-vec2(-.025,.141))-vec2(.35,.258);
    float beam=1.-smoothstep(-.019,.019,max(edge.x,edge.y));
    beam*=smoothstep(.001,.023,abs(a.x+.025))*smoothstep(.0,.02,abs(a.y-.267));
    float diffuse=max(0.,dot(m,sun));
    float sky=.29+.24*max(0.,m.y)+.31*max(0.,-m.z)+.12*g;
    c=albedo*(mix(vec3(.19,.295,.30),vec3(.99,.96,.82),sky)+beam*(.27+diffuse)*vec3(.96,.78,.49))*ao;
    if(id==4.) c=albedo*(.52+.32*m.y+.35*g+.38*beam);
    if(id==3.) c=albedo*(.64+.27*abs(dot(m,sun))+.11*g+.009*grainy);
    if(id==8.) c=garden(p.xy);
    c+=vec3(1.,.96,.74)*.143*exp(-1.8*length(p.xy-vec2(-.19,.23)))*smoothstep(.0,.9,-p.z);
    c*=1.-.24*smoothstep(.21,.315,-p.y);
  #endif
  if(id!=8.&&id!=9.&&id!=14.)c+=outside*albedo*.27;
  if(id!=6.&&id!=8.&&id!=9.&&id!=10.&&id!=14.&&id!=16.){
    vec3 t=p+vec3(.5,.5,1.);
    float contact=texture(proximity,t+m*.032).r;
    float soft=texture(proximity,t+m*.071).g;
    c*=clamp(1.04-.50*max(0.,contact-.10)-.38*max(0.,soft-.11),.42,1.);
  }
  float rim=min(.5-max(abs(p.x),abs(p.y)),.5);
  c*=1.-.52*exp(-max(0.,rim)*45.-abs(p.z)*12.);
  gl_FragColor=vec4(pow(max(c,vec3(.0)),vec3(2.2)),1.);
}`

export function world(index){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera()
  const target=new T.WebGLRenderTarget(384,384,{samples:4,colorSpace:T.SRGBColorSpace})
  const mirror=new T.WebGLRenderTarget(384,384)
  const uniforms={proximity:{value:null},skyDir:{value:V()},clock:{value:0},grain:{value:noise},resolution:{value:384}}
  const material=new T.ShaderMaterial({defines:[{}, {NIGHT:1}, {REVIEW:1}, {SHOP:1}][index],uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const batch=[]
  function add(g,x,y,z,col,id,rot){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    if(rot)g.applyQuaternion(rot)
    g.translate(x,y,z)
    const c=new T.Color(col).convertLinearToSRGB(),a=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<a.length;i+=4){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;a[i+3]=state[id]||0}
    g.setAttribute('dye',new T.BufferAttribute(a,4))
    batch.push(g)
  }
  function finish(){
    if(batch.some(g=>g.attributes.position.array.some(v=>!Number.isFinite(v))))throw Error("Invalid geometry")
    const mesh=new T.Mesh(mergeGeometries(batch),material)
    if(!uniforms.proximity.value)uniforms.proximity.value=bake(mesh.geometry)
    batch.length=0;scene.add(mesh);return mesh
  }
  const box=(x,y,z,w,h,d,col,id,r=0)=>add(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),x,y,z,col,id)
  function rod(a,b,r,col,id,r2=r){
    const start=V(...a),end=V(...b),delta=end.clone().sub(start)
    const rotation=new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize())
    add(new T.CylinderGeometry(r2,r,delta.length(),32),...start.lerp(end,.5).toArray(),col,id,rotation)
  }
  function curve(points,r,col,id){
    const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
    add(new T.TubeGeometry(path,points.length*4,r,7,false),0,0,0,col,id)
  }
  const cyl=(x,y,z,r,h,col,id,r2=r)=>rod([x,y-h/2,z],[x,y+h/2,z],r,col,id,r2)
  let memory,water
  const wood='#844c33',walnut='#723626',brass='#e9b46e',cream='#fff6d9'
  if(index>=2){
    const draw=index===2?review:workshop
    draw({box,add,cyl,curve,rod,pi,cream,wood,brass,walnut})
    finish()
  }else if(!index){
    const wall='#e9d8ac',trim='#46685b'
    box(0,.51,-.5,1,.02,1,wall,'plaster')
    for(const s of [-1,1]){
      box(s*.51,0,-.5,.02,1,1,wall,'plaster')
      box(s*.429,0,-.96,.19,1,.045,wall,'plaster')
      box(s*.49,.44,-.5,.04,.045,1,trim,'wood')
      box(s*.49,-.078,-.5,.032,.021,1,trim,'wood')
      for(const z of [-.85,-.38,-.04])box(s*.483,.16,z,.036,.6,.034,trim,'wood')
    }
    box(0,.452,-.96,.7,.108,.045,wall,'plaster')
    box(0,-.307,-.96,.7,.422,.045,wall,'plaster')
    box(0,.06,-1.47,3.4,2,.01,cream,'glass')
    for(const z of [-.06,-.52,-.9])box(0,.466,z,1,.066,.052,'#574738','wood')
    for(let i=-3;i<=3;i++){
      const x=i*.117-.012
      box(x,.142,-.928,i%3?.009:.023,.539,.043,trim,'wood')
      box(x-.004,.14,-.902,.004,.534,.008,cream)
    }
    for(const y of [-.113,.27,.404]){
      box(-.012,y,-.915,.742,.021,.054,trim,'wood')
      box(-.012,y+.007,-.891,.748,.005,.019,cream)
    }
    box(-.012,-.112,-.88,.765,.022,.107,wood,'wood',.004)
    // Drapery has a cut hem, folds and a soft draft below the curtain rod.
    rod([-.445,.411,-.813],[.439,.411,-.813],.009,wood,'wood')
    for(const s of [-1,1]){
      const cloth=new T.PlaneGeometry(1,1,68,36),p=cloth.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.5,v=.5-p.getY(i),phase=u*27+1.3*v+s
        const billow=Math.sin(v*pi)
        p.setXYZ(i,s*(.419-u*(.15+.05*v)-.04*billow)+.078*billow-.012,.412-v*(.637+.01*Math.sin(phase)+.013*u),-.815+.021*Math.sin(phase)+.096*billow+.06*v*v)
      }
      cloth.computeVertexNormals()
      add(cloth,0,0,0,'#fff9e5','cloth')
      for(let i=0;i<7;i++)cyl(s*(.277+i*.023)-.012,.407,-.814,.005,.035,brass,'metal')
    }
    // A single bentwood chair, partially submerged.
    const x=.174,z=-.365
    for(const s of [-1,1]){
      for(const d of [-1,1])rod([x+.088*s,-.36,z+.083*d],[x+.064*s,-.214,z+.065*d],.007,walnut,'wood',.012)
      curve([[x+.069*s,-.22,z-.059],[x+.071*s,-.101,z-.078],[x+.085*s,.015,z-.064]],.01,walnut,'wood')
    }
    box(x,-.205,z,.181,.026,.173,wood,'wood',.012)
    box(x,-.188,z,.157,.009,.156,'#bd8856','wood',.004)
    curve([[x-.081,.012,z-.064],[x,.025,z-.084],[x+.081,.012,z-.064]],.014,wood,'wood')
    for(let i=-2;i<=2;i++)rod([x+.021*i,-.199,z-.068],[x+.025*i,.013,z-.079],.004,wood,'wood')
    // Vines around the window in two depths.
    let seed=27
    const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
    for(let j=0;j<15;j++){
      const s=j%3?1:-1,pt=[],depth=-.87+rnd()*.39,reach=.12+.65*rnd()
      for(let k=0;k<17;k++){
        const v=k/16
        const x=s*(.472-.014*j+.034*Math.sin(j+v*5)-.044*Math.sin(v*2))
        const y=.49-v*reach,z=depth+.043*Math.cos(5*v+j)
        pt.push([x,y,z])
        const size=.008+rnd()*.015
        const leaf=new T.SphereGeometry(1,6,4).scale(size,.002,size*1.67)
        leaf.rotateZ(rnd()*1.4-.7);leaf.rotateX(rnd()*1.6-.3);leaf.rotateY(6*rnd())
        add(leaf,x+(k%2?1:-1)*size,y,z,['#557832','#abb834','#88af3a','#345f31'][Math.floor(4*rnd())],'leaf')
      }
      curve(pt,.002,'#545130','wood')
    }
    finish()
    // Only the reflected view contains this writing desk and its red books.
    box(-.149,-.14,-.65,.338,.026,.205,'#bb6031','wood',.007)
    box(-.149,-.174,-.65,.304,.05,.171,walnut,'wood')
    for(const s of [-1,1]){
      cyl(-.15+.065*s,-.175,-.554,.009,.012,brass,'metal')
      for(const d of [-1,1])cyl(-.149+.135*s,-.269,-.65+.072*d,.009,.166,wood,'wood',.015)
    }
    for(let i=0;i<3;i++)box(-.198+i*.007,-.115+.022*i,-.627,.13,.019,.092,i===1?cream:'#c93e15')
    memory=finish()
    water=new T.Mesh(new T.PlaneGeometry(1,1.6).rotateX(-pi/2),new T.ShaderMaterial({
      uniforms:{...uniforms,reflection:{value:mirror.texture}},
      vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:functions+`
        uniform sampler2D reflection;
        uniform float clock,resolution;
        varying vec3 p;
        void main(){
          vec2 u=gl_FragCoord.xy/resolution;
          float d=F(p.xz*vec2(13.,42.)+.35*clock);
          float f=F(p.xz*vec2(28.,90.)-.36*clock);
          vec2 off=vec2(d-.5,f-.5)*vec2(.018,.044);
          vec3 r=texture2D(reflection,vec2(u.x,1.-u.y)+off).rgb;
          vec3 c=mix(vec3(.018,.104,.091)*(.53+d),r,.74);
          float shimmer=smoothstep(.7,.95,f)*(.17+.6*r.g);
          c+=vec3(.94,.99,.8)*shimmer;
          gl_FragColor=vec4(c,1.);
        }`
    }))
    water.position.set(0,-.308,-.17);scene.add(water)
  }else{
    const teal='#367777',velvet='#ab4630'
    box(0,-.51,-.5,1,.02,1,walnut,'wood')
    box(0,.51,-.5,1,.02,1,'#c7b098','wood')
    for(const s of [-1,1]){
      box(.51*s,0,-.5,.02,1,1,wood,'wood')
      box(.477*s,0,-.963,.098,1,.032,walnut,'wood')
      for(let j=0;j<9;j++)box(.491*s,.23,-.05-j*.108,.018,.52,.099,walnut,'wood',.008)
    }
    box(0,.41,-.96,1,.20,.06,walnut,'wood')
    box(0,-.31,-.96,1,.434,.06,walnut,'wood')
    box(0,.035,-1.36,2.8,2,.005,cream,'glass')
    // Continuous radiused mouldings, nested in the window rebate.
    for(let j=0;j<4;j++){
      const x=.407+j*.015,y=.19+j*.013,z=-.913+j*.01
      const path=new T.Shape()
      const r=.048
      path.moveTo(-x+r,-y);path.lineTo(x-r,-y);path.quadraticCurveTo(x,-y,x,-y+r)
      path.lineTo(x,y-r);path.quadraticCurveTo(x,y,x-r,y);path.lineTo(-x+r,y)
      path.quadraticCurveTo(-x,y,-x,y-r);path.lineTo(-x,-y+r);path.quadraticCurveTo(-x,-y,-x+r,-y)
      const pts=path.getSpacedPoints(100).map(a=>V(a.x,a.y+.11,z))
      add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),144,j===2?.006:.013,9,false),0,0,0,j===2?brass:j===1?wood:'#362027',j===2?'metal':'wood')
    }
    box(0,-.142,-.87,.98,.032,.12,wood,'wood',.009)
    for(const z of [-.055,-.434,-.85]){
      curve([[-.487,.225,z],[-.465,.38,z],[-.32,.47,z],[0,.489,z],[.32,.47,z],[.465,.38,z],[.487,.225,z]],.021,walnut,'wood')
    }
    for(const s of [-1,1]){
      // Channel upholstery and piping on the two facing banquettes.
      box(s*.34,-.392,-.464,.32,.201,.836,walnut,'wood',.018)
      box(s*.338,-.262,-.455,.321,.102,.833,teal,'velvet',.041)
      box(s*.438,-.045,-.451,.106,.466,.841,teal,'velvet',.047)
      for(let j=0;j<8;j++){
        box(s*.395,-.032,-.103-j*.101,.081,.372,.105,velvet,'velvet',.04)
        box(s*.35,.054,-.103-j*.101,.012,.013,.013,brass,'metal',.005)
      }
      rod([s*.38,.181,-.04],[s*.38,.181,-.865],.009,brass,'metal')
      rod([s*.178,-.26,-.079],[s*.178,-.26,-.832],.005,'#d9ad6b','metal')
      box(.4*s,.298,-.476,.2,.02,.792,wood,'wood',.008)
      for(let j=0;j<2;j++)rod([s*.303,.306+.049*j,-.071],[s*.303,.306+.049*j,-.879],.006,brass,'metal')
      for(let j=0;j<7;j++)cyl(.303*s,.329,-.08-j*.13,.004,.064,brass,'metal')
      box(.385*s,.365,-.45,.124,.102,.344,s===1?'#b26c42':teal,'wood',.015)
      for(let j of [-1,1])box(.319*s,.364,-.45+j*.105,.013,.101,.017,brass,'metal')
    }
    // A reading lamp, one cup and an open journal.
    box(0,-.151,-.534,.438,.033,.447,wood,'wood',.013)
    box(0,-.158,-.535,.441,.006,.449,brass,'metal',.003)
    cyl(0,-.33,-.54,.038,.33,brass,'metal')
    cyl(0,-.472,-.54,.124,.034,brass,'metal',.074)
    const lamp=(y,r,h,c,id,r2)=>cyl(-.116,y,-.51,r,h,c,id,r2)
    lamp(-.126,.052,.018,brass,'metal',.042)
    lamp(-.069,.009,.12,brass,'metal')
    lamp(.011,.081,.103,cream,'lamp',.049)
    lamp(.064,.05,.006,brass,'metal');lamp(-.041,.082,.006,brass,'metal')
    lamp(.069,.009,.024,brass,'metal')
    cyl(.112,-.13,-.424,.057,.009,cream)
    cyl(.112,-.103,-.424,.026,.049,cream,'',.037)
    cyl(.112,-.0784,-.424,.032,.002,'#582815')
    add(new T.TorusGeometry(.016,.004,8,24),.151,-.102,-.424,cream)
    for(const s of [-1,1])box(.066+.052*s,-.127,-.599,.101,.012,.133,cream,'',.005)
    finish()
  }
  function render(renderer,eye,time,size,angle){
    uniforms.skyDir.value.set(-.55,.7,.6).applyAxisAngle(V(0,1,0),-angle).normalize()
    uniforms.clock.value=time;uniforms.resolution.value=size
    if(target.width!==size){target.setSize(size,size);if(water)mirror.setSize(size,size)}
    function pass(y,buffer){
      const k=.02/eye.z
      lens.position.set(eye.x,y,eye.z)
      lens.projectionMatrix.makePerspective((-.5-eye.x)*k,(.5-eye.x)*k,.5*k,-.5*k,.02,20)
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
      renderer.setRenderTarget(buffer);renderer.render(scene,lens)
    }
    if(water){
      water.visible=false;memory.visible=true;pass(2*water.position.y,mirror)
      water.visible=true;memory.visible=false
    }
    pass(0,target)
  }
  return {render,map:target.texture}
}
