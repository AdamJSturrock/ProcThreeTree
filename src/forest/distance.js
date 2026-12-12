import * as T from 'three'
import { createImpostor } from '../impostor.js'

// Only the near draws change with the camera. All original transforms stay
// available to meshlet consumers and the shadow pass uses the full stand.
const nearBudget = 80

export function distanceBatch(tree, atlas, matrices, colours) {
  const far = createImpostor(atlas, { matrices, castShadow: true })
  const tint = new T.Color()
  for (let i = 0; i < far.count; i++) far.setColorAt(i, tint.fromArray(colours, 4 * i))
  far.instanceColor.setUsage(T.DynamicDrawUsage)
  far.computeBoundingBox()
  far.boundingSphere = far.boundingBox.getBoundingSphere(new T.Sphere())
  const near = []
  for (const { geometry, material, name } of tree.children) {
    if (!geometry.index.count) continue
    const mesh = new T.InstancedMesh(geometry, material, Math.min(far.count, nearBudget))
    mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (name === 'leaf') mesh.setColorAt(0, tint)
    mesh.count = 0
    mesh.visible = false
    mesh.frustumCulled = false
    near.push(mesh)
  }
  return { far, near, active: [], draws: [far, ...near] }
}

function setNear(batch, indices) {
  const { near, far, matrices, colours, active } = batch
  if (indices.length === active.length && indices.every((v, i) => v === active[i])) return
  const colour = far.instanceColor
  for (const id of active) {
    colour.setXYZ(id, colours[id * 4], colours[id * 4 + 1], colours[id * 4 + 2])
    colour.addUpdateRange(id * 3, 3)
  }
  for (const [i, id] of indices.entries()) {
    colour.setXYZ(id, 0, 0, 0)
    colour.addUpdateRange(id * 3, 3)
    for (const mesh of near) {
      mesh.instanceMatrix.array.set(matrices.subarray(16 * id, 16 * id + 16), 16 * i)
      mesh.instanceColor?.setXYZ(i, colours[id * 4], colours[id * 4 + 1], colours[id * 4 + 2])
    }
  }
  colour.needsUpdate = true
  for (const mesh of near) {
    mesh.visible = indices.length > 0
    mesh.count = indices.length
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  batch.active = indices
}

export function distanceUpdates(forest) {
  const eye = new T.Vector3(),
    previous = new T.Vector3(Infinity, 0, 0)
  const spacing = forest.plan.site.spacing
  return (camera) => {
    forest.worldToLocal(camera.getWorldPosition(eye))
    if (eye.distanceToSquared(previous) < (0.12 * spacing) ** 2) return false
    previous.copy(eye)
    const candidates = []
    const chosen = forest.batches.map(() => [])
    for (const [batchIndex, batch] of forest.batches.entries()) {
      const { matrices, far } = batch
      const limit = Math.max(4.5 * spacing, far.geometry.boundingSphere.radius * 2.8) ** 2
      // Skip the entire scan in overview.
      if (far.boundingBox.distanceToPoint(eye) ** 2 > limit) continue
      for (let i = 0; i < matrices.length; i += 16) {
        const distance =
          (matrices[i + 12] - eye.x) ** 2 +
          (matrices[i + 13] - eye.y) ** 2 +
          (matrices[i + 14] - eye.z) ** 2
        if (distance < limit) candidates.push({ batchIndex, id: i / 16, distance })
      }
    }
    candidates.sort((a, b) => a.distance - b.distance)
    for (const { batchIndex, id } of candidates.slice(0, nearBudget)) chosen[batchIndex].push(id)
    let triangles = forest.stats.trees * 2,
      drawCalls = forest.batches.length
    for (const [i, batch] of forest.batches.entries()) {
      setNear(
        batch,
        chosen[i].sort((a, b) => a - b),
      )
      for (const mesh of batch.near)
        if (mesh.visible) {
          triangles += (mesh.count * mesh.geometry.index.count) / 3
          drawCalls++
        }
    }
    Object.assign(forest.stats, {
      triangles,
      drawCalls,
      nearTrees: Math.min(candidates.length, nearBudget),
    })
    return true
  }
}
