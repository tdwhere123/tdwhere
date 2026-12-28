// The seat is the shared endpoint of the click and start of the scroll.
// The painted plane on the glass is 2.30 m wide, centred at y=1.354, z=-1.108.
export const seat = { y: 1.13, z: 1.14, aim: -.01, field: .425 }
export const printWidth = (w,h) => 2.30 * Math.max(w / 1.32, h / .776)
export const seatLens = aspect => seat.field * Math.max(1,Math.min(1.56,1/aspect))

export function windowView(w,h,t) {
  const aspect=w/h
  const u=t*t*(3-2*t)
  const blend=(a,b)=>a+(b-a)*u
  // Interpolate size in log space so that the last few centimetres don't
  // accelerate just before the glass. Rise above the lamp as we pass it.
  const z=blend(seat.z,-.52)
  const y=seat.y+(1.354-seat.y)*(1-(1-u)**2)
  const cy=seat.aim*(1-u)
  const scale=(2.30*h/(2*seatLens(aspect)*(seat.z+1.108)))**(1-u)*printWidth(w,h)**u
  const vertical=2.30*h/(2*scale*(z+1.108))
  const horizontal=vertical*aspect
  const settle=Math.max(0,(t-.52)/.48)
  return {x:0,y,z,cx:0,cy,vertical,horizontal,dry:settle*settle*(3-2*settle),
    project(camera){
      const n=.019
      camera.position.set(0,y,z)
      camera.projectionMatrix.makePerspective(-horizontal*n,horizontal*n,(cy+vertical)*n,(cy-vertical)*n,n,50)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      camera.updateMatrixWorld()
    }}
}
