import { defaultGround, terrainMaterial, grassField } from './ground.js'
import { groundCoverOnly, forestMeshLimit } from '../../src/forest/render.js'
import * as T from 'three'
import { random } from '../../src/rules.js'
import { forestHeight, trailCentre, trailDistance } from '../../src/forest/plan.js'
import { skyDome } from './sky.js'
import { daylight } from './document.js'
import { lights } from '../studio.js'

// Stamp each base only into nearby samples. Cost stays linear in the
// number of trees plus the fixed terrain resolution.
function contactDistances(site, instances, position, segments) {
  const distances = new Float32Array(position.count).fill(site.spacing ** 2)
  const step = (site.radius * 6) / segments
  const reach = site.spacing / step
  for (const { x, z } of instances) {
    const cx = x / step + segments / 2,
      cz = z / step + segments / 2
    for (let row = Math.max(0,Math.ceil(cz - reach)); row <= Math.min(segments,cz + reach); row++) {
      for (let col = Math.max(0,Math.ceil(cx - reach)); col <= Math.min(segments,cx + reach); col++) {
        const i = row * (segments + 1) + col
        distances[i] = Math.min(distances[i], (position.getX(i) - x) ** 2 + (position.getZ(i) - z) ** 2)
      }
    }
  }
  return distances
}

function terrain({ site, instances }, rng, p) {
  const { radius, spacing, trailWidth } = site
  const segments = 260
  const geometry = new T.PlaneGeometry(radius * 6, radius * 6, segments, segments).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const distances = contactDistances(site, instances, position, segments)
  const colours = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const trail = new T.BufferAttribute(new Float32Array(position.count), 1)
  const c = new T.Color()
  for (let i = 0; i < position.count; i++) {
    // Carry only the outer strip into the haze for high overview cameras.
    const reach=Math.max(24*radius,500)
    const x = i%(segments+1)===0?-reach:i%(segments+1)===segments?reach:position.getX(i),
      z = i<segments+1?-reach:i>=segments*(segments+1)?reach:position.getZ(i)
    position.setX(i,x)
    position.setZ(i,z)
    position.setY(i, forestHeight(site, x, z) - Math.min(0.032, spacing * 0.014))
    const d = distances[i] / spacing ** 2
    const shade = 0.54 + 0.46 * Math.min(1, d * 3) - 0.38 * Math.exp(-d * 55)
    const path = trailDistance(site, x, z)
    const patch = 0.38 + 0.24 * Math.sin(x * 0.65 + Math.cos(z * 0.71)) + 0.15 * Math.cos(x + z * 0.37)
    geometry.attributes.uv.setXY(i, x / p.size + 0.5, 0.5 - z / p.size)
    trail.setX(
      i,
      trailWidth
        ? 1 - T.MathUtils.smoothstep(path, trailWidth * 0.46, trailWidth * (0.95 + rng() * 0.32))
        : 0,
    )
    c.setRGB(0.86 + 0.28 * patch, 1.06 - 0.14 * patch, 0.86 + 0.15 * patch)
    c.multiplyScalar(shade * (0.75 + rng() * 0.45))
    colours.setXYZ(i, c.r, c.g, c.b)
  }
  geometry.setAttribute('color', colours)
  geometry.computeVertexNormals()
  geometry.setAttribute('trail', trail)
  const mesh = new T.Mesh(geometry, terrainMaterial(p))
  mesh.receiveShadow = true
  return mesh
}

export function forestScene(forest, settings) {
  const scene = new T.Scene(),
    { plan } = forest,
    { radius: r } = plan.site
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
  const w = Math.max(r * 1.3,forest.bounds.getBoundingSphere(new T.Sphere()).radius) + Math.max(0,forest.bounds.max.y) * 0.5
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
  const sky=skyDome(), lamps=[]
  scene.add(sky)
  scene.updateLight=p=>{
    const gain=2**p.exposure
    hemi.color.set(p.zenith).lerp(new T.Color(p.horizon),.62)
    hemi.groundColor.set(p.bounce)
    hemi.intensity=p.sky*gain
    sun.position.setFromSphericalCoords(Math.max(2.1*r,w*1.35),(90-p.elevation)*Math.PI/180,p.angle*Math.PI/180)
    shadow.camera.far=Math.max(sun.position.length()+w*2,shadow.camera.far)
    shadow.camera.updateProjectionMatrix()
    sun.color.set(p.sun)
    sun.intensity=p.power*gain
    sun.castShadow=!!p.shadows
    if(p.shadows&&shadow.mapSize.x!==p.shadows){
      shadow.map?.dispose()
      shadow.map=null
      shadow.mapSize.set(p.shadows,p.shadows)
    }
    shadow.radius=p.softness
    scene.fog.color.set(p.horizon).multiplyScalar(p.sky/1.52*gain)
    sky.update(p,sun.position)
    const lights=p.lamps??[]
    while(lamps.length>lights.length)scene.remove(lamps.pop())
    lights.forEach((l,i)=>{
      if(!lamps[i]){lamps[i]=new T.PointLight();scene.add(lamps[i])}
      const lamp=lamps[i]
      lamp.position.set(l.x,l.y,l.z)
      lamp.color.set(l.color)
      lamp.intensity=l.enabled?l.power*gain:0
      lamp.distance=l.range
    })
  }
  scene.updateLight(daylight)
  let floor, field
  function clearGround() {
    if (floor) {
      scene.remove(floor)
      floor.geometry.dispose()
      floor.material.dispose()
    }
    if (field) {
      scene.remove(field)
      field.dispose()
    }
  }
  scene.setGround = (plan, p = defaultGround(plan)) => {
    clearGround()
    floor = terrain(plan, random(p.seed + 32), p)
    scene.floor=floor
    scene.add(floor)
    field = p.density ? grassField(plan, p) : null
    scene.field=field
    if (field) scene.add(field)
  }
  scene.setGround(plan, settings)
  scene.updateGround = (...args) => field?.update(...args)
  scene.dispose = () => {
    clearGround()
    shadow.dispose()
    sky.dispose()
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
    // A full-height eye can sit above an entire dwarf stand, looking
    // beyond the fog before the first ground sample enters the frustum.
    const eye = Math.min(
      1.65,
      site.spacing * 1.5,
      r * 0.56,
      site.rockOnly ? 1.65 : site.plantHeight * 1.7,
    )
    const low = site.rockOnly || eye < 1.65 || h < 2
    camera.position.set(x, forestHeight(site, x, z) + eye, z)
    const lookAhead = Math.min(0.8 * r, site.spacing * 5)
    const goal = z - lookAhead,
      tx = trailCentre(site, goal)
    target.set(tx, forestHeight(site, tx, goal) + eye + lookAhead * (low ? -0.24 : 0.125), goal)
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
