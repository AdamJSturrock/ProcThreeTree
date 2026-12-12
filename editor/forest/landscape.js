import { groundCoverOnly, forestMeshLimit } from '../../src/forest/render.js'
import * as T from 'three'
import { random } from '../../src/rules.js'
import { forestHeight, trailCentre, trailDistance } from '../../src/forest/plan.js'
import { lights } from '../studio.js'

function floorTexture(rng) {
  const size = 256,
    data = new Uint8Array(size * size * 4)
  for (let i = 0; i < data.length; i += 4) {
    const light = 160 + rng() * 95
    data.set([light, light, light, 255], i)
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(55, 55)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Stamp each base only into nearby samples. Cost stays linear in the
// number of trees plus the fixed terrain resolution.
function contactDistances(site, instances, position, segments) {
  const distances = new Float32Array(position.count).fill(site.spacing ** 2)
  const step = (site.radius * 6) / segments
  const reach = site.spacing / step
  for (const { x, z } of instances) {
    const cx = x / step + segments / 2,
      cz = z / step + segments / 2
    for (let row = Math.ceil(cz - reach); row <= cz + reach; row++) {
      for (let col = Math.ceil(cx - reach); col <= cx + reach; col++) {
        const i = row * (segments + 1) + col
        distances[i] = Math.min(distances[i], (position.getX(i) - x) ** 2 + (position.getZ(i) - z) ** 2)
      }
    }
  }
  return distances
}

function terrain({ site, instances }, rng) {
  const { radius, spacing, trailWidth } = site
  const segments = 260
  const geometry = new T.PlaneGeometry(radius * 6, radius * 6, segments, segments).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const distances = contactDistances(site, instances, position, segments)
  const colours = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const green = new T.Color(site.rockOnly ? 0x81786a : 0x778444),
    gold = new T.Color(site.rockOnly ? 0xb6a792 : 0xb4a96c),
    dust = new T.Color(0xcba775),
    c = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setY(i, forestHeight(site, x, z) - Math.min(0.032, spacing * 0.014))
    const d = distances[i] / spacing ** 2
    const shade = 0.54 + 0.46 * Math.min(1, d * 3) - 0.38 * Math.exp(-d * 55)
    const path = trailDistance(site, x, z)
    const patch = 0.38 + 0.24 * Math.sin(x * 0.65 + Math.cos(z * 0.71)) + 0.15 * Math.cos(x + z * 0.37)
    c.copy(green)
      .lerp(gold, patch)
      .lerp(
        dust,
        1 - T.MathUtils.smoothstep(path, trailWidth * 0.45, trailWidth * (0.95 + rng() * 0.32)),
      )
    c.multiplyScalar(shade * (0.75 + rng() * 0.45))
    colours.setXYZ(i, c.r, c.g, c.b)
  }
  geometry.setAttribute('color', colours)
  geometry.computeVertexNormals()
  return new T.Mesh(geometry, new T.MeshLambertMaterial({ map: floorTexture(rng), vertexColors: true }))
}

// Small patches of blades grow in the same places across a seed family.
function meadow({ site }, rng) {
  const { radius, trailWidth } = site
  const vertices = [],
    colours = [],
    c = new T.Color()
  const straw = new T.Color(0xcbb368),
    grass = new T.Color(0x7c973c)
  for (let i = 0; i < 12000; i++) {
    const x = (rng() * 2 - 1) * radius * 1.18,
      z = (rng() * 2 - 1) * radius * 1.18
    const d = trailDistance(site, x, z)
    if (d < trailWidth * (0.79 + rng() * 0.33)) continue
    const patch = 0.6 + 0.19 * Math.sin(x * 0.75 + Math.cos(z)) + 0.21 * Math.cos(x + z * 0.4)
    const h = (0.1 + rng() * 0.32) * patch
    c.copy(grass).lerp(straw, rng() * 0.6 + patch * 0.31)
    for (let j = 0; j < 6; j++) {
      const a = rng() * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const u = x + 0.16 * dx,
        v = z + 0.16 * dz,
        y = forestHeight(site, u, v) - 0.055
      const w = 0.014 + rng() * 0.044,
        l = h * (0.65 + rng() * 0.65)
      vertices.push(
        u - w * dz,
        y,
        v + w * dx,
        u + w * dz,
        y,
        v - w * dx,
        u + l * 0.54 * dx,
        y + l,
        v + l * 0.54 * dz,
      )
      colours.push(0.04, 0.045, 0.01, 0.045, 0.05, 0.015, c.r, c.g, c.b)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.computeVertexNormals()
  return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
}

export function forestScene(forest) {
  const scene = new T.Scene(),
    { plan } = forest,
    { radius: r } = plan.site
  const rng = random(Math.floor(plan.config.seed / 100) + 321)
  const { sun, hemi } = lights(scene)
  hemi.intensity = 1.52
  sun.position.set(-1.35, 1.45, -0.45).multiplyScalar(r)
  sun.intensity = 4.35
  sun.castShadow = true
  const shadow = sun.shadow
  shadow.mapSize.set(2048, 2048)
  shadow.bias = -0.00027
  shadow.normalBias = Math.min(0.033, plan.site.spacing * 0.008)
  shadow.radius = 1.8
  const w = r * 1.3 + forest.bounds.max.y * 0.5
  Object.assign(shadow.camera, {
    left: -w,
    right: w,
    top: w,
    bottom: -w,
    near: Math.min(0.1, r * 0.05),
    far: r * 5 + (plan.site.rockOnly ? w * 2 : 60),
  })
  shadow.camera.updateProjectionMatrix()
  scene.background = new T.Color(0xd5e4eb)
  scene.fog = new T.Fog(scene.background, r * 0.75, r * 3.45)
  const ground = [terrain(plan, rng)]
  if (!plan.site.rockOnly && !groundCoverOnly(forest.plan)) ground.push(meadow(plan, rng))
  for (const mesh of ground) mesh.receiveShadow = true
  scene.add(...ground)
  scene.dispose = () => {
    for (const mesh of ground) {
      mesh.geometry.dispose()
      mesh.material.map?.dispose()
      mesh.material.dispose()
    }
    shadow.dispose()
    scene.clear()
  }
  return scene
}

export function forestView(forest, camera, mode) {
  const { site } = forest.plan,
    r = site.radius,
    h = forest.bounds.max.y
  const target = new T.Vector3(0, h * 0.24, 0)
  camera.fov = 48
  camera.near = Math.min(site.spacing * 0.04, groundCoverOnly(forest.plan) ? 0.008 : 0.045)
  camera.far = Math.max(300, r * 14 + h * 4)
  camera.position.set(0.24 * r, 0.74 * r + h * 0.35, 1.36 * r)
  // Keep Canopy close enough to fly straight into a large stand. Overview
  // remains a fit-to-bounds shot regardless of the number of trees.
  if (mode === 'canopy' && forest.stats.trees > forestMeshLimit) {
    const height = forest.models.reduce((max, tree) => Math.max(max, tree.bounds.max.y), 0)
    const z = 0.68 * r,
      x = trailCentre(site, z)
    const span = Math.min(0.95 * r, height * 3.5)
    camera.fov = 60
    camera.position.set(x, forestHeight(site, x, z) + height * 1.65, z)
    target.set(x, forestHeight(site, x, z - span) + height * 0.52, z - span)
  }
  if (mode === 'trail') {
    const z = 0.8 * r,
      x = trailCentre(site, z)
    camera.fov = 68
    const eye = site.rockOnly ? Math.min(1.65, site.spacing * 1.5) : 1.65
    camera.position.set(x, forestHeight(site, x, z) + eye, z)
    const lookAhead = Math.min(0.8 * r, site.spacing * 5)
    const goal = z - lookAhead,
      tx = trailCentre(site, goal)
    target.set(
      tx,
      forestHeight(site, tx, goal) + eye + lookAhead * (site.rockOnly ? -0.18 : 0.125),
      goal,
    )
  }
  if (mode === 'overview' || (mode === 'canopy' && forest.stats.trees < 8)) {
    const size = forest.bounds.getBoundingSphere(new T.Sphere())
    target.copy(size.center)
    const distance =
      (size.radius * 1.12) /
      Math.sin(Math.atan(Math.tan((Math.PI * camera.fov) / 360) * Math.min(1, camera.aspect)))
    camera.position.set(0.12, 1.5, 1).normalize().multiplyScalar(distance).add(target)
    camera.far += distance
  }
  camera.updateProjectionMatrix()
  camera.lookAt(target)
  return target
}
