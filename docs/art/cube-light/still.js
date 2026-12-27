import * as T from 'three'
import {noise,functions} from '../after-rain/tide.js'
export function surface(scene,rooms){
  const hits=Array.from({length:20},()=>new T.Vector3(0,0,-1))
  const uniforms={grain:{value:noise},clock:{value:0},ratio:{value:1},hits:{value:hits},spot:{value:new T.Vector3()},size:{value:0},angle:{value:0}}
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
    uniform float ratio,clock,size,angle;
    void main(){
      vec2 q=(v-.5)*vec2(ratio,1.);
      float t=.15*clock;
      float d=F(q*1.38+vec2(.03*t,0.));
      float a=F(q*vec2(3.1,5.3)+vec2(.14*t,.11*t)+.37*d);
      float r=(a-.5)*.09;
      // Soft light through the canopy on still, slightly green water.
      float sun=exp(-1.48*sq(q.x+.41)-2.4*sq(q.y-.28));
      vec3 c=mix(vec3(.42,.565,.56),vec3(.80,.852,.793),clamp(.4+.7*q.y-.18*q.x+.22*(d-.5),0.,1.));
      c+=sun*vec3(.117,.09,.069)+vec3(.061,.057,.049)*(a-.5);
      c-=.088*exp(-sq((q.x-.06)/.51)-sq((q.y+.26)/.104))*spot.z;
      vec2 b=(q-spot.xy);
      // Horizontal reflections follow the four rotating aperture normals.
      b.y+=.062*(a-.5);
      vec3 tint[4]=vec3[4](vec3(1.,.94,.62),vec3(.97,.51,.23),vec3(.26,.89,.65),vec3(1.,.73,.23));
      for(int i=0;i<4;i++){
        vec4 edge=bounds[i];
        if(edge.z<=edge.x)continue;
        float x=(v.x+(.024*(a-.5)+.052*r)/ratio-edge.x)/(edge.z-edge.x);
        float y=(mix(edge.y,edge.w,x)-v.y)/size;
        if(x>0.&&x<1.&&y>0.&&y<.7&&spot.z>.0){
          vec2 uv=vec2(x,1.67*y-.056+.38*(a-.5)+r);
          vec3 reflected=.5*light(i,uv)+.25*(light(i,uv+.042)+light(i,uv-.042));
          float strength=(1.-smoothstep(.11,.64,y))*smoothstep(.02,.19,y);
          strength*=smoothstep(0.,.17,min(x,1.-x));
          c=mix(c,sqrt(reflected)*vec3(.92,1.,1.),strength*.245*spot.z);
        }
        float yaw=angle+float(i)*1.570796;
        float weight=max(0.,cos(yaw));
        vec2 delta=b/size-vec2(.45*sin(yaw),-.60);
        float radius=.12+.31*weight;
        c-=weight*exp(-sq(delta.x/radius)-sq(delta.y/.21))*.082*spot.z;
        float sheen=exp(-sq(delta.x/(radius*.77))-sq((delta.y+.094)/.35));
        c+=weight*sheen*spot.z*tint[i]*(.037+.24*max(0.,r));
      }
      for(int i=0;i<20;i++){
        vec3 h=hits[i];
        if(h.z<0.||h.z>2.6)continue;
        vec2 u=(v-h.xy)*vec2(ratio,2.25);
        float x=length(u)+.013*(a-.5);
        float w=x-.078*sqrt(h.z);
        float m=sin(368.*w)*exp(-sq((w+.006)/.017));
        c+=m*smoothstep(0.,.18,h.z)*(1.-smoothstep(.2,2.6,h.z))*(.026+.039*(u.y+.34*u.x)/max(x,.002));
      }
      c+=(N(gl_FragCoord.xy)-.5)*.011;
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
    update(time,x,y,fade,angle,size){
      uniforms.clock.value=now=time
      uniforms.ratio.value=innerWidth/innerHeight
      uniforms.spot.value.set(x,y,fade)
      uniforms.angle.value=angle;uniforms.size.value=size
      birth.forEach((t,i)=>hits[12+i].z=now-t)
    }
  }
}
