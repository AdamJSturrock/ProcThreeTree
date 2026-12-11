import * as T from 'three'
export function lights(scene) {
  const hemi = new T.HemisphereLight(0xe3efff, 0xffdec2, 1.52)
  const sun = new T.DirectionalLight(0xfff1d1, 3.28)
  sun.position.set(-6, 10, 5)
  scene.add(hemi, sun)
  return { hemi, sun }
}
export function frame(tree, camera, aspect = 1) {
  const box = tree.bounds,
    center = box.getCenter(new T.Vector3()),
    extent = box.getSize(new T.Vector3())
  const length = 1.23 * Math.max(extent.y, extent.x / aspect, extent.z / aspect)
  const distance = length / (2 * Math.tan((camera.fov * Math.PI) / 360))
  camera.position.copy(center).addScaledVector(new T.Vector3(0.32, 0.14, 1).normalize(), distance)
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
  sun.shadow.radius = 3
  scene.add(sun.target)
  const plane = new T.PlaneGeometry(500, 500)
  const shadow = new T.Mesh(plane, new T.ShadowMaterial({ opacity: 0.37, depthWrite: false }))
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
    gl_FragColor=vec4(.73,.78,.84,.19*a*v*(1.-smoothstep(.12,.5,max(fw.x,fw.y))));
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
      fragmentShader: `varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(0.,0.,0.,.69*exp(-r*r*105.)+.23*(1.-smoothstep(0.,.5,r)));}`,
    }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.renderOrder = 2
  scene.add(shadow, grid, contact)
  function adjust(tree, angle, elevation) {
    const h = tree.recipe.height
    contact.scale.setScalar(h * 0.75)
    grid.material.uniforms.fade.value = h * 1.35
    sun.position.setFromSphericalCoords(
      h * 2,
      Math.PI / 2 - (elevation * Math.PI) / 180,
      (angle * Math.PI) / 180,
    )
    sun.target.position.set(0, h * 0.44, 0)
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
      c = ['#ee8582', '#a9df70', '#78b1fc'][i]
    return {
      z: v.z,
      html: `<path d="M38 38L${x} ${y}" stroke="${c}" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x}" y="${y + 3.2}" font-weight="650" text-anchor="middle" font-size="9" fill="#171a1c">${axis}</text>`,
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
