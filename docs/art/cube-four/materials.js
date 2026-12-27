import {sampling} from '../cube-blue/projections.js'

export const vertexShader=`
varying vec3 p,n,local;
void main(){
 local=position;
 p=(modelMatrix*vec4(position,1.)).xyz;
 n=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

export const interior=sampling+`
varying vec3 p,n;
uniform vec3 tint;
uniform float time,kind;
uniform bool workshop;
float sq(float x){return x*x;}

// Glass coordinates follow the original 414 mm wide trace on the CRT.
vec3 scope(vec3 base){
 float u=(p.x+.355)/.414;
 float t=fract(.234*time+.57);
 float tail=fract(t-u);
 float shift=.28*sin(time*1.47);
 float y=.008*sin(24.*u+shift)+.003*sin(45.*u+shift)
    +.037*sin(165.*u+shift)*exp(-sq((u-.338)/.088))
    +.039*exp(-sq((u-.578)/.011));
 y*=1.-.953*smoothstep(.657,.68,u);
 float sd=p.y-1.149-y;
 float d=abs(sd);
 float width=.0016+fwidth(sd)*.64;
 float edge=smoothstep(-.008,.0,u)*(1.-smoothstep(1.,1.008,u));
 float beam=exp(-26.*tail);
 float line=1.-smoothstep(width*.32,width*1.33,d);
 float spill=exp(-d*84.);
 return base*(.95+.10*beam)+vec3(.53,1.,.71)*edge*
    ((.46+1.7*beam+.35*exp(-tail*3.))*line+(.14+.36*beam)*spill);
}
void main(){
 vec3 normal=normalize(n);
 float up=max(0.,dot(normal,normalize(vec3(-.4,.8,.48))));
 vec3 fallback=tint*(.54+.56*up);
 // Keep the unlit underside of the desk dark between the slats and feet.
 if(p.y<.8)fallback*=mix(workshop?.17:.034,1.,smoothstep(.36,.8,p.y));
 vec3 lit=relight(fallback,p,1.);
 if(p.z < -5.)lit=tint*(.84+.14*up);
 if(!workshop){
    float pulse=.5+.5*cos(time*2.28);
    if(kind==1.)lit=scope(lit);
    if(kind==2.)lit*=.76+.29*pulse;
    float red=max(0.,lit.r-lit.g*1.34);
    lit.r+=red*.20*(pulse-.5);
    if(kind==3.)lit+=vec3(.02,.14,.07)*exp(-12.*fract(time*.52));
 }else{
    // A faint contact shadow falls onto each upright just behind its turning wheel.
    if(p.z<-.045 && p.z>-.18 && p.y>.88){
     float a=length(p.xy-vec2(-.118,1.164));
     float b=length(p.xy-vec2(.21589,1.30125));
     lit*=1.-.32*max(exp(-sq((a-.204)/.046)),exp(-sq((b-.11)/.036)));
    }
 }
 gl_FragColor=vec4(lit,1.);
}`

export const brass=`
varying vec3 p,n,local;
uniform sampler2D forest;
float hash(vec2 v){
 vec3 h=fract(vec3(v.xyx)*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 return fract((h.x+h.y)*h.z);
}
float patina(vec2 q){
 vec2 i=floor(q),a=fract(q);
 a=a*a*(3.-2.*a);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),
            mix(hash(i+vec2(0.,1.)),hash(i+1.),a.x),a.y);
}
void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-p);
 if(dot(N,V)<0.) N=-N;
 vec3 R=reflect(-V,N);
 vec2 uv=local.xy;
 float r=length(uv);
 float wear=.22+.33*patina(uv*31.)+.23*patina(uv*133.)+.13*patina(uv*270.);
 float groove=sin(945.*r)*.018;
 float glancing=pow(1.-max(0.,dot(N,V)),3.);
 vec3 bronze=mix(vec3(.17,.039,.004),vec3(.75,.288,.055),wear+groove);
 vec3 L=normalize(vec3(-.78,.78,.42));
 vec3 sky=texture2D(forest,clamp(.5+R.xy*vec2(.41,.65),.01,.99),2.3).rgb;
 // A broad reflection from a high side window sweeps across the milled faces.
 float band=(R.y-R.x*.72)*4.8+.32*(p.y-1.23)-.64*p.x;
 float window=.13+.62*smoothstep(-.4,1.15,band);
 float strip=exp(-pow(abs(band-.48),2.)*5.);
 float turned=abs(dot(uv/max(r,.001),normalize(vec2(.37,1.)+R.xy)));
 float burnish=pow(turned,7.)*.21;
 float key=max(0.,dot(N,L));
 float shine=pow(max(0.,dot(R,L)),12.);
 float edge=pow(max(0.,dot(R,normalize(vec3(.71,.6,-.5)))),8.);
 float occlusion=.58+.42*smoothstep(.019,.1,r);
 vec3 c=bronze*(.046+.12*key+window*(.32+sky*.67)+shine*1.47+edge*2.3
    +(strip*.68+burnish)*max(0.,N.z));
 c+=vec3(1.,.72,.38)*(.12*glancing+.14*shine+.05*strip);
 gl_FragColor=vec4(c*occlusion,1.);
}`

export const trees=`
varying vec3 p;
uniform sampler2D forest;
uniform float time;
void main(){
 vec3 v=p-cameraPosition;
 vec2 q=.5+v.xy/(-v.z*vec2(2.4,1.2));
 vec2 a=q-.5;
 q=.5+sign(a)*(min(vec2(.32),abs(a))+.175*tanh(max(vec2(0.),abs(a)-.32)/.175));
 q.x+=.00046*sin(1.1*time+q.y*69.);
 gl_FragColor=vec4(texture2D(forest,q).rgb,1.);
}`
