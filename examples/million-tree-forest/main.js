import * as T from 'three/webgpu'
import {
  Fn,
  If,
  attribute,
  atomicAdd,
  atomicLoad,
  atomicStore,
  cameraPosition,
  clamp,
  cos,
  cross,
  dot,
  float,
  floor,
  fract,
  hash,
  instanceIndex,
  instancedArray,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  normalGeometry,
  select,
  sin,
  sqrt,
  storage,
  texture,
  uint,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import * as WGL from 'three'
import { createForestModel, bakeImpostor, encodeBC3 } from '../../src/index.js'

const $ = (id) => document.getElementById(id)
const setLoad = (pct, msg) => {
  $('bar').style.width = pct + '%'
  $('loadMsg').textContent = msg
}

const q = new URLSearchParams(location.search)
const state = {
  count: Number(q.get('trees') || 1000000),
  view: q.get('view') || 'valley',
  fly: q.get('fly') !== '0',
  wind: q.get('wind') !== '0',
  tiers: q.get('tiers') === '1',
}

const MAX_TREES = 1000000
const NEAR_CAP_PER_SPECIES = 320
const MID_CAP = 320000
const FAR_CAP = 850000
const WORLD_HALF = 2350
const IMPOSTOR_GRID = 5
const IMPOSTOR_TILE = 128

// Shared deterministic terrain height function (JS + TSL identical!)
function terrainHeightJS(x, z) {
  const riverX = Math.sin(z * 0.0014) * 140 + Math.cos(z * 0.00055) * 90
  const dRiver = Math.abs(x - riverX)
  const valley = Math.min(1, Math.max(0, (dRiver - 38) / 260))
  const vSmooth = valley * valley * (3 - 2 * valley)
  const hills =
    Math.sin(x * 0.0022 + 0.4) * Math.cos(z * 0.002 - 0.3) * 58 +
    Math.sin(x * 0.0051 - z * 0.0044) * 24 +
    Math.cos(x * 0.011 + z * 0.009) * 8
  const rim = Math.pow(Math.min(1, Math.hypot(x, z) / 2600), 2.2) * 140
  return (hills * 0.55 + 34 + rim) * vSmooth
}

function terrainHeightTSL(x, z) {
  const riverX = sin(z.mul(0.0014)).mul(140).add(cos(z.mul(0.00055)).mul(90))
  const dRiver = x.sub(riverX).abs()
  const valley = clamp(dRiver.sub(38).div(260), 0, 1)
  const vSmooth = valley.mul(valley).mul(float(3).sub(valley.mul(2)))
  const hills = sin(x.mul(0.0022).add(0.4))
    .mul(cos(z.mul(0.002).sub(0.3)))
    .mul(58)
    .add(sin(x.mul(0.0051).sub(z.mul(0.0044))).mul(24))
    .add(cos(x.mul(0.011).add(z.mul(0.009))).mul(8))
  const dist = sqrt(x.mul(x).add(z.mul(z)))
  const rim = clamp(dist.div(2600), 0, 1).pow(2.2).mul(140)
  return hills.mul(0.55).add(34).add(rim).mul(vSmooth)
}

function riverGapTSL(x, z) {
  const riverX = sin(z.mul(0.0014)).mul(140).add(cos(z.mul(0.00055)).mul(90))
  return x.sub(riverX).abs()
}

// ── Bake 3 ProcThreeTree species + BC3 impostor atlases on offscreen WebGL2 ──
function buildSpeciesAssets() {
  const specs = [
    { species: 'Norway Spruce', seed: 101 },
    { species: 'Scots Pine', seed: 207 },
    { species: 'English Oak', seed: 413 },
  ]
  const offscreen = new WGL.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false })
  offscreen.setSize(16, 16)

  const atlasSize = IMPOSTOR_GRID * IMPOSTOR_TILE
  const bc3LayerBytes = (atlasSize / 4) * (atlasSize / 4) * 16
  const rgbaLayerBytes = atlasSize * atlasSize * 4
  const colourBC3All = new Uint8Array(bc3LayerBytes * specs.length)
  const colourRGBAAll = new Uint8Array(rgbaLayerBytes * specs.length)
  const surfaceRGBAAll = new Uint8Array(rgbaLayerBytes * specs.length)

  const speciesData = []
  for (let s = 0; s < specs.length; s++) {
    setLoad(18 + s * 18, `Generating ${specs[s].species} + baking BC3 impostor…`)
    const tree = createForestModel(specs[s], { detail: 0.045, resolution: 128, meshlets: false })
    const atlas = bakeImpostor(offscreen, tree, {
      system: 'depth',
      grid: IMPOSTOR_GRID,
      tile: IMPOSTOR_TILE,
      supersample: 1,
    })
    const colourRGBA = new Uint8Array(rgbaLayerBytes)
    const surfaceRGBA = new Uint8Array(rgbaLayerBytes)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, atlasSize, atlasSize, colourRGBA, 0, 0)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, atlasSize, atlasSize, surfaceRGBA, 0, 1)
    const colourBC3 = encodeBC3(colourRGBA, atlasSize, atlasSize, { premultiplied: true })

    colourBC3All.set(colourBC3, s * bc3LayerBytes)
    colourRGBAAll.set(colourRGBA, s * rgbaLayerBytes)
    surfaceRGBAAll.set(surfaceRGBA, s * rgbaLayerBytes)

    // Compute true average canopy linear albedo & coverage from baked pixels for Tier 2 horizon splats
    let rSum = 0,
      gSum = 0,
      bSum = 0,
      wSum = 0
    for (let i = 0; i < colourRGBA.length; i += 4) {
      const a = colourRGBA[i + 3] / 255
      if (a > 0.25) {
        const rr = colourRGBA[i] / (255 * a)
        const gg = colourRGBA[i + 1] / (255 * a)
        const bb = colourRGBA[i + 2] / (255 * a)
        rSum += rr * rr * a
        gSum += gg * gg * a
        bSum += bb * bb * a
        wSum += a
      }
    }
    const avgRgb = wSum > 0 ? [rSum / wSum, gSum / wSum, bSum / wSum] : [0.12, 0.24, 0.09]
    const h = tree.bounds.max.y - tree.bounds.min.y
    speciesData.push({
      name: specs[s].species,
      tree,
      height: h,
      center: atlas.center.clone(),
      radius: atlas.radius,
      avgRgb,
    })
    atlas.dispose()
  }
  offscreen.dispose()
  return {
    speciesData,
    atlasSize,
    colourBC3All,
    colourRGBAAll,
    surfaceRGBAAll,
    bc3TotalBytes: colourBC3All.byteLength,
    rawTotalBytes: colourRGBAAll.byteLength,
  }
}

async function main() {
  if (!navigator.gpu) {
    setLoad(100, 'WebGPU is required for this 1,000,000-tree compute showcase (try Chrome, Edge, or Safari 26+).')
    return
  }

  setLoad(10, 'Initialising Three.js r187 WebGPU…')
  const renderer = new T.WebGPURenderer({ antialias: true, trackTimestamp: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  document.body.appendChild(renderer.domElement)
  await renderer.init()
  const hasTimestamps = renderer.backend.hasFeature?.('timestamp-query') ?? false
  const hasBC = renderer.backend.hasFeature?.('texture-compression-bc') ?? false

  const assets = buildSpeciesAssets()
  const { speciesData, atlasSize, colourBC3All, colourRGBAAll, surfaceRGBAAll } = assets
  const S = speciesData.length

  setLoad(76, 'Uploading BC3 impostor array & terrain…')

  // Upload colour+coverage atlas as CompressedArrayTexture (BC3 — 4x smaller!) or DataArrayTexture fallback
  let colourArrayTex
  if (hasBC) {
    colourArrayTex = new T.CompressedArrayTexture(
      [{ data: colourBC3All, width: atlasSize, height: atlasSize }],
      atlasSize,
      atlasSize,
      S,
    )
    colourArrayTex.format = T.RGBA_S3TC_DXT5_Format
  } else {
    colourArrayTex = new T.DataArrayTexture(colourRGBAAll, atlasSize, atlasSize, S)
  }
  colourArrayTex.minFilter = colourArrayTex.magFilter = T.LinearFilter
  colourArrayTex.generateMipmaps = false
  colourArrayTex.flipY = false
  colourArrayTex.needsUpdate = true

  const surfaceArrayTex = new T.DataArrayTexture(surfaceRGBAAll, atlasSize, atlasSize, S)
  surfaceArrayTex.minFilter = surfaceArrayTex.magFilter = T.LinearFilter
  surfaceArrayTex.generateMipmaps = false
  surfaceArrayTex.flipY = false
  surfaceArrayTex.needsUpdate = true

  // ── Scene, Lighting & Sky ─────────────────────────────────────────────────
  const scene = new T.Scene()
  const fogColor = new T.Color(0x9ab8d4)
  scene.background = fogColor
  scene.fog = new T.FogExp2(0x9ab8d4, 0.00038)

  const sunDir = new T.Vector3(-0.58, 0.62, 0.52).normalize()
  const sunCol = new T.Color(0xfff1d6)
  const skyCol = new T.Color(0xd2e7ff)
  const groundCol = new T.Color(0x464e34)

  const hemi = new T.HemisphereLight(skyCol, groundCol, 1.25)
  const sun = new T.DirectionalLight(sunCol, 2.75)
  sun.position.copy(sunDir).multiplyScalar(300)
  scene.add(hemi, sun)

  // Rolling valley terrain mesh matching terrainHeightJS, with crisp per-pixel river & bank TSL shading
  {
    const segs = 220
    const geo = new T.PlaneGeometry(WORLD_HALF * 2.35, WORLD_HALF * 2.35, segs, segs)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeightJS(pos.getX(i), pos.getZ(i)))
    geo.computeVertexNormals()
    const mat = new T.MeshStandardNodeMaterial({ roughness: 0.94, metalness: 0.0 })
    const wp = varying(positionGeometry)
    mat.colorNode = Fn(() => {
      const dRiv = riverGapTSL(wp.x, wp.z)
      const elev = clamp(wp.y.div(160), 0, 1)
      const grass = vec3(
        float(0.14).add(elev.mul(0.08)),
        float(0.22).add(elev.mul(0.04)),
        float(0.09).add(elev.mul(0.05)),
      )
      const bank = vec3(0.21, 0.27, 0.14)
      const water = vec3(0.1, 0.25, 0.37)
      const shimmer = sin(wp.x.mul(0.18).add(wp.z.mul(0.12)).add(u.time.mul(1.2))).mul(0.018)
      const waterShaded = water.add(vec3(shimmer, shimmer.mul(1.2), shimmer.mul(1.5)))
      const bankMix = clamp(dRiv.sub(26).div(22), 0, 1)
      const forestMix = clamp(dRiv.sub(44).div(24), 0, 1)
      const land = mix(bank, grass, forestMix)
      return vec4(mix(waterShaded, land, bankMix), 1)
    })()
    const terrain = new T.Mesh(geo, mat)
    scene.add(terrain)
  }

  // ── Shared GPU Uniforms ───────────────────────────────────────────────────
  const u = {
    count: uniform(state.count),
    gridSide: uniform(Math.ceil(Math.sqrt(state.count))),
    focal: uniform(800),
    time: uniform(0),
    windStrength: uniform(state.wind ? 0.7 : 0),
    showTiers: uniform(state.tiers ? 1 : 0),
    camPos: uniform(new T.Vector3()),
    sunDir: uniform(sunDir.clone()),
    sunCol: uniform(sunCol.clone().multiplyScalar(2.75)),
    skyCol: uniform(skyCol.clone().multiplyScalar(1.25)),
    groundCol: uniform(groundCol.clone().multiplyScalar(1.25)),
    fogCol: uniform(fogColor.clone()),
    fogDensity: uniform(0.00038),
    planes: Array.from({ length: 6 }, () => uniform(new T.Vector4())),
  }

  const spHeights = uniformArray(speciesData.map((d) => d.height))
  const spCenters = uniformArray(speciesData.map((d) => d.center))
  const spRadii = uniformArray(speciesData.map((d) => d.radius))
  const spAvgCols = uniformArray(speciesData.map((d) => new T.Vector3(...d.avgRgb)))

  // Deterministic GPU tree placement from instanceIndex (0 bytes of CPU matrix upload!)
  const treePose = (id) => {
    const side = u.gridSide.toVar()
    const gx = float(id.mod(side))
    const gz = float(id.div(side))
    const step = float(WORLD_HALF * 2).div(side)
    const jx = hash(id.mul(uint(17)).add(uint(3))).sub(0.5).mul(step.mul(0.88))
    const jz = hash(id.mul(uint(31)).add(uint(11))).sub(0.5).mul(step.mul(0.88))
    const x = gx.add(0.5).mul(step).sub(WORLD_HALF).add(jx)
    const z = gz.add(0.5).mul(step).sub(WORLD_HALF).add(jz)
    const y = terrainHeightTSL(x, z)
    const yaw = hash(id.mul(uint(43)).add(uint(7))).mul(Math.PI * 2)
    const scale = hash(id.mul(uint(59)).add(uint(19))).mul(0.52).add(0.76)
    const spHash = hash(id.mul(uint(73)).add(uint(29)))
    const sp = select(spHash.lessThan(0.45), uint(0), select(spHash.lessThan(0.78), uint(1), uint(2)))
    const tint = hash(id.mul(uint(89)).add(uint(5))).mul(0.32).add(0.82)
    return { x, y, z, yaw, scale, sp, tint }
  }

  // ── GPU Storage Buffers & Atomic Counters ─────────────────────────────────
  // Counters: [0..S-1] = near species counts, [S] = mid BC3 impostors, [S+1] = far splats
  const MID_C = S
  const FAR_C = S + 1
  const COUNTER_COUNT = S + 2
  const counterAttr = new T.StorageBufferAttribute(new Uint32Array(COUNTER_COUNT), 1)
  const counters = storage(counterAttr, 'uint', COUNTER_COUNT).toAtomic()
  const nearLists = Array.from({ length: S }, () => instancedArray(NEAR_CAP_PER_SPECIES, 'uint'))
  const midList = instancedArray(MID_CAP, 'uint')
  const farList = instancedArray(FAR_CAP, 'uint')

  const resetPass = Fn(() => {
    for (let i = 0; i < COUNTER_COUNT; i++) atomicStore(counters.element(uint(i)), uint(0))
  })().compute(1)

  const sortPass = Fn(() => {
    const id = instanceIndex
    If(id.lessThan(u.count), () => {
      const p = treePose(id)
      // Keep the winding valley river & banks open
      const dRiver = riverGapTSL(p.x, p.z)
      If(dRiver.greaterThan(44), () => {
        const spC = spCenters.element(p.sp)
        const rad = spRadii.element(p.sp).mul(p.scale)
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)

        // 6-plane frustum culling
        const vis = float(1).toVar()
        for (let k = 0; k < 6; k++) {
          const pl = u.planes[k]
          If(dot(pl.xyz, center).add(pl.w).lessThan(rad.negate()), () => {
            vis.assign(0)
          })
        }

        If(vis.greaterThan(0.5), () => {
          const dist = max(float(1), center.sub(u.camPos).length())
          const px = spHeights.element(p.sp).mul(p.scale).mul(u.focal).div(dist)

          // Tier 0: Full-3D ProcThreeTree meshes up close
          If(px.greaterThanEqual(135), () => {
            const slot = atomicAdd(counters.element(p.sp), uint(1)).toVar()
            If(slot.lessThan(uint(NEAR_CAP_PER_SPECIES)), () => {
              for (let s = 0; s < S; s++) {
                If(p.sp.equal(uint(s)), () => {
                  nearLists[s].element(slot).assign(id)
                })
              }
            }).Else(() => {
              // Overflow falls back seamlessly to mid BC3 impostor!
              const mSlot = atomicAdd(counters.element(uint(MID_C)), uint(1)).toVar()
              If(mSlot.lessThan(uint(MID_CAP)), () => {
                midList.element(mSlot).assign(id)
              })
            })
          })
            .ElseIf(px.greaterThanEqual(14.0), () => {
              // Tier 1: Relightable BC3 depth impostors (1 draw call for all species)
              const mSlot = atomicAdd(counters.element(uint(MID_C)), uint(1)).toVar()
              If(mSlot.lessThan(uint(MID_CAP)), () => {
                midList.element(mSlot).assign(id)
              })
            })
            .Else(() => {
              // Tier 2: Far horizon canopy splats (1 draw call up to 1M trees)
              const fSlot = atomicAdd(counters.element(uint(FAR_C)), uint(1)).toVar()
              If(fSlot.lessThan(uint(FAR_CAP)), () => {
                farList.element(fSlot).assign(id)
              })
            })
        })
      })
    })
  })().compute(MAX_TREES)

  // ── Indirect Draw Registry ────────────────────────────────────────────────
  const draws = []
  const registerIndirect = (mesh, counterIdx, cap) => {
    const geo = mesh.geometry
    draws.push({ geometry: geo, counterIdx, cap, indexCount: geo.index.count })
    mesh.frustumCulled = false
    scene.add(mesh)
  }

  const readBuf = (node, cap) => storage(node.value, 'uint', cap).toReadOnly()

  // ── TIER 0: Full-3D ProcThreeTree Models (3 species x bark + leaf) ────────
  for (let s = 0; s < S; s++) {
    const sp = speciesData[s]
    const listRead = readBuf(nearLists[s], NEAR_CAP_PER_SPECIES)
    for (const part of sp.tree.children) {
      if (!part.isMesh || !part.geometry.index?.count) continue
      const isLeaf = part.name === 'leaf'
      const geo = part.geometry.clone()
      const srcMat = part.material
      const mat = new T.MeshStandardNodeMaterial({
        normalMap: srcMat.normalMap ?? null,
        roughnessMap: srcMat.roughnessMap ?? null,
        aoMap: srcMat.aoMap ?? null,
        roughness: 0.9,
        metalness: 0,
        alphaTest: isLeaf ? 0.43 : 0,
        side: isLeaf ? T.DoubleSide : T.FrontSide,
        vertexColors: false,
      })

      const treeId = listRead.element(instanceIndex)
      const p = treePose(treeId)
      const cs = cos(p.yaw)
      const sn = sin(p.yaw)

      // Transform local tree vertex into world space + live TSL wind sway!
      mat.positionNode = Fn(() => {
        const lp = positionGeometry.toVar()
        const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(p.scale)
        const ry = lp.y.mul(p.scale)
        const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(p.scale)
        const wp = vec3(p.x.add(rx), p.y.add(ry), p.z.add(rz)).toVar()
        If(u.windStrength.greaterThan(0), () => {
          const w = clamp(lp.y.div(Math.max(0.1, sp.height)), 0, 1)
          const phase = dot(vec2(p.x, p.z), vec2(0.17, 0.23))
          const sway = u.windStrength
            .mul(w)
            .mul(w)
            .mul(sin(u.time.mul(1.8).add(phase)).mul(0.28).add(0.18))
          wp.x.addAssign(sway)
          wp.z.addAssign(sway.mul(0.45))
        })
        return wp
      })()

      // Rotate normal to match tree yaw
      mat.normalNode = Fn(() => {
        const n = normalGeometry
        return normalize(vec3(n.x.mul(cs).add(n.z.mul(sn)), n.y, n.z.mul(cs).sub(n.x.mul(sn))))
      })()

      const tex = texture(srcMat.map, uv())
      const vCol = attribute('color', 'vec3')
      const tint = varying(p.tint)
      const tierCol = vec3(0.23, 0.89, 0.49)
      const baseRgb = isLeaf ? tex.rgb.mul(vCol).mul(tint) : tex.rgb.mul(vCol)
      mat.colorNode = vec4(mix(baseRgb, tierCol, u.showTiers.mul(0.75)), tex.a)

      const mesh = new T.Mesh(geo, mat)
      registerIndirect(mesh, s, NEAR_CAP_PER_SPECIES)
    }
  }

  // ── TIER 1: Relightable BC3 Impostors (1 SINGLE draw call for ALL species) ─
  {
    const midRead = readBuf(midList, MID_CAP)
    const geo = new T.PlaneGeometry(2, 2)
    const mat = new T.MeshBasicNodeMaterial({
      side: T.FrontSide,
      alphaTest: 0.36,
      alphaToCoverage: false,
      fog: false,
    })

    const treeId = midRead.element(instanceIndex)
    const p = treePose(treeId)
    const spC = spCenters.element(p.sp)
    const rad = spRadii.element(p.sp).mul(p.scale)
    const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)
    const toCam = normalize(cameraPosition.sub(center)).toVar()
    const right = normalize(cross(vec3(0, 1, 0), toCam)).toVar()
    const up = cross(toCam, right)

    // Transform view ray into tree's yaw-rotated capture space for hemisphere grid lookup
    const cs = cos(p.yaw)
    const sn = sin(p.yaw)
    const localRay = normalize(
      vec3(toCam.x.mul(cs).sub(toCam.z.mul(sn)), max(float(0.001), toCam.y), toCam.x.mul(sn).add(toCam.z.mul(cs))),
    )
    const l1 = localRay.x.abs().add(localRay.y.abs()).add(localRay.z.abs())
    const oct = localRay.div(l1)
    const gridPos = vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1)
    const tileId = floor(gridPos.add(0.5))

    // Slight wind lean on impostor top corners
    const windShift = select(
      u.windStrength.greaterThan(0),
      u.windStrength.mul(sin(u.time.mul(1.8).add(dot(vec2(p.x, p.z), vec2(0.17, 0.23)))).mul(0.12).add(0.08)).mul(positionGeometry.y.mul(0.5).add(0.5)),
      float(0),
    )

    mat.positionNode = center
      .add(right.mul(positionGeometry.x.mul(rad).add(windShift)))
      .add(up.mul(positionGeometry.y.mul(rad)))

    const vUv = varying(uv())
    const vTile = varying(tileId)
    const vSpecies = varying(p.sp).setInterpolation('flat', 'either')
    const vYaw = varying(p.yaw)
    const vTint = varying(p.tint)
    const vDist = varying(cameraPosition.sub(center).length())

    mat.colorNode = Fn(() => {
      const pad = 0.5 / IMPOSTOR_TILE
      const tileUv = clamp(vUv, vec2(pad), vec2(1 - pad)).add(vTile).div(IMPOSTOR_GRID)
      const cSample = texture(colourArrayTex, tileUv).depth(vSpecies)
      const sSample = texture(surfaceArrayTex, tileUv).depth(vSpecies)
      const alpha = cSample.a
      const safeA = max(alpha, 0.004)
      // Undo premultiplication and sqrt gamma from ProcThreeTree's impostor bake
      const alb = cSample.rgb.div(safeA)
      const linearAlb = alb.mul(alb).mul(vTint)

      // Unfold octahedral normal from surface.rg and rotate by tree yaw into world space
      const enc = sSample.rg.div(safeA).mul(2).sub(1)
      const nz = float(1).sub(enc.x.abs()).sub(enc.y.abs())
      const fold = max(float(0), nz.negate())
      const nx = enc.x.sub(select(enc.x.greaterThanEqual(0), fold, fold.negate()))
      const ny = enc.y.sub(select(enc.y.greaterThanEqual(0), fold, fold.negate()))
      const nLoc = normalize(vec3(nx, ny, nz))
      const cY = cos(vYaw)
      const sY = sin(vYaw)
      const nWorld = normalize(vec3(nLoc.x.mul(cY).add(nLoc.z.mul(sY)), nLoc.y, nLoc.z.mul(cY).sub(nLoc.x.mul(sY))))

      // Relight with sun + sky hemisphere + distance fog
      const nl = max(float(0), dot(nWorld, u.sunDir))
      const back = max(float(0), dot(nWorld, u.sunDir).negate()).mul(0.22)
      const hemiL = mix(u.groundCol, u.skyCol, nWorld.y.mul(0.5).add(0.5))
      const directL = u.sunCol.mul(nl.mul(0.78).add(0.12).add(back))
      const lit = linearAlb.mul(hemiL.add(directL)).mul(0.31831)

      const fogFactor = float(1).sub(u.fogDensity.mul(vDist).mul(u.fogDensity.mul(vDist)).negate().exp())
      const finalRgb = mix(lit, u.fogCol, clamp(fogFactor, 0, 1))
      const tierCol = vec3(0.96, 0.76, 0.27)
      return vec4(mix(finalRgb, tierCol, u.showTiers.mul(0.75)), alpha)
    })()

    const mesh = new T.Mesh(geo, mat)
    registerIndirect(mesh, MID_C, MID_CAP)
  }

  // ── TIER 2: Far Horizon Canopy Splats (1 SINGLE draw call up to 1M trees) ─
  {
    const farRead = readBuf(farList, FAR_CAP)
    const geo = new T.PlaneGeometry(2, 2)
    const mat = new T.MeshBasicNodeMaterial({
      side: T.FrontSide,
      alphaTest: 0.45,
      fog: false,
    })

    const treeId = farRead.element(instanceIndex)
    const p = treePose(treeId)
    const spC = spCenters.element(p.sp)
    const rad = spRadii.element(p.sp).mul(p.scale)
    const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)
    const dist = max(float(1), cameraPosition.sub(center).length())
    // Guarantee at least ~1.25 px footprint so distant ridges read lush and solid
    const minWorld = dist.mul(1.3).div(u.focal)
    const rFinal = max(rad.mul(0.78), minWorld)

    const toCam = normalize(cameraPosition.sub(center)).toVar()
    const right = normalize(cross(vec3(0, 1, 0), toCam)).toVar()
    const up = cross(toCam, right)
    mat.positionNode = center.add(right.mul(positionGeometry.x.mul(rFinal))).add(up.mul(positionGeometry.y.mul(rFinal)))

    const vUv = varying(uv())
    const vBase = varying(spAvgCols.element(p.sp).mul(p.tint))
    const vDist = varying(dist)

    mat.colorNode = Fn(() => {
      const d = vUv.sub(0.5).mul(2)
      const r2 = dot(d, d)
      const alpha = float(1).sub(r2)
      // Simple hemisphere-shaded rounded canopy dot
      const nz = sqrt(max(float(0.01), float(1).sub(min(float(1), r2))))
      const fakeN = normalize(vec3(d.x.mul(0.6), d.y.mul(0.6).add(0.45), nz))
      const nl = max(float(0), dot(fakeN, u.sunDir))
      const hemiL = mix(u.groundCol, u.skyCol, fakeN.y.mul(0.5).add(0.5))
      const directL = u.sunCol.mul(nl.mul(0.72).add(0.18))
      const lit = vBase.mul(hemiL.add(directL)).mul(0.31831)
      const fogFactor = float(1).sub(u.fogDensity.mul(vDist).mul(u.fogDensity.mul(vDist)).negate().exp())
      const finalRgb = mix(lit, u.fogCol, clamp(fogFactor, 0, 1))
      const tierCol = vec3(0.36, 0.71, 1.0)
      return vec4(mix(finalRgb, tierCol, u.showTiers.mul(0.75)), alpha)
    })()

    const mesh = new T.Mesh(geo, mat)
    registerIndirect(mesh, FAR_C, FAR_CAP)
  }

  // ── Indirect Args Buffer + Finish Pass ────────────────────────────────────
  const indirectArgs = new T.IndirectStorageBufferAttribute(new Uint32Array(draws.length * 5), 1)
  draws.forEach((d, i) => {
    indirectArgs.array[i * 5] = d.indexCount
    d.geometry.setIndirect(indirectArgs, i * 20)
  })
  const argNodes = storage(indirectArgs, 'uint', indirectArgs.count)
  const finishPass = Fn(() => {
    draws.forEach((d, i) => {
      argNodes.element(i * 5 + 1).assign(min(atomicLoad(counters.element(uint(d.counterIdx))), uint(d.cap)))
    })
  })().compute(1)

  // ── Camera & Views ────────────────────────────────────────────────────────
  const camera = new T.PerspectiveCamera(48, innerWidth / innerHeight, 1, 7500)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.maxPolarAngle = Math.PI * 0.485
  controls.addEventListener('start', () => {
    state.fly = false
    syncButtons()
  })

  function applyView(v) {
    state.view = v
    if (v === 'valley') {
      camera.position.set(18, 95, 520)
      controls.target.set(-20, 42, -180)
    } else if (v === 'canopy') {
      camera.position.set(62, 54, 185)
      controls.target.set(95, 36, -60)
    } else {
      camera.position.set(0, 320, 1550)
      controls.target.set(0, 40, -500)
    }
    controls.update()
  }
  applyView(state.view)

  setLoad(92, 'Compiling WebGPU compute & render pipelines…')
  await renderer.compileAsync(scene, camera)
  $('loading').style.display = 'none'

  function syncButtons() {
    document.querySelectorAll('#hud button[data-k]').forEach((b) => {
      const k = b.dataset.k,
        v = b.dataset.v
      b.classList.toggle('on', v === 'toggle' ? !!state[k] : String(state[k]) === v)
    })
    $('legend').classList.toggle('show', state.tiers)
    $('mTrees').textContent = state.count >= 1e6 ? '1.0M' : state.count / 1e3 + 'k'
  }
  syncButtons()

  document.querySelectorAll('#hud button[data-k]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.k,
        v = b.dataset.v
      if (v === 'toggle') state[k] = !state[k]
      else if (k === 'count') {
        state.count = Number(v)
        u.count.value = state.count
        u.gridSide.value = Math.ceil(Math.sqrt(state.count))
      } else if (k === 'view') applyView(v)
      u.windStrength.value = state.wind ? 0.7 : 0
      u.showTiers.value = state.tiers ? 1 : 0
      syncButtons()
    }),
  )

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
  })

  // ── Frame Loop + Non-blocking GPU Stats ───────────────────────────────────
  const frustum = new T.Frustum()
  const projView = new T.Matrix4()
  let last = performance.now()
  let flyT = 0
  let frameNo = 0
  let readingCounters = false
  let liveCounts = { near: 0, mid: 0, far: 0 }
  const dts = []
  const gpus = []
  const cpus = []
  let hudAccum = 0

  const median = (a) => {
    if (!a.length) return NaN
    const s = [...a].sort((x, y) => x - y)
    return s[s.length >> 1]
  }

  function frame(now) {
    const rawDt = now - last
    const dt = Math.min(0.05, rawDt / 1000)
    last = now
    if (frameNo > 5) {
      dts.push(rawDt)
      if (dts.length > 90) dts.shift()
    }

    if (state.fly) {
      flyT += dt
      if (state.view === 'valley') {
        const z = 520 - ((flyT * 38) % 1400)
        const riverX = Math.sin(z * 0.0014) * 140 + Math.cos(z * 0.00055) * 90
        const aheadZ = z - 240
        const aheadX = Math.sin(aheadZ * 0.0014) * 140 + Math.cos(aheadZ * 0.00055) * 90
        camera.position.set(riverX + Math.sin(flyT * 0.3) * 35, 88 + Math.sin(flyT * 0.4) * 12, z)
        controls.target.set(aheadX, 42, aheadZ)
      } else if (state.view === 'canopy') {
        const a = flyT * 0.12
        const cx = 140 + Math.sin(a) * 180
        const cz = 120 + Math.cos(a) * 180
        const cy = terrainHeightJS(cx, cz) + 26
        camera.position.set(cx, cy, cz)
        controls.target.set(cx + Math.cos(a) * 120, cy - 4, cz - Math.sin(a) * 120)
      } else {
        const a = flyT * 0.08
        camera.position.set(Math.sin(a) * 1500, 310 + Math.sin(a * 2) * 40, Math.cos(a) * 1500)
        controls.target.set(0, 45, 0)
      }
    }
    controls.update()
    camera.updateMatrixWorld()

    // Update GPU frustum planes & camera uniforms
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projView, camera.coordinateSystem, camera.reversedDepth)
    for (let k = 0; k < 6; k++) {
      const pl = frustum.planes[k]
      u.planes[k].value.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant)
    }
    u.camPos.value.copy(camera.position)
    u.focal.value = (innerHeight * 0.5) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
    u.time.value = now * 0.001

    const t0 = performance.now()
    renderer.compute([resetPass, sortPass, finishPass])
    renderer.render(scene, camera)
    cpus.push(performance.now() - t0)
    if (cpus.length > 90) cpus.shift()

    if (hasTimestamps) {
      Promise.all([renderer.resolveTimestampsAsync('render'), renderer.resolveTimestampsAsync('compute')])
        .then(([rt, ct]) => {
          if (rt != null) {
            gpus.push(rt + (ct || 0))
            if (gpus.length > 90) gpus.shift()
          }
        })
        .catch(() => {})
    }

    if (++frameNo % 20 === 0 && !readingCounters) {
      readingCounters = true
      renderer
        .getArrayBufferAsync(counterAttr)
        .then((buf) => {
          const arr = new Uint32Array(buf)
          let near = 0
          for (let s = 0; s < S; s++) near += Math.min(arr[s], NEAR_CAP_PER_SPECIES)
          liveCounts = {
            near,
            mid: Math.min(arr[MID_C], MID_CAP),
            far: Math.min(arr[FAR_C], FAR_CAP),
          }
        })
        .catch(() => {})
        .finally(() => {
          readingCounters = false
        })
    }

    if ((hudAccum += dt) > 0.25) {
      hudAccum = 0
      const fps = dts.length ? 1000 / median(dts) : 0
      const gpuMs = gpus.length ? median(gpus) : null
      const cpuMs = cpus.length ? median(cpus) : 0
      const drawn = liveCounts.near + liveCounts.mid + liveCounts.far
      const culled = Math.max(0, state.count - drawn)
      $('mFps').textContent = fps ? fps.toFixed(0) : '--'
      $('mGpu').textContent = gpuMs != null ? gpuMs.toFixed(1) : '--'
      const atlasKB = Math.round((hasBC ? assets.bc3TotalBytes : assets.rawTotalBytes) / 1024)
      const rawKB = Math.round(assets.rawTotalBytes / 1024)
      $('details').textContent = [
        `near 3D meshes  ${liveCounts.near.toLocaleString().padStart(9)}  (6 draws)`,
        `mid BC3 impost. ${liveCounts.mid.toLocaleString().padStart(9)}  (1 draw)`,
        `far splats      ${liveCounts.far.toLocaleString().padStart(9)}  (1 draw)`,
        `frustum culled  ${culled.toLocaleString().padStart(9)}`,
        `cpu ${cpuMs.toFixed(2)} ms · 9 draws · ${hasBC ? `BC3 ${atlasKB}KB (4x < ${rawKB}KB)` : `RGBA ${rawKB}KB`}`,
      ].join('\n')
      window.__showcaseStats = {
        count: state.count,
        fps: +fps.toFixed(1),
        cpuMs: +cpuMs.toFixed(2),
        gpuMs: gpuMs != null ? +gpuMs.toFixed(2) : null,
        drawCalls: renderer.info.render.drawCalls,
        hasBC,
        atlasKB,
        rawKB,
        ...liveCounts,
        culled,
      }
    }
  }

  window.__setShowcase = (opts) => {
    if (opts.count != null) {
      state.count = opts.count
      u.count.value = state.count
      u.gridSide.value = Math.ceil(Math.sqrt(state.count))
    }
    if (opts.view) applyView(opts.view)
    if (opts.fly != null) state.fly = opts.fly
    if (opts.wind != null) {
      state.wind = opts.wind
      u.windStrength.value = state.wind ? 0.7 : 0
    }
    if (opts.tiers != null) {
      state.tiers = opts.tiers
      u.showTiers.value = state.tiers ? 1 : 0
    }
    dts.length = gpus.length = cpus.length = 0
    syncButtons()
  }

  renderer.setAnimationLoop(frame)
}

main().catch((e) => {
  console.error(e)
  setLoad(100, 'Error: ' + (e?.message || e))
})
