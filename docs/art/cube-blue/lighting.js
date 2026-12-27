import {sampling} from './projections.js'
import {functions} from '../after-rain/tide.js'
export const vertexShader=`
uniform float time;
uniform int kind;
varying vec3 p,n;
varying vec2 st;
void main(){
 p=position;
 n=normal;
 st=uv;
 if(kind==3){
   float k=clamp((2.74-p.y)*.41,0.,1.);
   p.z+=k*(.048*sin(1.06*time+p.y*2.+p.x)+.016*sin(p.x*9.+1.5*time));
   p.x+=k*k*.037*sin(1.06*time+2.*p.y);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const fragmentShader=functions+`
${sampling}
varying vec3 p,n;
varying vec2 st;
uniform vec3 tint;
uniform sampler2D tex,clothDay,clothNight;
uniform highp sampler3D occ;
uniform int kind;
uniform float opacity,dusk,extent,reflected;
float sat(float x){return clamp(x,0.,1.);}
float oval(vec2 v){return exp(-dot(v,v));}
float gloss(vec3 h, vec3 l, vec3 v,float r){return pow(max(0.,dot(h,normalize(l+v))),r);}
void main(){
 if(reflected>.5&&p.y<.162)discard;
 vec3 v=normalize(cameraPosition-p);
 vec3 h=normalize(n);
 if(dot(h,v)<0.)h=-h;
 vec4 albedo=texture2D(tex,st);
 if(kind==4&&albedo.a<.39)discard;
 vec3 col=tint*albedo.rgb;
 float alpha=opacity;
 vec3 pos=(p+extent*.014*h)/extent+vec3(.5,0.,.5);
 vec2 occlusion=texture(occ,pos).rg;
 float ao=1.-.36*occlusion.x-.36*occlusion.y;
 float edge=pow(1.-sat(dot(v,h)),3.);
 vec3 lit;
#ifdef TRAIN
 vec3 toLight=vec3(-.195,1.013,-.677)-p;
 float d2=dot(toLight,toLight);
 vec3 l=normalize(toLight);
 vec3 sky=normalize(vec3(.2,1.66,-1.44)-p);
 float key=max(dot(h,l),0.);
 float blue=sat(dot(h,sky));
 vec3 amber=vec3(1.,.483,.18);
 vec3 fill=vec3(.27,.48,.94);
 float falloff=.24+.76*smoothstep(.53,.84,p.y);
 float bounce=oval((p.xy-vec2(-.20,1.02))*vec2(1.9,2.2));
 float tungsten=(.032+.36*key)*falloff/(.097+d2);
 float sr=gloss(h,l,v,48.);
 float sr2=gloss(h,sky,v,35.);
 lit=col*(amber*(.31+tungsten+max(0.,-h.y)*.17)+fill*(.075+blue*.46)+vec3(.14,.064,.04))*ao;
 lit+=vec3(.17,.18,.24)*sr2*.18+sr*amber*.105/(.43+d2);
 if(kind==1){
   vec3 r=reflect(-v,h);
   float band=pow(abs(r.x),12.)+.65*pow(abs(r.y),13.);
   float strip=pow(sat(-r.z),7.);
   lit=col*(.16+ao*(.39*key+.56*band+.52*strip)+.23*edge)*vec3(1.,.79,.55);
   lit+=vec3(1.,.73,.41)*(gloss(h,l,v,79.)*1.14/(.22+d2)+.58*pow(band,3.));
   lit+=vec3(.62,.75,.98)*gloss(h,sky,v,58.)*.51;
 }else if(kind==2){
   lit=vec3(1.75,1.08,.64)*(.89+.11*dot(h,v));
 }else if(kind==6){
   lit+=edge*vec3(.076,.089,.08)*ao;
   lit*=.94+.12*N(p.xy*680.+p.z*81.);
   lit+=vec3(.074,.034,.012)*key*ao/(.38+d2);
 }else if(kind==7){
   float shadow=oval((p.xz-vec2(.185,-.427))*vec2(8.,15.))+.7*oval((p.xz-vec2(-.195,-.677))*vec2(10.,10.));
   lit*=1.-.69*sat(shadow);
 }
 lit+=vec3(.126,.05,.015)*bounce/(1.+d2);
 lit*=.75+.25*smoothstep(-.27,.8,p.y);
#else
 vec3 delta=vec3(-.066,.95,-.535)-p;
 float d2=dot(delta,delta);
 vec3 l=normalize(delta);
 vec3 sky=normalize(vec3(-.43,2.4,-1.96)-p);
 vec3 side=normalize(vec3(-1.84,2.8,1.46)-p);
 vec3 amber=vec3(1.,.409,.126);
 vec3 ambient=mix(vec3(.79,.76,.62),vec3(.205,.29,.49),dusk);
 float sun=max(dot(side,h),0.);
 float cool=max(dot(sky,h),0.);
 float key=pow(max(dot(l,h),.0),.75);
 float stain=F(p.xy*6.+p.z*5.);
 if(kind==5){
   float tide=.75+.061*(stain-.5);
   col=mix(vec3(.092,.208,.18)*(.77+stain*.33),vec3(.74,.68,.58),smoothstep(tide-.009,tide+.009,p.y))*mix(vec3(.70),albedo.rgb,0.48);
   col*=.88+.22*stain;
   float sill=oval((p.xy-vec2(.13,1.74))*vec2(.6,.92));
   col*=1.-.26*sill;
 }
 vec3 window=mix(vec3(.94,.91,.74),vec3(.19,.37,.84),dusk);
 float k=0.14*dusk*(.22+.84*key)/(.055+d2);
 float bounced=smoothstep(.06,.95,p.y);
 lit=col*(ambient*(.39+.73*sun)+window*(.033+cool*.68)+amber*k)*ao*(.48+.52*bounced);
 float spec=gloss(h,side,v,68.)+.32*gloss(h,sky,v,32.);
 lit+=spec*ambient*.24;
 lit+=amber*dusk*gloss(h,l,v,56.)*.14/(.19+d2);
 if(kind==1||kind==8){
   float metal=kind==8?step(.21,albedo.r)*step(.23,albedo.g):1.;
   lit+=edge*mix(vec3(.16,.22,.27),vec3(.31,.42,.65),metal)*(.38+cool*.5);
   lit+=vec3(1.,.72,.44)*gloss(h,l,v,110.)*(.08+.7*metal);
 }else if(kind==2){
   lit=vec3(1.65,1.04,.635);
 }else if(kind==3){
   float weave=F(st*vec2(252.,74.));
   float graze=1.-abs(dot(h,v));
   alpha=sat(opacity+.049+.27*graze+.045*(weave-.5));
   lit=vec3(.5);
 }else if(kind==4){
   lit=col*(ambient*(.33+.68*sun)+window*(.37+.59*abs(dot(h,sky)))+amber*k)*ao;
 }
 if(kind!=2)lit+=vec3(.16,.069,.025)*dusk*exp(-2.4*d2);
#endif
 // Roll off highlights gently, retaining the saturated hue of the highlights.
 lit=max(lit,vec3(.0003));
 lit=lit/(1.+.36*lit);
 #ifdef TRAIN
   vec3 approx=lit*(.32+.56*smoothstep(.28,.95,p.y));
   if(kind==1)approx*=.56;
   if(kind==2)approx=vec3(1.,.9,.7);
   // Primary photographs include the cup, shade and notebook. At close
   // range use the desk's wood grain and analytic lamp falloff on its top.
   float close=1.-smoothstep(1.1,2.35,cameraPosition.z);
   float trust=kind==7?1.-close:1.;
   lit=relight(approx,p,trust*(kind==1?.952:.986));
   if(kind==7)lit*=1.+close*.38;
   if(kind==1)lit+=vec3(1.,.57,.23)*sr*.14/(.4+d2);
 #else
   if(kind!=3 && kind!=2 && kind!=4 && kind!=9){
     lit=relight(lit,p,.983);
   }
   if(kind==3){
     vec3 cloth=mix(texture2D(clothDay,st).rgb,texture2D(clothNight,st).rgb,dusk);
     lit=cloth*(.955+.11*abs(dot(v,h))+.055*(F(st*vec2(185.,79.))-.5));
     if(opacity>.5)lit*=.86;
   }
   if(kind==4){
     float wet=smoothstep(.16,.60,p.y);
     float rim=pow(1.-abs(dot(h,v)),2.);
     vec3 leaf=lit*(.52+.41*sun)+vec3(.049,.062,.014)*sun*sun*sun*ao;
     leaf+=vec3(.043,.054,.063)*rim*cool;
     vec3 captured=relight(leaf,p,.68);
     lit=mix(leaf,captured,1.-smoothstep(.04,.23,max(max(captured.r,captured.g),captured.b)));
     lit*=.59+.41*wet;
     lit+=vec3(.072,.097,.104)*gloss(h,sky,v,38.)*wet;
     alpha=smoothstep(.39,.64,albedo.a);
   }
   if(kind==2)lit=vec3(2.7,1.57,.79);
 #endif
 gl_FragColor=vec4(lit,alpha);
}`
