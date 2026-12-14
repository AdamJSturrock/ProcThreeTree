import * as T from 'three'
import { assetCatalog } from '../src/catalog.js'
import { isRigid } from '../src/nature/catalog.js'
import { effectMaterials } from './effect-material.js'
import { effectParticles } from './effect-particles.js'
import { effectControls } from './effect-controls.js'
import './effects.css'

// Each capture owns its clocks, particle buffers and material variants.
export function effectLayer() {
  const groups = Array.from({ length: 3 }, () => ({ value: new T.Vector4(0, 0, 0, 0) }))
  const uniforms = {
    fxSeason: groups[0],
    fxAir: groups[1],
    fxHarm: groups[2],
    fxPlant: { value: new T.Vector4() },
    fxWoody: { value: 0 },
    fxExtent: { value: 1 },
    fxRoot: { value: new T.Vector3() },
    fxHeight: { value: 1 },
    fxStride: { value: 0 },
    fxTime: { value: 2 },
    fxCycle: { value: new T.Vector2() },
  }
  const materials = effectMaterials(uniforms)
  let geometry, particles
  function bind(tree, model) {
    const crown = tree.children[1].geometry
    if (geometry !== crown) {
      geometry = crown
      particles?.dispose()
      particles = effectParticles(tree, uniforms)
      const item = assetCatalog.find((s) => s.name === tree.recipe.species)
      const size = tree.bounds.getSize(new T.Vector3())
      uniforms.fxExtent.value = Math.max(0.001, size.x, size.y, size.z)
      uniforms.fxHeight.value = size.y / uniforms.fxExtent.value
      tree.bounds.getCenter(uniforms.fxRoot.value).y = tree.bounds.min.y
      const evergreen =
        item.tags.includes('evergreen') ||
        (item.tags.includes('conifer') && !item.tags.includes('deciduous'))
      uniforms.fxWoody.value = Number(item.isTree || item.kind === 'shrub')
      const hasLeaves = crown.index.count > 0 && !isRigid(tree.recipe)
      uniforms.fxPlant.value.set(
        Number(item.isTree && !evergreen),
        Number(evergreen),
        Number(!isRigid(tree.recipe)),
        Number(hasLeaves),
      )
    }
    // Cards and whole plants share one or more large patches. Use a spatial
    // mask there rather than dropping a complete patch with a single leaf.
    const leaf = model.children[1]?.geometry
    const stride =
      leaf &&
      !tree.recipe.asset &&
      !tree.recipe.planes &&
      (leaf.userData.bladeStride ?? leaf.attributes.position.count / model.stats.leaves)
    uniforms.fxStride.value = Number.isInteger(stride) ? stride : 0
  }
  return {
    groups,
    uniforms,
    materials,
    bind,
    get particles() {
      return particles
    },
    dispose() {
      particles?.dispose()
      particles = null
      geometry = null
      materials.dispose()
    },
  }
}

export function modelEffects(renderer, scene, sun, redraw) {
  const layer = effectLayer()
  const { groups, uniforms, materials } = layer
  let shadow, lastTime
  const ui = effectControls(groups, (updateShadows) => {
    if (updateShadows) renderer.shadowMap.needsUpdate = true
    redraw()
  })
  function release() {
    if (!shadow) return
    layer.dispose()
    shadow.dispose()
    shadow = null
  }
  function tick(time, available) {
    ui.enable(available)
    if (!available || !ui.selected) release()
    const elapsed = Math.min(0.08, (time - (lastTime ?? time)) / 1000)
    lastTime = time
    if (ui.active && !ui.paused) {
      uniforms.fxTime.value += elapsed
      redraw()
    }
    return ui.active && !ui.paused
  }
  const size = new T.Vector2()
  function draw(tree, model, render, closeup) {
    if (!ui.active) return render()
    layer.bind(tree, model)
    const { particles } = layer
    const base = sun.shadow
    const update = renderer.shadowMap.needsUpdate
    const { x: w, y: h } = renderer.getSize(size)
    const x = Math.floor(w * ui.split)
    try {
      if (x > 0) {
        renderer.setScissorTest(true)
        renderer.setScissor(0, 0, x, h)
        render()
        renderer.setScissor(x, 0, w - x, h)
      }
      // Keep a clean shadow target for the original half, PNG export and
      // compare mode. Both views use the very same orbit and projection.
      shadow ??= base.clone()
      sun.shadow = shadow
      if (update || !shadow.map) {
        shadow.camera.copy(base.camera)
        shadow.normalBias = base.normalBias
      }
      renderer.shadowMap.needsUpdate =
        update || !shadow.map || (!ui.paused && uniforms.fxHarm.value.z > 0)
      if (!closeup) {
        particles.updateGround()
        scene.add(particles)
      }
      materials.draw(model, render)
    } finally {
      scene.remove(particles)
      sun.shadow = base
      if (x > 0) {
        renderer.setScissorTest(false)
        renderer.setScissor(0, 0, w, h)
      }
    }
  }
  return {
    enable: ui.enable,
    snapshot() {
      return groups.map(({ value }) => value.toArray())
    },
    tick,
    draw,
    get active() {
      return ui.active
    },
  }
}
