import * as T from 'three'
import {noise,functions} from '../after-rain/tide.js'
export function surface(scene,rooms,rig){
  const hits=Array.from({length:20},()=>new T.Vector3(0,0,-1))
  const uniforms={wood:{value:rig.reflection},waterLine:{value:rig.waterLine},blend:{value:new T.Vector4()},grain:{value:noise},clock:{value:0},ratio:{value:1},hits:{value:hits},spot:{value:new T.Vector3()},size:{value:0},angle:{value:0}}
  const bounds=Array.from({length:4},()=>new T.Vector4())
  uniforms.bounds={value:bounds}
  uniforms.windows={value:rooms.map(x=>x.map)}
  const ocean=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:functions+`
    varying vec2 v;
    uniform vec3 hits[20],spot;
    uniform vec4 bounds[4];
    uniform sampler2D windows[4];
    vec3 light(int i,vec2 uv){
      if(i==0)return texture2D(windows[0],uv).rgb;
      if(i==1)return texture2D(windows[1],uv).rgb;
      if(i==2)return texture2D(windows[2],uv).rgb;
      return texture2D(windows[3],uv).rgb;
    }
    uniform sampler2D wood;
    uniform vec3 waterLine;
    uniform vec4 blend;
    uniform float ratio,clock,size,angle;
    void main(){
      vec2 q=(v-.5)*vec2(ratio,1.);
      float t=.15*clock;
      float d=F(q*1.38+vec2(.03*t,0.));
      float a=F(q*vec2(3.1,5.3)+vec2(.14*t,.11*t)+.37*d);
      float night=blend.x;
      float body=blend.y;
      vec2 b=q-spot.xy;
      float sun=exp(-1.48*sq(q.x+.41)-2.4*sq(q.y-.28));
      vec3 day=mix(vec3(.42,.565,.56),vec3(.80,.852,.793),clamp(.4+.7*q.y-.18*q.x+.22*(d-.5),0.,1.));
      day+=sun*vec3(.117,.09,.069)+vec3(.061,.057,.049)*(a-.5);
      vec3 blue=vec3(.016,.039,.090)+vec3(.018,.042,.074)*sun;
      float air=exp(-sq((b.x-.12)/.56)-sq((b.y+.035)/.42));
      blue+=vec3(.040,.087,.131)*air*(.64+.43*d+.31*(a-.5));
      vec3 c=mix(day,blue,night);
      float line=.5*waterLine.y;
      vec2 m=vec2(q.x,q.y-line)/size;
      float under=exp(-sq((m.x-.28)/1.43)-sq((m.y-.10)/.27));
      c*=1.-(.21+.26*night)*body*under;
      float hit=0.;
      for(int i=0;i<16;i++){
        vec3 h=hits[i];
        if(h.z<0.||h.z>2.6)continue;
        vec2 u=(v-h.xy)*vec2(ratio,2.25);
        float x=length(u)+.009*(a-.5);
        float w=x-.078*sqrt(h.z);
        hit+=sin(368.*w)*exp(-sq((w+.006)/.017))*smoothstep(0.,.18,h.z)*(1.-smoothstep(.2,2.6,h.z))*(.46+.47*(u.y+.34*u.x)/max(x,.002));
      }
      float swell=F(q*vec2(12.,65.)+vec2(.4*t,-.58*t)+d*.57)-.5;
      float detail=F(q*vec2(29.,216.)+vec2(-.74*t,.34*t)+swell)-.5;
      vec2 warp=vec2(.026*swell+.012*detail,.038*swell+.019*detail+.012*hit);
      vec3 tint[4]=vec3[4](mix(vec3(1.,.79,.49),vec3(.44,.69,1.),blend.z),mix(vec3(1.,.52,.22),vec3(.93,.64,.46),blend.w),vec3(.31,.88,.69),vec3(1.,.73,.23));
      for(int i=0;i<4;i++){
        vec4 edge=bounds[i];
        if(edge.z<=edge.x)continue;
        float x=(v.x+warp.x/ratio-edge.x)/(edge.z-edge.x);
        float y=(mix(edge.y,edge.w,x)-v.y+warp.y)/size;
        float yaw=angle+float(i)*1.570796;
        float weight=max(0.,cos(yaw));
        vec2 delta=b/size-vec2(.49*sin(yaw),-.54);
        float radius=.13+.31*weight;
        float pool=exp(-sq(delta.x/(radius*1.24))-sq((delta.y+.20)/.5));
        float halo=exp(-sq(delta.x/(radius*1.38))-sq((delta.y-.39)/.68));
        c+=weight*tint[i]*body*(.058+.08*night)*(pool*(.94+.40*swell)+.32*halo);
        if(x>0.&&x<1.&&y>0.&&y<1.&&body>.0){
          vec2 uv=vec2(x,1.12*y-.045);
          vec3 lightColor=.53*light(i,uv)+.235*(light(i,uv+.027)+light(i,uv-.027));
          float f=smoothstep(.055,.27,y)*(1.-smoothstep(.34,.89,y))*smoothstep(0.,.16,min(x,1.-x));
          c=mix(c,sqrt(lightColor)*vec3(.84,.93,1.),body*f*(.26+night*.17));
        }
      }
      if(body>0.&&m.y<.23){
${rig.reflectionShader ?? `        float z=q.y-line;
        vec2 st=vec2(v.x+warp.x/ratio,.5-line-z*1.68-warp.y);
        vec4 o=texture2D(wood,clamp(st,.002,.998));
        float f=body*(1.-smoothstep(.04,.63,-m.y))*smoothstep(-.21,.04,-m.y);
        c=mix(c,vec3(.016,.038,.071),o.a*f*.75);
        c+=f*sqrt(max(vec3(0.),o.rgb))*vec3(.39,.49,.64);
`}
      }
      c+=hit*vec3(.076,.101,.125)+(N(gl_FragCoord.xy)-.5)*.006;
      gl_FragColor=vec4(c,1.);
    }`
  }))
  ocean.frustumCulled=false;ocean.renderOrder=-10;scene.add(ocean)
  let tap=0,now=0
  const birth=[-10,-10,-10,-10]
  return {
    project(faces,camera){
      camera.updateMatrixWorld()
      faces.forEach((face,i)=>{
        const edge=bounds[i]
        if(!face.visible){edge.set(0,0,0,0);return}
        face.updateMatrixWorld()
        const at=x=>new T.Vector3(x,-.5,0).applyMatrix4(face.matrixWorld).project(camera).multiplyScalar(.5).addScalar(.5)
        const l=at(-.5),r=at(.5)
        edge.set(l.x,l.y,r.x,r.y)
      })
    },
    impacts(points){
      for(let i=0;i<12;i++)points[i]?hits[i].copy(points[i]):hits[i].z=-1
    },
    ripple(x,y){hits[12+tap].set(x,y,0);birth[tap]=now;tap=(tap+1)%4},
    update(time,x,y,fade,angle,size,night,body,dusk,art){
      uniforms.blend.value.set(+night,body,+dusk,+(art===5))
      uniforms.clock.value=now=time
      uniforms.ratio.value=innerWidth/innerHeight
      uniforms.spot.value.set(x,y,fade)
      uniforms.angle.value=angle;uniforms.size.value=size
      birth.forEach((t,i)=>hits[12+i].z=now-t)
    }
  }
}
