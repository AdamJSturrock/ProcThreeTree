// World span at the orbit target, measured along the shorter viewport axis.
export function spanDistance(camera, aspect, span) {
  return span / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, aspect))
}

// Keep pan relative to the last automatic target. In the main viewport a
// metre stays a metre. Inspection modes use their local feature size.
export function referenceFrame(camera, controls, mode) {
  return { mode, origin: controls.target.clone(), distance: camera.position.distanceTo(controls.target) }
}

export function relativePose(camera, controls, reference) {
  if (!reference?.distance) return null
  return {
    mode: reference.mode,
    distance: reference.distance,
    offset: controls.target.clone().sub(reference.origin),
    eye: camera.position.clone().sub(controls.target),
  }
}

export function restorePose(camera, controls, reference, pose) {
  if (!pose || reference.mode !== pose.mode) return false
  const scale = pose.mode === 'model' ? 1 : reference.distance / pose.distance
  controls.target.copy(reference.origin).addScaledVector(pose.offset, scale)
  camera.position.copy(controls.target).addScaledVector(pose.eye, scale)
  const distance = controls.getDistance()
  controls.minDistance = Math.min(controls.minDistance, distance * 0.25)
  controls.maxDistance = Math.max(controls.maxDistance, distance * 2)
  camera.near = Math.min(camera.near, distance * 0.01)
  camera.far = Math.max(camera.far, distance * 3 + reference.distance * 2)
  camera.updateProjectionMatrix()
  controls.update()
  return true
}
