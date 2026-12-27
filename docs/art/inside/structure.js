import * as T from 'three'

// Finish the cutaway beyond the normal sight line, without projecting a
// frontal photograph onto the newly exposed horizontal surfaces.
export function workshop(scene){
  const vertexShader=`varying vec3 p,n;
    void main(){n=normal;p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
  const fragmentShader=`varying vec3 p,n;
  uniform bool timber;
  float random(vec2 st){vec3 v=fract(st.xyx*vec3(.13,.177,.095));v+=dot(v,v.yxz+32.);return fract((v.x+v.y)*v.z);}
  float grain(vec2 st){vec2 q=floor(st),f=fract(st);f=f*f*(3.-2.*f);
    return mix(mix(random(q),random(q+vec2(1,0)),f.x),mix(random(q+vec2(0,1)),random(q+1.),f.x),f.y);}
  void main(){
    float l=exp(-.92*abs(p.z+.53)-.59*p.x*p.x);
    float ao=.41+.59*smoothstep(0.,.28,min(1.40-abs(p.x),abs(p.z+.79)));
    float bounce=.6+.4*max(0.,-n.y);
    vec2 q=p.xz+p.y*vec2(.3,1.);
    float fiber=grain(q*vec2(7.,184.)+grain(q*4.)*.8);
    vec3 c=vec3(.226,.174,.122)*(.88+.09*grain(q*13.)+.06*grain(q*190.));
    if(timber)c=vec3(.084,.039,.018)*(.5+.5*fiber+.27*grain(q*vec2(3.,46.)));
    float bars=.73+.27*smoothstep(.0,.17,abs(sin(p.x*5.65+.44*p.z)));
    c*=ao*bounce*(.31+l*bars*1.33);
    gl_FragColor=vec4(c,1.);
  }`
  const materials=[false,true].map(timber=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{timber:{value:timber}}}))
  function block(name,x,y,z,w,h,d,wood=0){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),materials[wood])
    o.name=name;o.position.set(x,y,z);scene.add(o)
  }
  block('Plaster soffit',0,2.976,.13,3.06,.15,2.42)
  block('Window head',0,2.875,-.889,2.86,.21,.16)
  block('Oak lintel',0,2.804,-.815,2.85,.118,.16,1)
  block('Casing',0,2.745,-.789,2.82,.026,.14,1)
  block('Apron',0,.489,-.926,2.86,1.03,.092)
  for(const x of [-1,1]){
    block('Jamb',1.195*x,1.916,-.867,.078,1.838,.123,1)
    block('Wall return',1.485*x,1.47,1.14,.17,3.03,.34)
    block('Crown',1.36*x,2.86,.21,.091,.1,2.14,1)
  }
  for(const z of [-.34,.43,1.1]){
    block('Joist',0,2.861,z,2.82,.104,.088,1)
    block('Rebate',0,2.817,z,2.82,.013,.102,1)
  }
}
