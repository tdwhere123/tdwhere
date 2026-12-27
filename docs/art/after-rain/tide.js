import * as T from 'three'

// Shared, repeatable noise for surface normals, plaster and distant vegetation.
let state=541
const bytes=Uint8Array.from({length:256**2},()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state>>>24
})
export const noise=new T.DataTexture(bytes,256,256,T.RedFormat)
noise.magFilter=noise.minFilter=T.LinearFilter
noise.wrapS=noise.wrapT=T.RepeatWrapping
noise.needsUpdate=true
export const functions=`
uniform sampler2D grain;
float N(vec2 u){return texture2D(grain,(u+.5)/256.).r;}
float F(vec2 u){return .53*N(u)+.26*N(2.11*u+19.)+.14*N(u*4.29)+.07*N(u*8.91);}
float sq(float a){return a*a;}
`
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
    float wave(vec2 q,float t){
      float d=F(q*vec2(1.3,.58)+t*.2);
      vec2 s=q*vec2(3.7,11.)+vec2(d,d*.6);
      return .62*F(s+vec2(t*.42,t*.29))+.26*F(s*vec2(2.6,3.5)+vec2(-t,t))+.12*N(s*vec2(6.,10.)+t*1.5);
    }
    void main(){
      vec2 q=(v-.5)*vec2(ratio,1.);
      float t=.27*clock;
      float d=F(q*3.+vec2(t*.07,0.));
      vec2 p=q*vec2(.87,1.84)+.022*d;
      float a=wave(p,t);
      float r=wave(p+vec2(.0019,.0048),t)-a;
      vec3 c=mix(vec3(.39,.686,.71),vec3(.865,.938,.917),clamp(.39+q.y*.79-q.x*.30+(d-.5)*.48+(a-.5)*.23,0.,1.));
      c+=vec3(.025,.046,.026)*(1.-smoothstep(.0,.53,abs(q.y+.09)));
      float sun=exp(-2.*sq(q.x+.39+.22*d)-1.5*sq(q.y-.15));
      c+= (.19+.45*sun)*r+.06*sun;
      c+=smoothstep(.041,.121,r)*(.056+.34*sun)*smoothstep(.43,.62,a);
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
          c=mix(c,sqrt(reflected)*vec3(.92,1.,1.),strength*.31*spot.z);
        }
        float yaw=angle+float(i)*1.570796;
        float weight=max(0.,cos(yaw));
        vec2 delta=b/size-vec2(.45*sin(yaw),-.60);
        float radius=.12+.31*weight;
        c-=weight*exp(-sq(delta.x/radius)-sq(delta.y/.21))*.125*spot.z;
        float sheen=exp(-sq(delta.x/(radius*.77))-sq((delta.y+.094)/.35));
        c+=weight*sheen*spot.z*tint[i]*(.093+1.46*max(0.,r));
      }
      for(int i=0;i<20;i++){
        vec3 h=hits[i];
        if(h.z<0.||h.z>2.6)continue;
        vec2 u=(v-h.xy)*vec2(ratio,2.25);
        float x=length(u)+.013*(a-.5);
        float w=x-.078*sqrt(h.z);
        float m=sin(523.*w)*exp(-sq((w+.006)/.017));
        c+=m*smoothstep(0.,.18,h.z)*(1.-smoothstep(.2,2.6,h.z))*(.041+.062*(u.y+.34*u.x)/max(x,.002));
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
      // Sparse rain punctuates otherwise still areas. A still frame for reduced motion.
      const drops=[[.21,.57,.58],[.804,.698,1.34],[.535,.188,2.4],[.869,.31,4.15]]
      drops.forEach(([px,py,offset],i)=>{
        const age=time+offset,k=Math.floor(age/5.2)
        hits[16+i].set(px+.062*Math.sin(k*1.73),py+.05*Math.sin(k*3.46),age%5.2)
      })
      birth.forEach((t,i)=>hits[12+i].z=now-t)
    }
  }
}
