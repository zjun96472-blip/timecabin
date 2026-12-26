import * as T from './vendor/engine.js'

const {lerp,smootherstep}=T.MathUtils
// The opening at the far end of the porch is z=1.39. In study coordinates
// this is z=4.98, just inside the back wall. One world unit is one metre.
export const roomOffset=new T.Vector3(.65,-.456,3.59)

export function trackThroughDoor(camera,shift,up,room,reduce){
  const start=camera.position.clone(),heading=camera.quaternion.clone()
  const end=room.position.clone().sub(roomOffset)
  const distance=start.z-end.z
  const duration=reduce?4.8:6.6
  let elapsed=0
  // Spend more time in the last two metres, where the jambs move fastest
  // across the screen. Both the start and the final stop have zero velocity.
  const falloff=Math.log1p(distance/3.4)
  return (dt,outsideFov)=>{
    elapsed=Math.min(duration,elapsed+Math.min(dt,1/24))
    const phase=elapsed/duration
    const t=Math.max(0,(phase-.045)/.955)
    const ease=t*t*(3-2*t)
    const remaining=3.4*Math.expm1((1-ease)*falloff)
    const center=smootherstep(phase,0,.57)
    const settle=smootherstep(phase,.62,1)
    const level=smootherstep(phase,.04,.55)
    camera.position.set(
      lerp(start.x,end.x,center),
      lerp(lerp(start.y,2,level),end.y,settle),
      end.z+remaining)
    camera.quaternion.slerpQuaternions(heading,room.rotation,level*.48+settle*.52)
    camera.fov=lerp(outsideFov,room.fov(),smootherstep(phase,.08,.55))
    return {phase,shift:shift*(1-center),up:up*(1-center)}
  }
}
