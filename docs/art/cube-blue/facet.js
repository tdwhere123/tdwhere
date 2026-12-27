import * as T from 'three'

// Four mitred profiles. The outer silhouette stays square. Light on the
// inner bevel samples the nearest centimetre of the actual room.
export function facet(map){
  const face=new T.Group()
  const image=new T.Mesh(new T.PlaneGeometry(.959,.959),new T.MeshBasicMaterial({map,toneMapped:false}))
  image.position.z=-.013
  face.add(image)
  const profile=[[.5,0],[.497,.003],[.49,.003],[.488,.001],[.484,.001],[.478,-.014]]
  const pos=[],info=[]
  for(let i=0;i<4;i++){
    const a=i*Math.PI*.5
    function vertex(j,side){
      const [r,z]=profile[j]
      pos.push(r*(side*Math.cos(a)-Math.sin(a)),r*(side*Math.sin(a)+Math.cos(a)),z)
      info.push(j)
    }
    for(let j=0;j<profile.length-1;j++){
      vertex(j,-1);vertex(j,1);vertex(j+1,1)
      vertex(j,-1);vertex(j+1,1);vertex(j+1,-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('stepId',new T.Float32BufferAttribute(info,1))
  const rim=new T.Mesh(g,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{room:{value:map}},
    vertexShader:`attribute float stepId;varying vec3 p;varying vec2 st;varying float k;
      void main(){
        k=stepId;st=position.xy;p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 p;varying vec2 st;varying float k;uniform sampler2D room;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 dir=normalize(cameraPosition-p);
        vec3 ray=reflect(-dir,n);
        float r=dot(ray,normalize(vec3(-.6,.72,.44)));
        vec3 sky=mix(vec3(.021,.032,.056),vec3(.43,.59,.76),smoothstep(-.42,.83,ray.y));
        vec3 c=sky*(.33+.49*smoothstep(-.58,.89,dot(n,normalize(vec3(-.59,.72,.43)))));
        c+=.28*pow(max(0.,r),15.)+.28*pow(1.-abs(dot(dir,n)),3.);
        if(k>2.&&k<3.)c*=.25;
        if(k>3.)c=mix(c*.26,texture2D(room,.5+st*.95).rgb,.31);
        if(k<1.)c+=vec3(.14,.12,.085);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  face.add(rim)
  return face
}
