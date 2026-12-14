import { defaultGround } from './ground.js'
import { grassPresets, groundSettings } from '../../src/ground.js'
import { spanDistance } from '../framing.js'
import { epiphytePanel, epiphytesFromURL } from '../epiphytes.js'
import { growthPanel, growthFromURL } from '../growth.js'
import { forestDefaults, maxForestTrees } from '../../src/forest/plan.js'
import { assembleForest, needsForestAtlas, groundCoverOnly } from '../../src/forest/render.js'
import { plantKind } from '../../src/catalog.js'
import { forestScene, forestView } from './landscape.js'
import { forestNavigation } from './navigation.js'
import { modelCache } from './cache.js'
import { forestGLB, meshletBundle } from './export.js'
import { download } from '../export.js'
import { closeExportMenu } from '../export-menu.js'
import { section, slider, choice, cardOptions } from '../controls.js'
import { svg } from '../icons.js'
import './style.css'

const $ = (id) => document.getElementById(id)
const fields = [
  ['Instances', 'count', 1, 1, maxForestTrees],
  ['Asset limit', 'speciesLimit', 1, 1, 6],
  ['Variants each', 'variants', 1, 1, 3],
  ['Grouping', 'grouping', 0.01, 0, 1],
  ['Variation', 'variation', 0.01, 0, 1],
  ['Spacing', 'spacing', 0.01, 0.6, 2],
  ['Terrain relief', 'relief', 0.01, 0, 1],
]
const quality = {
  mobile: { detail: 0.023, resolution: 128 },
  game: { detail: 0.12, resolution: 256 },
  high: { detail: 0.32, resolution: 256 },
}

function legend(plan) {
  const counts = new Map()
  for (const instance of plan.instances) {
    const { species } = plan.models[instance.model]
    counts.set(species, (counts.get(species) || 0) + 1)
  }
  $('mix').innerHTML = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, n]) =>
        `<div><span>${name}</span><i style="--share:${(100 * n) / plan.config.count}%"></i><b>${n}</b></div>`,
    )
    .join('')
}

export function forestController({
  openGrass,
  camera,
  controls,
  renderer,
  filters,
  onBuilt,
  setTags,
  syncLibrary,
  notify,
  busy,
  redraw,
}) {
  let ground
  let cache,
    scene,
    forest,
    timer,
    revision = 0,
    view = 'canopy',
    preset = 'game',
    savedPool
  const config = { ...forestDefaults }
  const growth = growthFromURL(new URLSearchParams(location.search))
  if (growth) config.growth = growth
  const epiphytes = epiphytesFromURL(new URLSearchParams(location.search))
  if (epiphytes) config.epiphytes = epiphytes
  const planes = new URLSearchParams(location.search).get('planes')
  if (cardOptions.some(([key]) => key === planes)) config.planes = planes
  const navigation = forestNavigation(camera, controls, renderer.domElement, redraw)
  const seed = $('forestSeed')
  const scaleMenu = $('viewScale')
  // Forest scale is independent of the specimen. Keep the current trail
  // or canopy target and flight direction when selecting a world span.
  let fixedSpan
  function setScale(span) {
    if (!span) return frame('overview')
    if (!forest) return
    const distance = spanDistance(camera, camera.aspect, span)
    fixedSpan = span
    camera.position.sub(controls.target).setLength(distance).add(controls.target)
    camera.near = Math.min(camera.near, distance * 0.01)
    camera.far = Math.max(camera.far, distance + forest.plan.site.radius * 5)
    camera.updateProjectionMatrix()
    controls.minDistance = Math.min(controls.minDistance, distance * 0.25)
    controls.maxDistance = Math.max(controls.maxDistance, distance * 2)
    if (controls.enabled) controls.update()
    navigation.sync()
    redraw()
  }
  function frame(mode = view) {
    view = mode
    fixedSpan = undefined
    scaleMenu.value = mode === 'overview' ? '0' : 'custom'
    scaleMenu.disabled = !forest
    for (const btn of document.querySelectorAll('[data-forest-view]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.forestView === mode))
    if (!forest) return
    controls.target.copy(forestView(forest, camera, view))
    controls.minDistance = Math.min(0.24, forest.plan.site.spacing * 0.2)
    controls.maxDistance = Math.max(
      camera.position.distanceTo(controls.target) * 2,
      forest.plan.site.radius * 5,
    )
    if (controls.enabled) controls.update()
    navigation.frame(forest.plan.site, view)
    redraw()
  }
  function updateCounts() {
    const entry = (icon, n, label) =>
      `<span>${svg(icon)}<strong>${n.toLocaleString('en-US')}</strong> ${label}</span>`
    const { trees, triangles, drawCalls } = forest.stats
    $('stats').innerHTML =
      entry('Trees', trees, 'instances') +
      entry('Triangle', triangles, 'tris') +
      entry('Boxes', drawCalls, 'draws')
  }
  function showStats(time) {
    updateCounts()
    const { meshlets } = forest.stats
    $('timing').textContent = Math.round(time) + ' ms build'
    $('timing').title = meshlets.toLocaleString() + ' instanced meshlets'
    $('status').textContent = 'Forest'
    $('forestInfo').textContent =
      new Set(forest.plan.instances.map((item) => item.model)).size +
      (forest.updateLOD ? ' models · Auto LOD · ' : ' shared models · ') +
      (forest.plan.site.radius * 2).toFixed(forest.plan.site.radius < 1 ? 2 : 0) +
      ' m across'
  }
  function disposeScene() {
    forest?.dispose()
    scene?.dispose()
    scene = forest = null
  }
  function schedule(delay = 120) {
    if (!cache) return
    clearTimeout(timer)
    const id = ++revision
    cache.cancel()
    busy(true)
    $('busy').textContent = 'Planning forest'
    for (const id of ['forestBuffers', 'forestGLB', 'save', 'snap']) $(id).disabled = true
    timer = setTimeout(async () => {
      const start = performance.now()
      try {
        const { tags, species, variant, kind } = filters()
        config.variant = variant
        $('forestGrowth').parentElement.hidden = !(savedPool ?? species).some(
          (name) => plantKind[name] === 'tree',
        )
        $('forestEpiphytes').parentElement.hidden = $('forestGrowth').parentElement.hidden
        for (const btn of document.querySelectorAll('[data-biome]'))
          btn.setAttribute(
            'aria-pressed',
            String(
              btn.dataset.biome
                ? tags.length === 1 && tags[0] === btn.dataset.biome
                : !tags.length && !kind && !variant,
            ),
          )
        const plan = await cache.plan(tags, { ...config, species: savedPool ?? species })
        if (id !== revision) return
        const models = await cache.load(
          plan,
          quality[preset],
          (i, n) => ($('busy').textContent = 'Growing model ' + i + ' / ' + n),
        )
        if (id !== revision) return
        const atlases = needsForestAtlas(plan)
          ? await cache.bake(
              renderer,
              models,
              (i, n) => ($('busy').textContent = 'Baking distant assets ' + i + ' / ' + n),
            )
          : null
        if (id !== revision) return
        const previous = forest?.plan
        // Within a seed family, wind, tint and tree size can change without
        // invalidating the trail, grass, contact shade or shadow target.
        if (
          previous &&
          previous.site.phase === plan.site.phase &&
          previous.site.rockOnly === plan.site.rockOnly &&
          groundCoverOnly(previous) === groundCoverOnly(plan) &&
          previous.site.radius === plan.site.radius &&
          ['count', 'spacing', 'grouping', 'trail', 'relief', 'speciesLimit'].every(
            (key) => previous.config[key] === plan.config[key],
          )
        ) {
          scene.remove(forest)
          forest.dispose()
        } else disposeScene()
        cache.retain(models)
        forest = assembleForest(plan, models, atlases)
        scene ??= forestScene(forest, ground)
        scene.add(forest)
        if (
          !previous ||
          previous.site.radius !== plan.site.radius ||
          previous.site.phase !== plan.site.phase ||
          previous.site.amplitude !== plan.site.amplitude
        )
          frame()
        legend(plan)
        showStats(performance.now() - start)
        for (const id of ['forestBuffers', 'forestGLB', 'save', 'snap']) $(id).disabled = false
        onBuilt()
      } catch (error) {
        if (id !== revision) return
        disposeScene()
        scaleMenu.disabled = true
        cache.retain([])
        $('mix').textContent = ''
        $('stats').textContent = $('timing').textContent = ''
        $('forestInfo').textContent = error.message
        notify(error.message)
      } finally {
        if (id === revision) {
          syncLibrary()
          renderer.shadowMap.needsUpdate = true
          busy(false)
          redraw()
        }
      }
    }, delay)
  }
  function setGround(settings) {
    ground = settings ? groundSettings(settings) : undefined
    if (scene && forest) {
      scene.setGround(forest.plan, ground)
      renderer.shadowMap.needsUpdate = true
      redraw()
      onBuilt()
    }
    panel()
  }
  function panel() {
    const root = $('forestFields')
    root.replaceChildren()
    seed.value = config.seed
    const layout = section(root, 'Distribution', 'Waypoints')
    choice(layout, 'Ground cards', config.planes, [['', 'Preset default'], ...cardOptions], (v) => {
      config.planes = v
      schedule()
    })
    for (const [label, key, step, min, max] of fields) {
      slider(layout, label, key, step, '', config, [min, max], (v) => {
        config[key] = v
        schedule(key === 'count' ? 250 : 120)
      })
      if (key === 'count') {
        const row = layout.lastElementChild
        row.classList.add('treeCount')
        const number = row.querySelector('input[type=number]')
        number.id = 'forestCount'
        number.title = 'Enter an exact tree count from 1 to 100,000'
        const presets = document.createElement('div')
        presets.className = 'countPresets'
        for (const n of [100, 1000, 10000, 50000, maxForestTrees]) {
          const button = document.createElement('button')
          button.textContent = n >= 1000 ? n / 1000 + 'k' : n
          button.title = n.toLocaleString('en-US') + ' instances'
          button.onclick = () => {
            number.value = n
            number.onchange()
          }
          presets.append(button)
        }
        layout.append(presets)
      }
    }
    choice(
      layout,
      'Path',
      config.trail,
      [
        [true, 'Winding trail'],
        [false, 'None'],
      ],
      (v) => {
        config.trail = v
        schedule()
      },
    )
    choice(
      layout,
      'Geometry',
      preset,
      [
        ['mobile', 'Mobile · low poly'],
        ['game', 'Game'],
        ['high', 'High detail'],
      ],
      (v) => {
        preset = v
        schedule()
      },
    )
    const surface = section(root, 'Grass and ground', 'Leaf')
    choice(
      surface,
      'Surface',
      ground?.preset ?? 'auto',
      [['auto', 'Automatic'], ...Object.entries(grassPresets).map(([key, item]) => [key, item.name])],
      (value) => setGround(value === 'auto' ? null : { preset: value, seed: config.seed }),
    )
    const edit = document.createElement('button')
    edit.className = 'grassLaunch'
    edit.textContent = 'Edit grass tile and soil'
    edit.onclick = () => {
      if (forest) openGrass(ground ?? defaultGround(forest.plan))
      else notify('Wait for forest generation to finish.')
    }
    surface.append(edit)
    epiphytePanel(root, config, { forest: true, change: (done) => schedule(done ? 0 : 280) })
    growthPanel(root, config, { forest: true, change: (done) => schedule(done ? 0 : 280) })
  }
  function changeSeed(value) {
    config.seed = value
    seed.value = value
    schedule()
  }
  seed.onchange = () => changeSeed(seed.value && seed.checkValidity() ? +seed.value : config.seed)
  $('related').onclick = () => changeSeed(config.seed % 100 === 99 ? config.seed - 99 : config.seed + 1)
  $('newLayout').onclick = () => changeSeed((config.seed + 100) % 1000000)
  for (const btn of document.querySelectorAll('[data-forest-view]'))
    btn.onclick = () => frame(btn.dataset.forestView)
  for (const btn of document.querySelectorAll('[data-biome]'))
    btn.onclick = () => setTags(btn.dataset.biome ? [btn.dataset.biome] : [])
  $('forestBuffers').onclick = () => {
    closeExportMenu()
    try {
      download(meshletBundle(forest), 'forest-' + config.seed + '-meshlets.zip')
    } catch (error) {
      notify(error.message)
    }
  }
  $('forestGLB').onclick = async () => {
    closeExportMenu()
    if (!forest || $('forestGLB').disabled || document.body.inert) return
    $('forestGLB').disabled = true
    document.body.inert = true
    notify('Preparing forest GLB…', true)
    try {
      const data = await forestGLB(forest, {
        ground: scene.getObjectByName('Ground'),
        progress: (i, n) => notify('Preparing forest model ' + i + ' / ' + n + '…', true),
      })
      download(data, 'forest-' + config.seed + '.glb')
      notify('Forest GLB exported')
    } catch (error) {
      notify('Forest GLB export failed. ' + error.message)
    } finally {
      $('forestGLB').disabled = false
      document.body.inert = false
    }
  }
  return {
    get active() {
      return !!cache
    },
    get scene() {
      return scene
    },
    get forest() {
      return forest
    },
    get moving() {
      return navigation.moving
    },
    update: navigation.update,
    setScale,
    resize() {
      if (fixedSpan) setScale(fixedSpan)
    },
    orbitChanged() {
      if (
        fixedSpan &&
        Math.abs(controls.getDistance() - spanDistance(camera, camera.aspect, fixedSpan)) > 1e-6
      ) {
        fixedSpan = undefined
        scaleMenu.value = 'custom'
      }
    },
    setGround,
    render(time = 0, wind = 0) {
      if (!scene) {
        renderer.clear()
        return
      }
      const r = forest.plan.site.radius
      const offset = Math.max(0, camera.position.length() - 1.65 * r)
      scene.fog.near = 0.75 * r + offset
      scene.fog.far = 3.45 * r + offset
      if (forest.updateLOD?.(camera)) updateCounts()
      scene.updateGround(camera, time, wind)
      renderer.render(scene, camera)
    },
    get name() {
      return 'forest-' + config.seed
    },
    frame,
    filtersChanged() {
      savedPool = undefined
      schedule()
    },
    enter(file, initialSeed, initialCount) {
      ground = file?.ground
      if (file) {
        const { tags, species, preset: qualityName, config: settings } = file
        delete config.epiphytes
        delete config.growth
        Object.assign(config, settings)
        preset = qualityName
        setTags(tags, settings.variant, file.plantKind)
        savedPool = species
      } else if (initialSeed != null && /^\d{1,6}$/.test(initialSeed)) config.seed = +initialSeed
      if (!file && /^\d+$/.test(initialCount) && +initialCount >= 1 && +initialCount <= maxForestTrees)
        config.count = +initialCount
      cache ??= modelCache()
      document.body.classList.add('forest')
      $('forest').classList.add('active')
      $('mesh').classList.remove('active')
      $('status').textContent = 'Forest'
      $('stats').textContent = $('timing').textContent = ''
      panel()
      navigation.enter()
      const start = new URLSearchParams(location.search).get('start')
      frame(['trail', 'overview'].includes(start) ? start : 'canopy')
      schedule(0)
    },
    project() {
      if (!forest || $('save').disabled) return null
      const { tags, species, kind } = filters()
      return {
        kind: 'treegen-forest',
        plantKind: kind,
        version: 1,
        tags,
        species: savedPool ?? species,
        config: { ...config },
        ...(ground && { ground: { ...ground } }),
        preset,
      }
    },
    exit() {
      ++revision
      clearTimeout(timer)
      navigation.exit()
      scaleMenu.disabled = false
      cache.dispose()
      cache = savedPool = null
      disposeScene()
      document.body.classList.remove('forest')
      $('forest').classList.remove('active')
      $('forestInfo').textContent = $('mix').textContent = ''
      $('save').disabled = $('snap').disabled = false
      $('busy').textContent = 'Generating'
      $('timing').textContent = ''
      $('timing').title = ''
      busy(false)
      camera.fov = 28
      syncLibrary()
    },
  }
}
