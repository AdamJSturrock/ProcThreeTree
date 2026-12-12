import * as T from 'three'
import { planForest } from './plan.js'
import { createForestModel } from './model.js'

function partition(plan) {
  // Keep a bounded number of draws for small stands. A larger forest is
  // split into spatial cells so Three.js can cull distant groups together.
  const divisions = Math.ceil(Math.sqrt(plan.instances.length / 160))
  const cell = (value) =>
    Math.min(divisions - 1, Math.floor((value / plan.site.radius + 1) * 0.5 * divisions))
  const batches = new Map()
  for (const instance of plan.instances) {
    const key = [instance.model, cell(instance.x), cell(instance.z)].join('/')
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(instance)
  }
  return batches.values()
}

function batchFor(tree, instances) {
  const matrices = new Float32Array(instances.length * 16)
  const colours = new Float32Array(instances.length * 4)
  const matrix = new T.Matrix4(),
    scale = new T.Vector3()
  for (const [i, item] of instances.entries()) {
    matrix
      .makeRotationY(item.yaw)
      .scale(scale.set(item.width, item.height, item.depth))
      .setPosition(item.x, item.y, item.z)
      .toArray(matrices, i * 16)
    colours.set(item.tint, 4 * i)
    colours[4 * i + 3] = 1
  }
  const draws = []
  for (const { geometry, material, name } of tree.children) {
    if (!geometry.index.count) continue
    const mesh = new T.InstancedMesh(geometry, material, instances.length)
    mesh.name = tree.name + ' ' + name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.array = matrices
    if (name === 'leaf') {
      const tint = new T.Color()
      for (const [i, item] of instances.entries()) mesh.setColorAt(i, tint.fromArray(item.tint))
    }
    mesh.computeBoundingBox()
    draws.push(mesh)
  }
  return { model: instances[0].model, matrices, colours, draws }
}

// Assemble borrowed models, allowing an application to cache geometry across
// many different layouts. Only the per-cell instances belong to the group.
export function assembleForest(plan, models) {
  const forest = new T.Group()
  forest.name = 'Forest'
  forest.plan = plan
  forest.models = models
  forest.batches = []
  forest.bounds = new T.Box3()
  const stats = (forest.stats = {
    trees: plan.instances.length,
    triangles: 0,
    drawCalls: 0,
    meshlets: 0,
  })
  for (const instances of partition(plan)) {
    const tree = models[instances[0].model]
    const batch = batchFor(tree, instances)
    forest.batches.push(batch)
    for (const mesh of batch.draws) {
      forest.add(mesh)
      forest.bounds.union(mesh.boundingBox)
      stats.drawCalls++
      stats.triangles += (mesh.count * mesh.geometry.index.count) / 3
      stats.meshlets += ((mesh.geometry.meshlets?.descriptors.length ?? 0) * mesh.count) / 4
    }
  }
  forest.updateWind = (time, strength) => models.forEach((tree) => tree?.updateWind(time, strength))
  forest.dispose = () => {
    for (const mesh of forest.children) mesh.dispose()
    forest.clear()
  }
  return forest
}

export function createForest(query = {}, options = {}) {
  const plan = planForest(query, options)
  const models = []
  const release = () => models.forEach((tree) => tree.dispose())
  try {
    for (const id of new Set(plan.instances.map((item) => item.model)))
      models[id] = createForestModel(plan.models[id], options)
    const forest = assembleForest(plan, models)
    const disposeInstances = forest.dispose
    forest.dispose = () => {
      disposeInstances()
      release()
    }
    return forest
  } catch (error) {
    release()
    throw error
  }
}
