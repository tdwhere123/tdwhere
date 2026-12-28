import * as T from 'three'

// Edit the falling tails in this specimen only. The source branch remains reusable.
// Petals meet slightly different heights in the staged, screen-facing pool.
export function land(root,clip,surface){
  root.updateMatrixWorld(true)
  const spread=surface==null ? .052 : .009
  const events=[],point=new T.Vector3()
  const tracks=new Map(clip.tracks.map(t=>[t.name,t]))
  for(const track of clip.tracks){
    if(!track.name.endsWith('.position'))continue
    const name=track.name.split('.')[0],mesh=root.getObjectByName(name)
    const [,flower,index]=name.split('_').map(Number)
    const light=index===flower%5
    const {times,values}=track,matrix=mesh.parent.matrixWorld
    const level=(surface??-.087)-spread*(.5+.5*Math.sin(flower*12.6+index*17+flower*1.9))
    const at=i=>point.fromArray(values,3*i).applyMatrix4(matrix)
    let k=3
    while(k<times.length&&at(k).y>level)k++
    if(k===times.length)continue
    const end=at(k).clone(),start=at(k-1).clone()
    const a=(level-start.y)/(end.y-start.y)
    const t=T.MathUtils.lerp(times[k-1],times[k],a),hit=start.lerp(end,a)
    if(light)events.push({t,hit})
    const inverse=matrix.clone().invert()
    const q=tracks.get(name+'.quaternion')
    const spin=new T.Quaternion().fromArray(q.values,k*4)
    const flat=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrix)).invert()
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(-.93,0,flower+index)))
    for(let i=k;i<times.length;i++){
      const age=times[i]-t
      point.copy(hit);point.x-=.033*age;point.z+=.012*Math.sin(age*3)
      point.applyMatrix4(inverse).toArray(values,3*i)
      new T.Quaternion().slerpQuaternions(spin,flat,Math.min(1,age*4)).toArray(q.values,i*4)
    }
    const scale=tracks.get(name+'.scale')
    scale.times[3]=t+(light?.65:.03)
    scale.times[4]=t+(light?1.26:.38)
  }
  events.sort((a,b)=>b.t-a.t)
  return (time,camera)=>{
    camera.updateMatrixWorld()
    return events.filter(e=>time>=e.t&&time-e.t<2.6).slice(0,12).map(e=>{
      const p=e.hit.clone().project(camera)
      return p.set(.5+.5*p.x,.5+.5*p.y,time-e.t)
    })
  }
}
