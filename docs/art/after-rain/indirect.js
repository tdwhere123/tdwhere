import * as T from 'three'

// Bake a soft proximity field for the stationary room shell and props. Keeping
// this in room space makes contacts stable in the oblique and reflected views.
export function bake(geometry){
  const size=96,count=size**3
  const mask=new Float32Array(count),tmp=new Float32Array(count)
  const p=geometry.attributes.position.array,material=geometry.attributes.dye.array
  for(let i=0;i<p.length;i+=9){
    const id=material[i/3*4+3]
    if([3,8,12,13,14].includes(id))continue
    const x=p[i]+.5,y=p[i+1]+.5,z=p[i+2]+1
    const u=p[i+3]-p[i],v=p[i+4]-p[i+1],w=p[i+5]-p[i+2]
    const a=p[i+6]-p[i],b=p[i+7]-p[i+1],c=p[i+8]-p[i+2]
    const steps=Math.ceil(size*1.45*Math.max(Math.hypot(u,v,w),Math.hypot(a,b,c),Math.hypot(a-u,b-v,c-w)))
    for(let j=0;j<=steps&&steps>0;j++){
      const f=j/steps
      for(let k=0;k<=steps-j;k++){
        const g=k/steps
        const X=Math.floor(size*(x+u*f+a*g)),Y=Math.floor(size*(y+v*f+b*g)),Z=Math.floor(size*(z+w*f+c*g))
        if(X>=0&&Y>=0&&Z>=0&&X<size&&Y<size&&Z<size)mask[X+size*(Y+size*Z)]=1
      }
    }
  }
  // Two passes of a separable box filter approximate a Gaussian.
  function blur(src,dst,stride,r){
    for(let j=0;j<count;j+=stride*size)for(let k=0;k<stride;k++){
      const from=j+k
      let sum=0
      for(let i=-r;i<size;i++){
        if(i+r<size)sum+=src[from+(i+r)*stride]
        if(i>r)sum-=src[from+(i-r-1)*stride]
        if(i>=0)dst[from+i*stride]=sum/(2*r+1)
      }
    }
  }
  const output=new Uint8Array(count*2)
  for(let i=0;i<2;i++){
    const radius=i?5:2
    for(const stride of [1,size,size*size]){
      blur(mask,tmp,stride,radius);blur(tmp,mask,stride,radius)
    }
    for(let j=0;j<count;j++)output[2*j+i]=Math.min(255,Math.round(mask[j]*(i?1280:668)))
  }
  const field=new T.Data3DTexture(output,size,size,size)
  field.format=T.RGFormat
  field.minFilter=field.magFilter=T.LinearFilter
  field.needsUpdate=true
  return field
}
