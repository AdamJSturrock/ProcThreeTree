import { nature } from '../src/nature/catalog.js'
import { plantKind } from '../src/plants/catalog.js'
import { spanDistance } from './framing.js'
import * as T from 'three'
export function lights(scene) {
  const hemi = new T.HemisphereLight(0xe5f5ff, 0xffddbf, 1.59)
  const sun = new T.DirectionalLight(0xfff3d7, 3.55)
  sun.position.set(-6, 10, 5)
  scene.add(hemi, sun)
  return { hemi, sun }
}
// One shadow map for the key. A cool edge light and ground-coloured
// hemisphere fill give real-time feedback without tracing secondary rays.
export function studioLights(scene) {
  const { sun, hemi } = lights(scene)
  const rim = new T.DirectionalLight(0xc8e4ff, 1)
  scene.add(rim)
  return {
    sun,
    update({ power, sky, angle, rimPower, bounce }, mode) {
      const warm = mode === 'warm'
      sun.color.set(warm ? 0xffbb79 : 0xfff0d7)
      sun.intensity = power
      hemi.color.set(warm ? 0xffe2dc : 0xe1efff)
      hemi.intensity = sky
      hemi.groundColor.set(warm ? 0xfcb788 : 0xffdeb0).multiplyScalar(bounce)
      rim.color.set(warm ? 0xffdbad : 0xc5e2ff)
      rim.intensity = rimPower
      rim.position.setFromSphericalCoords(1, Math.PI * 0.39, ((angle + 154) * Math.PI) / 180)
    },
  }
}

export function frame(tree, camera, aspect = 1, span = 0) {
  const box = tree.bounds,
    center = box.getCenter(new T.Vector3()),
    extent = box.getSize(new T.Vector3())
  // Fit the projected silhouette, including off-centre crowns, using a bounded
  // number of vertices. Leave room below the roots for the viewport toolbar.
  const lowPlant = ['crop', 'fern'].includes(plantKind[tree.recipe?.species])
  const elevation =
    tree.recipe?.asset === 'nature'
      ? extent.x + extent.z > extent.y * 2.4
        ? 0.71
        : ['tube', 'barrelSponge'].includes(nature[tree.recipe.species].form)
          ? 0.49
          : ['fungus', 'cactus', 'herb', 'ornamental'].includes(nature[tree.recipe.species].kind)
            ? 0.34
            : 0.19
      : tree.recipe?.asset === 'rock'
        ? 0.58
        : lowPlant
          ? Math.min(0.68, 0.19 + tree.recipe.spread * 0.39)
          : 0.14
  const view = new T.Vector3(0.32, elevation, 1).normalize()
  const right = new T.Vector3().crossVectors(camera.up, view).normalize()
  const up = new T.Vector3().crossVectors(view, right)
  const tan = Math.tan((camera.fov * Math.PI) / 360)
  if (span > 0) {
    const distance = spanDistance(camera, aspect, span)
    camera.position.copy(center).addScaledVector(view, distance)
    camera.near = Math.min(distance * 0.001, extent.length() * 0.002)
    camera.far = Math.max(distance * 12, extent.length() * 3)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.lookAt(center)
    return center
  }
  const points = []
  const point = new T.Vector3()
  for (const mesh of tree.children) {
    const pos = mesh.geometry.attributes.position
    const stride = Math.max(1, Math.floor(pos.count / 14000))
    for (let i = 0; i < pos.count; i += stride) {
      point.fromBufferAttribute(pos, i).sub(center)
      points.push(point.dot(right), point.dot(up), point.dot(view))
    }
  }
  let cx = 0,
    cy = 0,
    distance = extent.length()
  {
    let left = Infinity,
      rightEdge = -Infinity,
      bottom = Infinity,
      top = -Infinity
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i],
        y = points[i + 1],
        z = points[i + 2]
      left = Math.min(left, x - z * tan * aspect * 0.855)
      rightEdge = Math.max(rightEdge, x + z * tan * aspect * 0.855)
      bottom = Math.min(bottom, y - z * tan * 0.735)
      top = Math.max(top, y + z * tan * 0.807)
    }
    cx = (left + rightEdge) / 2
    distance = Math.max((rightEdge - left) / (1.71 * tan * aspect), (top - bottom) / (1.542 * tan))
    cy = (top + bottom) / 2 - 0.036 * distance * tan
  }
  center.addScaledVector(right, cx).addScaledVector(up, cy)
  camera.position.copy(center).addScaledVector(view, distance)
  camera.near = distance * 0.004
  camera.far = distance * 50
  camera.aspect = aspect
  camera.updateProjectionMatrix()
  camera.lookAt(center)
  return center
}

export function floor(scene, sun, renderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.028
  sun.shadow.radius = 2.1
  scene.add(sun.target)
  const plane = new T.PlaneGeometry(500, 500)
  const shadow = new T.Mesh(plane, new T.ShadowMaterial({ opacity: 0.25, depthWrite: false }))
  shadow.receiveShadow = true
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = 1
  const grid = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { fade: { value: 10 } },
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float fade;
   void main(){
    vec2 fw=fwidth(p);vec2 d=abs(fract(p-.5)-.5)/fw;
    float a=1.-min(min(d.x,d.y),1.);
    float v=1.-smoothstep(.16,1.35,length(p)/fade);
    gl_FragColor=vec4(.28,.35,.31,.168*a*v*(1.-smoothstep(.12,.5,max(fw.x,fw.y))));
   }`,
    }),
  )
  grid.rotation.x = -Math.PI / 2
  const contact = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(0.,0.,0.,.66*exp(-r*r*105.)+.23*(1.-smoothstep(0.,.5,r)));}`,
    }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.renderOrder = 2
  scene.add(shadow, grid, contact)
  function adjust(tree, angle, elevation) {
    const p = tree.parameters ?? tree.recipe
    const rock = p.asset === 'rock'
    // Flat debris and trailing plants need a shadow frustum based on their spread.
    const size = p.asset === 'nature' ? tree.bounds.getSize(new T.Vector3()) : null
    const h = size
      ? Math.max(size.x, size.y, size.z)
      : p.height * (rock ? Math.max(1, p.width, p.depth) : 1)
    sun.shadow.normalBias = h * (rock ? 0.001 : 0.00155)
    if (size) contact.scale.set(size.x * 1.28, size.z * 1.28, 1)
    else contact.scale.setScalar(h * (rock ? 1.6 : 0.75))
    grid.material.uniforms.fade.value = h * 1.35
    sun.position.setFromSphericalCoords(
      h * 2,
      Math.PI / 2 - (elevation * Math.PI) / 180,
      (angle * Math.PI) / 180,
    )
    sun.target.position.set(0, (size?.y ?? h) * 0.44, 0)
    sun.position.add(sun.target.position)
    Object.assign(sun.shadow.camera, {
      near: h * 0.15,
      far: h * 4,
      left: -h,
      right: h,
      bottom: -h,
      top: h,
    })
    sun.shadow.camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }
  return { grid, shadow, adjust }
}
export function axes(camera) {
  const items = ['X', 'Y', 'Z'].map((axis, i) => {
    const v = new T.Vector3().setComponent(i, 1).applyQuaternion(camera.quaternion.clone().invert())
    const x = 38 + v.x * 27,
      y = 38 - v.y * 27,
      c = ['#d96c59', '#329565', '#4987bf'][i]
    return {
      z: v.z,
      html: `<path d="M38 38L${x} ${y}" stroke="${c}" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x}" y="${y + 3.2}" font-weight="650" text-anchor="middle" font-size="9" fill="#ffffff">${axis}</text>`,
    }
  })
  return (
    '<svg viewBox="0 0 76 76">' +
    items
      .sort((a, b) => a.z - b.z)
      .map((o) => o.html)
      .join('') +
    '</svg>'
  )
}
