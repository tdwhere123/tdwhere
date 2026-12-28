import {functions} from '../after-rain/tide.js'
export const garden=functions+`
varying vec3 p;
uniform sampler2D forest,dayForest;
uniform float dusk,time;
void main(){
 vec3 v=normalize(p-cameraPosition);
 // Angular mapping preserves the canopy when the reflection looks steeply up.
 vec2 q=.5+atan(v.xy/max(-v.z,.001))*vec2(.335,.35);
 q.x+=.0005*sin(1.15*time+q.y*84.);
 vec3 b=mix(texture2D(dayForest,q).rgb,texture2D(forest,q).rgb,dusk);
 gl_FragColor=vec4(b,1.);
}`
export const painting=functions+`
varying vec3 p;
uniform sampler2D work,other;
uniform float change,time,dry;
uniform vec4 stroke;
uniform vec2 horizon;
vec3 oils(sampler2D art,vec2 uv,float y){
 float water=1.-smoothstep(y-.06,y+.018,uv.y);
 float t=time;
 vec2 q=uv;
 // The horizon passes slowly. Reflected strokes travel faster as they approach the train.
 float cloud=smoothstep(y+.1,y+.4,uv.y);
 q.x+=.061*sin(t*.293)+.028*sin(.41*t)*water+.021*sin(.37*t)*cloud;
 q.x+=.011*sin(11.*q.y+1.31*t)*water;
 float a=F(q*vec2(28.,139.)-vec2(t*1.96,.58*t));
 float swell=sin(q.y*59.+t*2.1+.21*q.x)*.0021;
 q.y+=water*(swell+.021*(a-.5))+.004*sin(q.x*13.+t*.74);
 q.x+=(.007+.022*water)*(F(q*vec2(27.,51.)+t*.81)-.5);
 vec2 b=(p.xy-stroke.xy)/vec2(4.13,2.61);
 float f=exp(-dot(b*vec2(1.52,1.),b*vec2(1.52,1.))*105.)*stroke.w;
 q+=f*vec2(.046,.019)*sin(length(b)*47.-(t-stroke.z)*3.);
 vec3 ink=texture2D(art,mix(q,uv,dry)).rgb;
 float lum=dot(ink,vec3(.4,.45,.15));
 ink*=1.+(1.-dry)*water*.16*sin(uv.y*142.+t*2.+a*3.);
 ink+=(1.-dry)*water*smoothstep(.644,.84,a)*(.22+lum)*vec3(.54,.38,.19);
 return ink;
}
void main(){
 vec2 q=(p.xy-vec2(0.,1.39))/vec2(4.13,2.61)+.5;
 q.x+=cameraPosition.x*.285;
 float dx=q.x-.5;
 q.x=.5+sign(dx)*(.32*min(1.,abs(dx)/.32)+.147*tanh(max(0.,abs(dx)-.32)/.147));
 // As the camera clears the luggage racks, project onto the actual pane.
 // Sampling the distant card alone would pull its borders across the window.
 vec3 ray=p-cameraPosition;
 vec2 pane=cameraPosition.xy+ray.xy*((-1.108-cameraPosition.z)/ray.z);
 vec2 painted=(pane-vec2(0.,1.354))/vec2(2.30,mix(1.55,2.30*1206./1600.,dry))+.5;
 q=mix(q,painted,1.-smoothstep(.85,2.54,cameraPosition.z));
 vec3 a=oils(work,q,horizon.x);
 if(change>0.)a=mix(a,oils(other,q,horizon.y),change);
 float vignette=1.-.19*smoothstep(.25,.85,length(q-.5));
 gl_FragColor=vec4(mix(a*1.025*vignette+.003,a,dry),1.);
}`
export const pool=functions+`
uniform sampler2D reflection;
uniform float time,dusk;
uniform vec2 dimension;
varying vec3 p;
float circle(vec2 q,float t,float offset){
 float age=mod(.185*t+offset,1.);
 float r=length(q);
 return sin(123.*(r-.60*age))*exp(-sq((r-.6*age)/.065))*sin(age*3.14159);
}
float wave(vec2 q){
 vec2 d=vec2(.55*time,.15*time);
 float f=F(q*vec2(4.,12.)+d)+.47*F(q*vec2(17.,68.)-d);
 return .68*f+.37*(circle(q-vec2(.46,.67),time,.12)+circle(q-vec2(-.86,1.17),time,.33)+circle(q-vec2(.66,.65),time,.74));
}
void main(){
 vec2 q=p.xz;
 float a=wave(q);
 vec2 grad=vec2(wave(q+vec2(.006,0.)),wave(q+vec2(0.,.004)))-a;
 vec2 uv=gl_FragCoord.xy/dimension;
 float dist=smoothstep(-.52,1.85,q.y);
 vec2 ripple=grad*vec2(.026,.097)+vec2(.003,.015)*(a-.59);
 vec2 w=vec2(uv.x,1.-uv.y)+ripple*(.51+dist*.86);
 vec3 c=texture2D(reflection,clamp(w,.002,.998)).rgb;
 float edge=pow(1.-abs(normalize(cameraPosition-p).y),3.);
 vec3 streak=texture2D(reflection,clamp(w+vec2(.0,.005)*dist,.002,.998)).rgb;
 c=mix(c,streak,.29*dist);
 float nearWall=smoothstep(1.22,1.72,abs(p.x));
 vec3 base=mix(vec3(.009,.043,.036),vec3(.002,.005,.008),dusk);
 c=base+c*(.47+.42*edge)*vec3(.81,.92,1.02);
 c*=1.-.5*nearWall;
 c*=1.-.25*exp(-sq(length((p.xz-vec2(.50,.41))*vec2(2.,3.))));
 // The glow surrounds the virtual lamp only in the water.
 vec3 lamp=vec3(-.066,.324-.95,-.535);
 vec3 ray=normalize(p-cameraPosition);
 float off=length(cross(ray,lamp-cameraPosition));
 c+=vec3(.31,.129,.044)*dusk*exp(-sq(off/.19));
 c+=vec3(.45,.246,.141)*dusk*exp(-sq(off/.105))*(1.1+4.*grad.y);
 c+=smoothstep(.13,.24,grad.y)*vec3(.045,.07,.075);
 gl_FragColor=vec4(c,1.);
}`
