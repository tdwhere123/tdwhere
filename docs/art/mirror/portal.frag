#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float angle, zoom, clock;
uniform int world;
uniform vec2 gaze;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float n(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fb(vec2 p){
  mat2 m=mat2(1.8,1.1,-1.1,1.8);
  return .55*n(p)+.26*n(m*p)+.13*n(m*m*p)+.06*n(m*m*m*p);
}
float waves(vec2 p){
  vec2 u=p*vec2(2.,7.);
  return .5*n(u+clock*.35)+.29*n(u*2.2-clock*.58)+.21*n(u*4.+clock*.47)-.5;
}
// A gallery with receding apertures. Distances are in the space beyond the portal.
vec3 hall(vec3 ro,vec3 rd,bool red){
  float side=sign(rd.x);
  float dist=30.;
  int wall=0;
  float t=(side*2.65-ro.x)/(rd.x+.000001);
  if(t>0.&&t<dist){dist=t;wall=1;}
  if(rd.y>.0){
    t=(4.45-ro.y)/rd.y;
    if(t<dist){dist=t;wall=2;}
  }
  float oc=1.;
  for(int k=0;k<4;k++){
    float j=float(k);
    float z=4.55+j*3.4;
    t=(z-ro.z)/rd.z;
    if(t<0.)continue;
    if(t>dist)break;
    vec3 q=ro+rd*t;
    float dx=abs(q.x-(red?-.28:.55));
    float gap=red ? length(vec2(dx,max(q.y-1.87,0.)))-1.04 : max(dx-.94,q.y-3.31);
    if(gap>0. || k==3){
      dist=t;wall=3;oc=.87+.13*smoothstep(0.,.29,gap);break;
    }
  }
  vec3 p=ro+dist*rd;
  vec2 a=wall==1?p.zy:(wall==2?p.xz:p.xy);
  float sun=0.;
  float soft=0.;
  if(wall==1){
    float u=p.z-.22*p.y;
    float col=fract((u+.4)/1.72);
    sun=(1.-smoothstep(.66,.70,col))*smoothstep(.02,.04,col);
    sun*=1.-smoothstep(3.7,3.77,p.y+.36*p.z);
    if(side>0.)sun*=.23;
    soft=1.-smoothstep(1.7,4.9,p.y+.22*p.z);
    oc*=.6+.4*smoothstep(0.,.65,abs(p.z-4.55));
  }
  if(wall==3){
    float h=p.y-.71*p.x;
    sun=(1.-smoothstep(2.17,2.22,h))*smoothstep(-.3,.05,h);
    if(!red)sun*=1.-smoothstep(-.7,.28,p.x);
    soft=.85-.7*smoothstep(.7,3.7,p.y);
    oc*=.54+.46*smoothstep(0.,.58,2.65-abs(p.x));
  }
  oc*=.68+.32*smoothstep(0.,.7,4.45-p.y);
  oc*=.73+.27*smoothstep(0.,.28,p.y);
  vec3 plaster=red?vec3(.65,.235,.13):vec3(.655,.535,.405);
  vec3 c=plaster*(.85+.36*soft+.07*(fb(a*2.)-.5))*oc;
  c+=vec3(1.,.74,.39)*sun*(red?.38:.48)*oc;
  c+=vec3(.88,.84,.61)*exp(-max(0.,p.y)*2.2)*.15*(.55+fb(a*vec2(2.,9.)+clock*.22));
  c=mix(c,red?vec3(1.,.82,.48):vec3(1.,.875,.634),smoothstep(4.,14.76,p.z));
  return c;
}
vec3 waterHall(vec3 ro,vec3 rd,bool red){
  float t=-ro.y/min(rd.y,-.0001);
  vec3 p=ro+t*rd;
  float x=p.x-(red?-.28:.55);
  if(!red&&rd.y<0.){
    for(int i=0;i<3;i++){
      float z=4.55+float(i)*3.4;
      float tt=(z-ro.z)/rd.z;
      if(tt<t&&abs(ro.x+tt*rd.x-.55)>.94)return hall(ro,rd,red);
    }
  }
  if(red){
    // Stepped stone terraces, with real risers and treads.
    float hit=90.;vec3 stone=vec3(.0);
    for(int i=0;i<10;i++){
      float h=float(i)*.115,z=1.46+float(i)*.31;
      float t0=(z-ro.z)/rd.z;
      float y=ro.y+rd.y*t0;
      if(t0<hit&&y<h&&y>=h-.115){hit=t0;stone=vec3(.52,.185,.113);}
      if(rd.y<0.){
        float t1=(h-ro.y)/rd.y,zz=ro.z+t1*rd.z;
        if(t1<hit&&zz>=z&&zz<z+.31){hit=t1;stone=vec3(.985,.625,.34);}
      }
    }
    vec3 at=ro+rd*hit;
    if(hit<80.&&abs(at.x)<2.65)return stone*(.71+.29*smoothstep(-.08,.015,at.x+.75*at.z-2.55))*(.98+.04*n(at.xz*18.));
  }
  if(rd.y>=0.||p.z>14.7||abs(p.x)>2.65)return hall(ro,rd,red);
  float w=waves(p.xz);
  vec3 rr=normalize(vec3(rd.x+w*.085,abs(rd.y+w*.25),rd.z));
  vec3 reflected=hall(p,rr,red);
  vec3 pool=mix(vec3(.095,.26,.285),vec3(.42,.625,.56),.6+1.15*w);
  pool+=.22*vec3(1.,.85,.51)*smoothstep(.13,.34,w);
  float farFade=smoothstep(3.,14.,p.z);
  vec3 water=mix(pool,reflected,clamp(.76+1.13*w-.32*abs(rd.y),.22,.97));
  return mix(water,vec3(.99,.848,.58),farFade*.88);
}
// Intersect a ray with a grove of conical ovoids and succeeding ridgelines.
vec3 hills(vec3 ro,vec3 rd){
  vec2 d=rd.xy/rd.z;
  vec2 s=d+vec2(.01,.022);
  vec2 flow=s+vec2(0.,.085*fb(5.*s)+.021*sin(7.*s.x));
  float brush=fb(flow*vec2(18.,44.));
  vec3 c=mix(vec3(.98,.848,.66),vec3(.385,.644,.715),smoothstep(-.1,.54,s.y));
  c=mix(c,vec3(1.,.946,.8),smoothstep(.28,.7,brush+.58*(fb(s*4.)-.5)-.14*s.y));
  float nearest=1000.;
  for(int i=0;i<7;i++){
    float j=float(i);
    float z=48.*exp(-j*.45);
    vec2 p=(ro.xy+rd.xy*((z-ro.z)/rd.z))/z;
    float ridge=.058-.037*j+.025*sin(p.x*8.+3.*j);
    ridge+=.157*(fb(vec2(p.x*6.,j+14.))-.45)/(1.+j*.45);
    if(i>=3)ridge=.01-.03*(j-3.)+.036*cos(p.x*4.+j*2.)+.018*fb(p*9.);
    float h=p.y-ridge;
    if(h<0.){
      vec3 col=mix(vec3(.69,.75,.72),vec3(.24,.40,.43),j*.24);
      float q=fb(vec2(p.x*24.+h*28.,h*14.));
      col+=vec3(.31,.24,.17)*smoothstep(.42,.76,q+1.4*h);
      if(i>=3){
        vec2 a=vec2(p.x*17.+j,(p.y+sin(6.*p.x+j)*.04)*67.);
        float f=fb(a+brush*1.1);
        vec3 gold=mix(vec3(.68,.394,.093),vec3(.986,.763,.263),smoothstep(.04,.81,f));
        gold+=vec3(.13,.18,.22)*smoothstep(.53,.68,brush);
        col=mix(gold,vec3(.32,.405,.176)+.2*f,smoothstep(.51,.68,fb(vec2(p.x*2.1,p.y*7.+j*.1))));
      }
      c=col;nearest=z;
    }
  }
  for(int i=0;i<2;i++){
    vec3 C=i==0?vec3(-.39,.68,4.3):vec3(.041,.48,4.12);
    vec3 shape=vec3(.201,.99,.185)*(i==0?1.:.75);
    vec3 ground=ro+rd*((C.z-ro.z)/rd.z);
    vec2 soil=(ground.xy-vec2(C.x,C.y-.90*shape.y));
    vec2 castShadow=vec2(soil.x+.6,soil.y+.11*soil.x);
    float shadow=length(castShadow/vec2(.86,.068));
    c=mix(c,c*vec3(.35,.5,.44),1.-smoothstep(.4,1.2,shadow+.4*(brush-.5)));
    if(abs(soil.x)<.026&&abs(soil.y)<.22)c=vec3(.115,.089,.044);
    vec3 rel=(ro-C)/shape, ray=rd/shape;
    float B=dot(rel,ray), A=dot(ray,ray);
    float disc=B*B-A*(dot(rel,rel)-(.77+brush*.45+hash(floor(s*165.))*.12-.24*(ground.y-C.y)));
    if(disc>0.){
      float t=(-B-sqrt(disc))/A;
      vec3 pos=ro+rd*t;
      if(pos.z<nearest){
        vec3 normal=normalize((pos-C)/(shape*shape));
        float k=sat(dot(normal,vec3(-.75,.25,-.33))+.94*(brush-.5));
        c=mix(vec3(.035,.078,.072),vec3(.33,.395,.126),k)*(.74+.58*n(pos.xy*33.));
        nearest=pos.z;
      }
    }
  }
  return c+vec3(.12,.105,.086)*(n(s*vec2(85,172)+brush*4.)-.5)+.125*(brush-.5);
}
vec3 tide(vec3 ro,vec3 rd){
  vec2 a=rd.xy/rd.z;
  vec2 moon=vec2(-.095,.165);
  float l=length(a-moon);
  vec3 blue=vec3(.04,.105,.228),mint=vec3(.43,.69,.72);
  vec3 c=mix(mint,blue,smoothstep(-.04,.49,a.y));
  c+=vec3(1.,.72,.53)*(.37*exp(-6.*l)+.92*(1.-smoothstep(.083,.086,l)));
  if(a.y<0.){
    float t=-ro.y/rd.y;
    vec2 p=ro.xz+t*rd.xz;
    float w=waves(p*.92)*smoothstep(.012,.12,-a.y);
    c=mix(blue*.41,mint,clamp(.7+a.y+.85*w,.07,.95));
    c+=vec3(.95,.82,.61)*exp(-abs(a.x-moon.x+w*.19)*15.)*smoothstep(.02,.27,w)*smoothstep(-.42,-.06,a.y);
  }
  for(int i=0;i<3;i++){
    float z=43.-float(i)*15.;
    vec2 p=(ro.xy+rd.xy*((z-ro.z)/rd.z))/z;
    float j=float(i);
    float r=p.x+.014*sin(334.*p.y)*step(p.y,0.);
    float k=(.5+.18*fb(vec2(r*34.,z)))*max(0.,abs(r)-.13-j*.08)+.038*fb(vec2(r*13.,z))-.029;
    if(abs(p.y)<k)c=mix(blue*.41,mint,.39-.15*j+.16*step(p.y,0.));
  }
  return c;
}
void main(){
  // Eye position changes relative to a fixed unit opening at z=0.
  vec3 eye=vec3(sin(angle)*.245+gaze.x*.083,1.30+gaze.y*.056,-1.12+.34*zoom);
  vec3 ray=normalize(vec3(uv.x-.5,uv.y+.83,0.)-eye);
  vec3 col;
  if(world==0||world==3)col=waterHall(eye,ray,world==3);
  else if(world==1)col=hills(eye,ray);
  else col=tide(eye,ray);
  col*=.88+.12*cos(angle);
  col+=.018*(hash(gl_FragCoord.xy)-.5);
  vec2 delta=min(uv,1.-uv)/max(fwidth(uv),vec2(.00001));
  float edge=1.-smoothstep(.0,1.35,min(delta.x,delta.y));
  col=mix(col,vec3(.98,.875,.693),edge*.55);
  color=vec4(col,1.);
}
