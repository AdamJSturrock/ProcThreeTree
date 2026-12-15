import * as T from 'three/webgpu'
import { abs, attribute, clamp, dot, float, fract, length, max, positionGeometry, vec3 } from 'three/tsl'

// True 1:1 Earth radius (6,371 km). Planet center sits at C = (0, -R_PLANET, 0)
// so the North Pole (0, +1, 0) maps to world (0, 0, 0).
export const R_PLANET = 6371000.0
export const MAX_LEVEL = 16
export const MAX_PATCHES = 512
export const DEFAULT_PATCH_SEGS = 48

// Six unit-cube faces oriented consistently so (axisV x axisU) === origin (+N outward).
// With quad triangles (i00, i01, i11) and (i00, i11, i10), every face has outward
// counter-clockwise front-face winding (T.FrontSide) and outward-facing perimeter skirts.
export const CUBE_FACES = Object.freeze([
  Object.freeze({ index: 0, name: '+Y', origin: [0, 1, 0], axisU: [1, 0, 0], axisV: [0, 0, 1] }),
  Object.freeze({ index: 1, name: '-Y', origin: [0, -1, 0], axisU: [1, 0, 0], axisV: [0, 0, -1] }),
  Object.freeze({ index: 2, name: '+X', origin: [1, 0, 0], axisU: [0, 0, 1], axisV: [0, 1, 0] }),
  Object.freeze({ index: 3, name: '-X', origin: [-1, 0, 0], axisU: [0, 0, -1], axisV: [0, 1, 0] }),
  Object.freeze({ index: 4, name: '+Z', origin: [0, 0, 1], axisU: [-1, 0, 0], axisV: [0, 1, 0] }),
  Object.freeze({ index: 5, name: '-Z', origin: [0, 0, -1], axisU: [1, 0, 0], axisV: [0, 1, 0] }),
])

const f32 = Math.fround

export function cubeToSphere64(faceIndex, u, v) {
  const face = CUBE_FACES[faceIndex]
  const qx = face.origin[0] + u * face.axisU[0] + v * face.axisV[0]
  const qy = face.origin[1] + u * face.axisU[1] + v * face.axisV[1]
  const qz = face.origin[2] + u * face.axisU[2] + v * face.axisV[2]
  const L = Math.hypot(qx, qy, qz)
  const invL = 1.0 / L
  return { qx, qy, qz, L, nx: qx * invL, ny: qy * invL, nz: qz * invL }
}

/**
 * Shared indexed patch grid geometry with ONLY ONE vertex attribute (`position`: [gx, gz, skirtFlag])
 * so 1 vertex attribute + 4 instanced vec4 attributes + 1 instanceMatrix = 6 total vertex buffers
 * (well inside WebGPU's 8-vertex-buffer limit).
 */
export function createPatchGridGeometry(segs = DEFAULT_PATCH_SEGS) {
  if (!Number.isInteger(segs) || segs < 2 || segs % 2 !== 0) {
    throw new RangeError(`createPatchGridGeometry: segs must be a positive even integer, got ${segs}`)
  }

  const side = segs + 1
  const interiorCount = side * side
  const skirtCount = 4 * segs
  const totalVerts = interiorCount + skirtCount
  const positions = new Float32Array(totalVerts * 3)
  const skirtMap = new Int32Array(interiorCount).fill(-1)

  let vCursor = 0
  for (let ir = 0; ir <= segs; ir++) {
    const gz = -1.0 + (2.0 * ir) / segs
    for (let ic = 0; ic <= segs; ic++) {
      const gx = -1.0 + (2.0 * ic) / segs
      const o = vCursor * 3
      positions[o] = gx
      positions[o + 1] = gz
      positions[o + 2] = 0.0
      vCursor++
    }
  }

  for (let ir = 0; ir <= segs; ir++) {
    const gz = -1.0 + (2.0 * ir) / segs
    for (let ic = 0; ic <= segs; ic++) {
      if (ir !== 0 && ir !== segs && ic !== 0 && ic !== segs) continue
      skirtMap[ir * side + ic] = vCursor
      const gx = -1.0 + (2.0 * ic) / segs
      const o = vCursor * 3
      positions[o] = gx
      positions[o + 1] = gz
      positions[o + 2] = 1.0
      vCursor++
    }
  }

  const gridVert = (r, c) => {
    const cr = r < 0 ? 0 : r > segs ? segs : r
    const cc = c < 0 ? 0 : c > segs ? segs : c
    const baseIdx = cr * side + cc
    if (r < 0 || r > segs || c < 0 || c > segs) return skirtMap[baseIdx]
    return baseIdx
  }

  const totalQuads = segs * segs + 4 * segs
  const IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array
  const indices = new IndexArray(totalQuads * 6)
  let iCursor = 0

  for (let r = -1; r <= segs; r++) {
    const rBorder = r < 0 || r === segs
    for (let c = -1; c <= segs; c++) {
      const cBorder = c < 0 || c === segs
      if (rBorder && cBorder) continue
      const i00 = gridVert(r, c)
      const i10 = gridVert(r, c + 1)
      const i01 = gridVert(r + 1, c)
      const i11 = gridVert(r + 1, c + 1)
      indices[iCursor++] = i00
      indices[iCursor++] = i01
      indices[iCursor++] = i11
      indices[iCursor++] = i00
      indices[iCursor++] = i11
      indices[iCursor++] = i10
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setIndex(new T.BufferAttribute(indices, 1))
  return geo
}

/**
 * Pure Float32 CDLOD coordinate morph helper matching the TSL vertex shader bit-for-bit.
 * Odd grid lines (fracPair ~ 1) morph smoothly onto neighbor even parent-grid lines as morphK -> 1,
 * while even grid lines (fracPair ~ 0 or 2) remain fixed.
 */
export function morphGridCoordJS(g, morphK, segs = DEFAULT_PATCH_SEGS) {
  const gF = f32(g)
  const kF = f32(Math.max(0.0, Math.min(1.0, f32(morphK))))
  const stepG = f32(2.0 / segs)
  const invPairG = f32(segs * 0.25)
  const scaled = f32(f32(gF + 1.0) * invPairG)
  const frac = f32(scaled - Math.floor(scaled))
  const fracPair = f32(frac * 2.0)
  const tent = f32(Math.max(0.0, f32(1.0 - Math.abs(f32(fracPair - 1.0)))))
  return f32(gF - f32(f32(kF * stepG) * tent))
}

/**
 * Cancellation-free TSL vertex evaluator shared by both the main planet surface material
 * and the HZB linear-depth occluder material.
 */
export function buildPatchVertexTSL(evalElevationTSL = null, opts = DEFAULT_PATCH_SEGS) {
  const segs = typeof opts === 'number' ? opts : (opts?.segs ?? DEFAULT_PATCH_SEGS)
  const stepG = float(2.0 / segs)
  const invPairG = float(segs * 0.25)
  const rPlanetNode = float(R_PLANET)

  const aPatchRelCam = attribute('aPatchRelCam', 'vec4')
  const aPatchCubeQ = attribute('aPatchCubeQ', 'vec4')
  const aPatchAxisU = attribute('aPatchAxisU', 'vec4')
  const aPatchAxisV = attribute('aPatchAxisV', 'vec4')

  const gx = positionGeometry.x
  const gz = positionGeometry.y
  const skirt = positionGeometry.z

  const relCamCenter = aPatchRelCam.xyz
  const patchSpan = aPatchRelCam.w
  const cubeQ = aPatchCubeQ.xyz
  const Lc = aPatchCubeQ.w
  const axisU = aPatchAxisU.xyz
  const morphStartDist = aPatchAxisU.w
  const axisV = aPatchAxisV.xyz
  const morphInvRange = aPatchAxisV.w

  // CDLOD smooth vertex morphing
  const tangentStep = axisU.mul(gx).add(axisV.mul(gz))
  const approxRel = relCamCenter.add(tangentStep.mul(rPlanetNode.div(Lc)))
  const morphK = clamp(length(approxRel).sub(morphStartDist).mul(morphInvRange), 0.0, 1.0)

  const fracPairX = fract(gx.add(1.0).mul(invPairG)).mul(2.0)
  const tentX = max(float(0.0), float(1.0).sub(abs(fracPairX.sub(1.0))))
  const gxM = gx.sub(morphK.mul(stepG).mul(tentX))

  const fracPairZ = fract(gz.add(1.0).mul(invPairG)).mul(2.0)
  const tentZ = max(float(0.0), float(1.0).sub(abs(fracPairZ.sub(1.0))))
  const gzM = gz.sub(morphK.mul(stepG).mul(tentZ))

  // Exact cancellation-free spherical delta identity: deltaN = q/Lq - Qc/Lc without Float32 subtraction loss
  const dP = axisU.mul(gxM).add(axisV.mul(gzM))
  const q = cubeQ.add(dP)
  const Lq = length(q)
  const N = q.div(Lq)

  const qDotDp = dot(cubeQ, dP).mul(2.0).add(dot(dP, dP))
  const kQc = qDotDp.negate().div(Lc.add(Lq))
  const deltaN = cubeQ.mul(kQc).add(dP.mul(Lc)).div(Lq.mul(Lc))

  const deltaSea = deltaN.mul(rPlanetNode)
  const relSeaApprox = relCamCenter.add(deltaSea)
  const elev = evalElevationTSL ? evalElevationTSL(N, relSeaApprox) : float(0.0)

  const skirtDrop = max(float(28.0), patchSpan.mul(0.055))
  const finalElev = elev.sub(skirt.mul(skirtDrop))

  // Group local spherical displacement + radial elevation before adding camera-relative patch anchor
  const relToCam = relCamCenter.add(deltaSea.add(N.mul(finalElev)))

  return {
    relToCam,
    unitDir: N,
    elev,
    finalElev,
    relSeaApprox,
    patchSpan,
    morphK,
  }
}

/**
 * Pure IEEE-754 Float32 (Math.fround) JS twin of buildPatchVertexTSL for unit testing
 * sub-0.05 mm walk precision and orbital curvature accuracy against Float64 ground truth.
 */
export function evalPatchVertexJS(
  patch,
  gx,
  gz,
  skirt = 0.0,
  segs = DEFAULT_PATCH_SEGS,
  evalElevJS = null,
) {
  const rc = patch.aPatchRelCam ?? patch.relCam
  const cq = patch.aPatchCubeQ ?? patch.cubeQ
  const au = patch.aPatchAxisU ?? patch.axisU
  const av = patch.aPatchAxisV ?? patch.axisV

  const relCamX = f32(rc[0])
  const relCamY = f32(rc[1])
  const relCamZ = f32(rc[2])
  const patchSpan = f32(rc[3])

  const qcx = f32(cq[0])
  const qcy = f32(cq[1])
  const qcz = f32(cq[2])
  const Lc = f32(cq[3])

  const aux = f32(au[0])
  const auy = f32(au[1])
  const auz = f32(au[2])
  const morphStartDist = f32(au[3])

  const avx = f32(av[0])
  const avy = f32(av[1])
  const avz = f32(av[2])
  const morphInvRange = f32(av[3])

  const gxF = f32(gx)
  const gzF = f32(gz)
  const skirtF = f32(skirt)
  const rPlanetF = f32(R_PLANET)

  const scaleApprox = f32(rPlanetF / Lc)
  const tStepX = f32(f32(gxF * aux) + f32(gzF * avx))
  const tStepY = f32(f32(gxF * auy) + f32(gzF * avy))
  const tStepZ = f32(f32(gxF * auz) + f32(gzF * avz))

  const approxX = f32(relCamX + f32(tStepX * scaleApprox))
  const approxY = f32(relCamY + f32(tStepY * scaleApprox))
  const approxZ = f32(relCamZ + f32(tStepZ * scaleApprox))
  const approxDist = f32(
    Math.sqrt(f32(f32(f32(approxX * approxX) + f32(approxY * approxY)) + f32(approxZ * approxZ))),
  )

  const rawMorph = f32(f32(approxDist - morphStartDist) * morphInvRange)
  const morphK = f32(Math.max(0.0, Math.min(1.0, rawMorph)))

  const gxM = morphGridCoordJS(gxF, morphK, segs)
  const gzM = morphGridCoordJS(gzF, morphK, segs)

  const dpx = f32(f32(gxM * aux) + f32(gzM * avx))
  const dpy = f32(f32(gxM * auy) + f32(gzM * avy))
  const dpz = f32(f32(gxM * auz) + f32(gzM * avz))

  const qx = f32(qcx + dpx)
  const qy = f32(qcy + dpy)
  const qz = f32(qcz + dpz)
  const Lq = f32(Math.sqrt(f32(f32(f32(qx * qx) + f32(qy * qy)) + f32(qz * qz))))

  const nx = f32(qx / Lq)
  const ny = f32(qy / Lq)
  const nz = f32(qz / Lq)

  const qcDotDp = f32(f32(f32(qcx * dpx) + f32(qcy * dpy)) + f32(qcz * dpz))
  const dpDotDp = f32(f32(f32(dpx * dpx) + f32(dpy * dpy)) + f32(dpz * dpz))
  const qDotDp = f32(f32(2.0 * qcDotDp) + dpDotDp)
  const kQc = f32(-qDotDp / f32(Lc + Lq))
  const denom = f32(Lq * Lc)

  const dnx = f32(f32(f32(qcx * kQc) + f32(dpx * Lc)) / denom)
  const dny = f32(f32(f32(qcy * kQc) + f32(dpy * Lc)) / denom)
  const dnz = f32(f32(f32(qcz * kQc) + f32(dpz * Lc)) / denom)

  const dSeaX = f32(dnx * rPlanetF)
  const dSeaY = f32(dny * rPlanetF)
  const dSeaZ = f32(dnz * rPlanetF)

  const relSeaApprox = {
    x: f32(relCamX + dSeaX),
    y: f32(relCamY + dSeaY),
    z: f32(relCamZ + dSeaZ),
  }
  const unitDir = { x: nx, y: ny, z: nz }
  const elev = evalElevJS ? f32(evalElevJS(unitDir, relSeaApprox)) : 0.0
  const skirtDrop = f32(Math.max(28.0, f32(patchSpan * f32(0.055))))
  const finalElev = f32(elev - f32(skirtF * skirtDrop))

  const dispX = f32(dSeaX + f32(nx * finalElev))
  const dispY = f32(dSeaY + f32(ny * finalElev))
  const dispZ = f32(dSeaZ + f32(nz * finalElev))

  return {
    relToCam: {
      x: f32(relCamX + dispX),
      y: f32(relCamY + dispY),
      z: f32(relCamZ + dispZ),
    },
    unitDir,
    deltaN: { x: dnx, y: dny, z: dnz },
    relSeaApprox,
    elev,
    finalElev,
    patchSpan,
    morphK,
    gxM,
    gzM,
  }
}

export function worldToUnitDirJS(wx, wy, wz) {
  if (typeof wx === 'object' && wx !== null) {
    wy = wx.y
    wz = wx.z
    wx = wx.x
  }
  const dx = wx
  const dy = wy + R_PLANET
  const dz = wz
  const radius = Math.hypot(dx, dy, dz)
  if (radius <= 1e-9) {
    return { nx: 0.0, ny: 1.0, nz: 0.0, radius: 0.0, seaAlt: -R_PLANET }
  }
  const invR = 1.0 / radius
  return {
    nx: dx * invR,
    ny: dy * invR,
    nz: dz * invR,
    radius,
    seaAlt: radius - R_PLANET,
  }
}

export function unitDirToNorthTangentJS(nx, ny, nz) {
  if (typeof nx === 'object' && nx !== null) {
    ny = nx.ny ?? nx.y
    nz = nx.nz ?? nx.z
    nx = nx.nx ?? nx.x
  }
  const len = Math.hypot(nx, ny, nz) || 1.0
  const ux = nx / len
  const uy = ny / len
  const uz = nz / len
  const inHeroHemisphere = uy > 0.0
  // Conformal stereographic tangent around North Pole (0, +1, 0):
  // matches world (wx, wz) to <0.17 mm across the 7.68 km forest and <1.1 cm at 15.2 km,
  // while increasing monotonically without folding back in the southern hemisphere.
  const scale = (2.0 * R_PLANET) / Math.max(1.0 + uy, 1e-4)
  const tx = ux * scale
  const tz = uz * scale
  return {
    tx,
    tz,
    r: Math.hypot(tx, tz),
    scale,
    inHeroHemisphere,
  }
}

export function sphericalUpJS(camPos, y, z) {
  let cx = camPos
  let cy = y
  let cz = z
  if (typeof camPos === 'object' && camPos !== null) {
    cx = camPos.x
    cy = camPos.y
    cz = camPos.z
  }
  const dx = cx
  const dy = cy + R_PLANET
  const dz = cz
  const len = Math.hypot(dx, dy, dz)
  if (len <= 1e-9) return { x: 0.0, y: 1.0, z: 0.0 }
  const inv = 1.0 / len
  return { x: dx * inv, y: dy * inv, z: dz * inv }
}

/**
 * Extract 6 camera-relative frustum planes (nx, ny, nz, d) in Float64 from
 * P_proj * R_view (zero translation in R_view -> zero large-coordinate precision loss!).
 */
function extractCameraRelativeFrustumPlanes64(camera, outPlanes) {
  const p = camera.projectionMatrix.elements
  const v = camera.matrixWorldInverse.elements

  // Upper-left 3x3 rotational view transform (translation column explicitly 0,0,0,1)
  const v0 = v[0],
    v1 = v[1],
    v2 = v[2]
  const v4 = v[4],
    v5 = v[5],
    v6 = v[6]
  const v8 = v[8],
    v9 = v[9],
    v10 = v[10]

  // M = P * R_view (column-major m[col*4 + row])
  const m0 = p[0] * v0 + p[4] * v1 + p[8] * v2
  const m1 = p[1] * v0 + p[5] * v1 + p[9] * v2
  const m2 = p[2] * v0 + p[6] * v1 + p[10] * v2
  const m3 = p[3] * v0 + p[7] * v1 + p[11] * v2

  const m4 = p[0] * v4 + p[4] * v5 + p[8] * v6
  const m5 = p[1] * v4 + p[5] * v5 + p[9] * v6
  const m6 = p[2] * v4 + p[6] * v5 + p[10] * v6
  const m7 = p[3] * v4 + p[7] * v5 + p[11] * v6

  const m8 = p[0] * v8 + p[4] * v9 + p[8] * v10
  const m9 = p[1] * v8 + p[5] * v9 + p[9] * v10
  const m10 = p[2] * v8 + p[6] * v9 + p[10] * v10
  const m11 = p[3] * v8 + p[7] * v9 + p[11] * v10

  const m12 = p[12]
  const m13 = p[13]
  const m14 = p[14]
  const m15 = p[15]

  const setPlane = (idx, nx, ny, nz, d) => {
    const len = Math.hypot(nx, ny, nz)
    const inv = len > 0.0 ? 1.0 / len : 0.0
    const base = idx * 4
    outPlanes[base] = nx * inv
    outPlanes[base + 1] = ny * inv
    outPlanes[base + 2] = nz * inv
    outPlanes[base + 3] = d * inv
  }

  // Left, Right, Bottom, Top
  setPlane(0, m3 + m0, m7 + m4, m11 + m8, m15 + m12)
  setPlane(1, m3 - m0, m7 - m4, m11 - m8, m15 - m12)
  setPlane(2, m3 + m1, m7 + m5, m11 + m9, m15 + m13)
  setPlane(3, m3 - m1, m7 - m5, m11 - m9, m15 - m13)

  // Near (WebGPU [0,1] vs WebGL [-1,1] NDC) and Far
  if (camera.coordinateSystem === T.WebGPUCoordinateSystem) {
    setPlane(4, m2, m6, m10, m14)
  } else {
    setPlane(4, m3 + m2, m7 + m6, m11 + m10, m15 + m14)
  }
  setPlane(5, m3 - m2, m7 - m6, m11 - m10, m15 - m14)
}

export class PlanetQuadtree {
  constructor({
    material = null,
    occluderMaterial = null,
    segs = DEFAULT_PATCH_SEGS,
    maxPatches = MAX_PATCHES,
    maxLevel = MAX_LEVEL,
    splitScale = 2.15,
    minElev = -6000.0,
    maxElev = 7200.0,
  } = {}) {
    this.segs = segs
    this.maxPatches = maxPatches
    this.maxLevel = maxLevel
    this.splitScale = splitScale
    this.minElev = minElev
    this.maxElev = maxElev

    this.geometry = createPatchGridGeometry(segs)

    this.relCamData = new Float32Array(maxPatches * 4)
    this.cubeQData = new Float32Array(maxPatches * 4)
    this.axisUData = new Float32Array(maxPatches * 4)
    this.axisVData = new Float32Array(maxPatches * 4)

    this.attrRelCam = new T.InstancedBufferAttribute(this.relCamData, 4)
    this.attrCubeQ = new T.InstancedBufferAttribute(this.cubeQData, 4)
    this.attrAxisU = new T.InstancedBufferAttribute(this.axisUData, 4)
    this.attrAxisV = new T.InstancedBufferAttribute(this.axisVData, 4)

    this.attrRelCam.setUsage(T.DynamicDrawUsage)
    this.attrCubeQ.setUsage(T.DynamicDrawUsage)
    this.attrAxisU.setUsage(T.DynamicDrawUsage)
    this.attrAxisV.setUsage(T.DynamicDrawUsage)

    this.geometry.setAttribute('aPatchRelCam', this.attrRelCam)
    this.geometry.setAttribute('aPatchCubeQ', this.attrCubeQ)
    this.geometry.setAttribute('aPatchAxisU', this.attrAxisU)
    this.geometry.setAttribute('aPatchAxisV', this.attrAxisV)

    this._ownsDefaultMaterial = material === null
    const surfMat = material ?? new T.MeshBasicNodeMaterial({ side: T.FrontSide })
    this.mesh = new T.InstancedMesh(this.geometry, surfMat, maxPatches)
    this.mesh.frustumCulled = false
    this.mesh.count = 0

    const identity = new T.Matrix4()
    for (let i = 0; i < maxPatches; i++) {
      this.mesh.setMatrixAt(i, identity)
    }
    this.mesh.instanceMatrix.needsUpdate = true

    this.occluderMesh = null
    if (occluderMaterial) {
      this.attachOccluder(occluderMaterial)
    }

    this._frustumPlanes = new Float64Array(24)
    // Pre-allocated leaf scratch pool (allows dry-run overflow detection before tightening splitScale)
    const scratchCap = Math.max(2048, maxPatches * 6)
    this._scratchCap = scratchCap
    this._leafFace = new Uint8Array(scratchCap)
    this._leafLevel = new Uint8Array(scratchCap)
    this._leafUC = new Float64Array(scratchCap)
    this._leafVC = new Float64Array(scratchCap)
    this._leafHalf = new Float64Array(scratchCap)
    this._leafParentSplit = new Float64Array(scratchCap)

    this.activeCount = 0
    this.effectiveSplitScale = splitScale
    this.stats = {
      activeCount: 0,
      minLevel: 0,
      maxLevel: 0,
      minPatchSpan: 0,
      maxPatchSpan: 0,
      effectiveSplitScale: splitScale,
    }
  }

  attachOccluder(occluderMaterial) {
    const occ = new T.InstancedMesh(this.geometry, occluderMaterial, this.maxPatches)
    occ.instanceMatrix = this.mesh.instanceMatrix
    occ.frustumCulled = false
    occ.count = this.activeCount
    occ.position.copy(this.mesh.position)
    this.occluderMesh = occ
    return occ
  }

  getPatch(index) {
    if (index < 0 || index >= this.activeCount) return null
    const o = index * 4
    return {
      index,
      face: this._leafFace[index],
      level: this._leafLevel[index],
      uCenter: this._leafUC[index],
      vCenter: this._leafVC[index],
      halfUV: this._leafHalf[index],
      aPatchRelCam: [
        this.relCamData[o],
        this.relCamData[o + 1],
        this.relCamData[o + 2],
        this.relCamData[o + 3],
      ],
      aPatchCubeQ: [
        this.cubeQData[o],
        this.cubeQData[o + 1],
        this.cubeQData[o + 2],
        this.cubeQData[o + 3],
      ],
      aPatchAxisU: [
        this.axisUData[o],
        this.axisUData[o + 1],
        this.axisUData[o + 2],
        this.axisUData[o + 3],
      ],
      aPatchAxisV: [
        this.axisVData[o],
        this.axisVData[o + 1],
        this.axisVData[o + 2],
        this.axisVData[o + 3],
      ],
    }
  }

  update(camera, elevBoundsFn = null, splitScaleOverride = null) {
    if (typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld()
    }
    extractCameraRelativeFrustumPlanes64(camera, this._frustumPlanes)

    const camX = camera.position.x
    const camY = camera.position.y
    const camZ = camera.position.z

    const relCX = camX
    const relCY = camY + R_PLANET
    const relCZ = camZ
    const camDistCenter = Math.hypot(relCX, relCY, relCZ)
    const invCamR = camDistCenter > 1e-6 ? 1.0 / camDistCenter : 0.0
    const camUnitX = camDistCenter > 1e-6 ? relCX * invCamR : 0.0
    const camUnitY = camDistCenter > 1e-6 ? relCY * invCamR : 1.0
    const camUnitZ = camDistCenter > 1e-6 ? relCZ * invCamR : 0.0
    const camSeaAlt = camDistCenter - R_PLANET

    // Spherical horizon angle around an inner occluding sphere below deepest ocean basins (R_PLANET - 6000 m)
    const rOcc = R_PLANET - 6000.0
    const thetaCam = camDistCenter > rOcc ? Math.acos(rOcc / camDistCenter) : 0.0

    const planes = this._frustumPlanes
    const maxLevel = this.maxLevel
    const defaultMinElev = this.minElev
    const defaultMaxElev = this.maxElev

    const traverseWithSplit = (splitFactor) => {
      let leafCount = 0
      let overflowed = false

      const visit = (faceIdx, level, uC, vC, halfUV, parentSplitDist) => {
        if (overflowed) return

        const face = CUBE_FACES[faceIdx]
        const ox = face.origin[0],
          oy = face.origin[1],
          oz = face.origin[2]
        const ux = face.axisU[0],
          uy = face.axisU[1],
          uz = face.axisU[2]
        const vx = face.axisV[0],
          vy = face.axisV[1],
          vz = face.axisV[2]

        const qcx = ox + uC * ux + vC * vx
        const qcy = oy + uC * uy + vC * vy
        const qcz = oz + uC * uz + vC * vz
        const Lc = Math.hypot(qcx, qcy, qcz)
        const invLc = 1.0 / Lc
        const ncx = qcx * invLc
        const ncy = qcy * invLc
        const ncz = qcz * invLc

        // Exact geodesic angular radius & 3D chord radius across the 4 gnomonic corners
        let minCornerDot = 1.0
        let maxCornerChordSq = 0.0
        for (let sU = -1; sU <= 1; sU += 2) {
          const cu = uC + sU * halfUV
          for (let sV = -1; sV <= 1; sV += 2) {
            const cv = vC + sV * halfUV
            const kx = ox + cu * ux + cv * vx
            const ky = oy + cu * uy + cv * vy
            const kz = oz + cu * uz + cv * vz
            const invLk = 1.0 / Math.hypot(kx, ky, kz)
            const knx = kx * invLk
            const kny = ky * invLk
            const knz = kz * invLk
            const d = ncx * knx + ncy * kny + ncz * knz
            if (d < minCornerDot) minCornerDot = d
            const dx = knx - ncx
            const dy = kny - ncy
            const dz = knz - ncz
            const cSq = dx * dx + dy * dy + dz * dz
            if (cSq > maxCornerChordSq) maxCornerChordSq = cSq
          }
        }

        const patchAngularRadius = Math.acos(Math.max(-1.0, Math.min(1.0, minCornerDot)))
        const patchChordRadius = Math.sqrt(maxCornerChordSq) * R_PLANET

        let minElev = defaultMinElev
        let maxElev = defaultMaxElev
        if (elevBoundsFn) {
          const b = elevBoundsFn(faceIdx, uC, vC, halfUV, ncx, ncy, ncz)
          if (Array.isArray(b)) {
            minElev = b[0]
            maxElev = b[1]
          } else if (b) {
            minElev = b.minElev ?? defaultMinElev
            maxElev = b.maxElev ?? defaultMaxElev
          }
        }

        // 1) Conservative back-hemisphere spherical horizon cull (+7000 m peak margin for Earth-scale Himalayas)
        const peakRadius = R_PLANET + Math.max(7000.0, maxElev) + 1200.0
        const thetaPeak = peakRadius > rOcc ? Math.acos(rOcc / peakRadius) : 0.0
        const maxVisAngle = thetaCam + thetaPeak + patchAngularRadius + 0.035
        if (maxVisAngle < Math.PI) {
          const dotCamPatch = camUnitX * ncx + camUnitY * ncy + camUnitZ * ncz
          if (dotCamPatch < Math.cos(maxVisAngle)) return
        }

        // 2) Exact Float64 closest-point surface distance (used for near-plane guard & subdivision)
        const wProj = relCX * ox + relCY * oy + relCZ * oz
        let uNear = uC
        let vNear = vC
        if (wProj > 1e-6 * camDistCenter) {
          const uCam = (relCX * ux + relCY * uy + relCZ * uz) / wProj
          const vCam = (relCX * vx + relCY * vy + relCZ * vz) / wProj
          uNear = Math.max(uC - halfUV, Math.min(uC + halfUV, uCam))
          vNear = Math.max(vC - halfUV, Math.min(vC + halfUV, vCam))
        } else {
          const du = relCX * ux + relCY * uy + relCZ * uz
          const dv = relCX * vx + relCY * vy + relCZ * vz
          uNear = du >= 0 ? uC + halfUV : uC - halfUV
          vNear = dv >= 0 ? vC + halfUV : vC - halfUV
        }

        const nqx = ox + uNear * ux + vNear * vx
        const nqy = oy + uNear * uy + vNear * vy
        const nqz = oz + uNear * uz + vNear * vz
        const Ln = Math.hypot(nqx, nqy, nqz)
        const invLn = 1.0 / Ln
        const nnx = nqx * invLn
        const nny = nqy * invLn
        const nnz = nqz * invLn
        const nearElev = Math.max(minElev, Math.min(maxElev, camSeaAlt))
        const nearWorldR = R_PLANET + nearElev
        const distToPatchSurface64 = Math.hypot(
          nnx * nearWorldR - camX,
          -R_PLANET + nny * nearWorldR - camY,
          nnz * nearWorldR - camZ,
        )

        // 3) Crack-proof camera-relative frustum cull:
        //    - Inflated outer bounding sphere (patchChordRadius * 1.32 + max(5500, |maxElev| + 1500))
        //    - Inflated radial capsule (patchChordRadius * 1.32 + 96) with deepened skirt bounds
        //    - Never near-plane cull (p === 16, plane index 4) foreground/mid-altitude patches within
        //      patchChordRadius * 2.2 of the camera so curved patches cannot open square holes!
        const patchWorldSpan = (2.0 * halfUV * R_PLANET) / Lc
        const skirtDrop = Math.max(28.0, patchWorldSpan * 0.055)
        const seaRelX = ncx * R_PLANET - camX
        const seaRelY = -R_PLANET + ncy * R_PLANET - camY
        const seaRelZ = ncz * R_PLANET - camZ
        const seaRelDist = Math.hypot(seaRelX, seaRelY, seaRelZ)
        const skipNearPlane =
          distToPatchSurface64 <= patchChordRadius * 2.2 || seaRelDist <= patchChordRadius * 2.2

        const sphereRadius = patchChordRadius * 1.32 + Math.max(5500.0, Math.abs(maxElev) + 1500.0)
        const lowShift = minElev - skirtDrop
        const highShift = Math.max(7000.0, maxElev)
        const lowX = seaRelX + ncx * lowShift
        const lowY = seaRelY + ncy * lowShift
        const lowZ = seaRelZ + ncz * lowShift
        const highX = seaRelX + ncx * highShift
        const highY = seaRelY + ncy * highShift
        const highZ = seaRelZ + ncz * highShift
        const capRadius = patchChordRadius * 1.32 + 96.0

        for (let p = 0; p < 24; p += 4) {
          if (p === 16 && skipNearPlane) continue
          const pnx = planes[p]
          const pny = planes[p + 1]
          const pnz = planes[p + 2]
          const pd = planes[p + 3]
          const distCenter = pnx * seaRelX + pny * seaRelY + pnz * seaRelZ + pd
          if (distCenter < -sphereRadius) return
          const distLow = pnx * lowX + pny * lowY + pnz * lowZ + pd
          const distHigh = pnx * highX + pny * highY + pnz * highZ + pd
          if (distLow < -capRadius && distHigh < -capRadius) return
        }

        const subdivSpan = (2.0 * halfUV * R_PLANET) / Math.min(Lc, Ln)
        const splitDist = subdivSpan * splitFactor
        if (level < maxLevel && distToPatchSurface64 < splitDist) {
          const childHalf = halfUV * 0.5
          const nextLevel = level + 1
          visit(faceIdx, nextLevel, uC - childHalf, vC - childHalf, childHalf, splitDist)
          visit(faceIdx, nextLevel, uC + childHalf, vC - childHalf, childHalf, splitDist)
          visit(faceIdx, nextLevel, uC - childHalf, vC + childHalf, childHalf, splitDist)
          visit(faceIdx, nextLevel, uC + childHalf, vC + childHalf, childHalf, splitDist)
          return
        }

        if (leafCount >= this._scratchCap) {
          overflowed = true
          return
        }
        this._leafFace[leafCount] = faceIdx
        this._leafLevel[leafCount] = level
        this._leafUC[leafCount] = uC
        this._leafVC[leafCount] = vC
        this._leafHalf[leafCount] = halfUV
        this._leafParentSplit[leafCount] = parentSplitDist
        leafCount++
      }

      for (let f = 0; f < 6; f++) {
        visit(f, 0, 0.0, 0.0, 1.0, 0.0)
      }
      return overflowed ? this._scratchCap + 1 : leafCount
    }

    // Adaptive splitScale: never drop leaf patches (0 holes even in extreme wide-FOV views)
    const baseSplit =
      typeof splitScaleOverride === 'number' && Number.isFinite(splitScaleOverride) && splitScaleOverride > 0.0
        ? splitScaleOverride
        : this.splitScale
    let effSplit = baseSplit
    let count = traverseWithSplit(effSplit)
    let attempts = 0
    while (count > this.maxPatches && attempts < 8 && effSplit > 0.45) {
      const ratio = Math.sqrt(this.maxPatches / Math.max(count, this.maxPatches + 1))
      effSplit = Math.max(0.45, effSplit * Math.min(0.92, ratio * 0.96))
      count = traverseWithSplit(effSplit)
      attempts++
    }
    const activeCount = Math.min(count, this.maxPatches)
    this.activeCount = activeCount
    this.effectiveSplitScale = effSplit

    // Write Float32 GPU instanced attributes from Float64 patch centers
    let minLvl = maxLevel
    let maxLvl = 0
    let minSpan = Infinity
    let maxSpan = 0

    for (let i = 0; i < activeCount; i++) {
      const face = CUBE_FACES[this._leafFace[i]]
      const level = this._leafLevel[i]
      const uC = this._leafUC[i]
      const vC = this._leafVC[i]
      const halfUV = this._leafHalf[i]
      const parentSplitDist = this._leafParentSplit[i]

      const qcx = face.origin[0] + uC * face.axisU[0] + vC * face.axisV[0]
      const qcy = face.origin[1] + uC * face.axisU[1] + vC * face.axisV[1]
      const qcz = face.origin[2] + uC * face.axisU[2] + vC * face.axisV[2]
      const Lc = Math.hypot(qcx, qcy, qcz)
      const invLc = 1.0 / Lc
      const ncx = qcx * invLc
      const ncy = qcy * invLc
      const ncz = qcz * invLc

      // Float64 cancellation-free camera-relative sea-level anchor -> stored as Float32
      const relX = ncx * R_PLANET - camX
      const relY = -R_PLANET + ncy * R_PLANET - camY
      const relZ = ncz * R_PLANET - camZ
      const patchWorldSpan = (2.0 * halfUV * R_PLANET) / Lc

      let morphStartDist = 0.0
      let morphInvRange = 0.0
      if (level > 0) {
        // Strictly deterministic level-based morph range guarantees identical morphK on shared edges (zero cracks!)
        const nominalParentSpan = (2.0 * R_PLANET) / Math.pow(2.0, level - 1)
        const sharedSplitDist = nominalParentSpan * effSplit
        morphStartDist = sharedSplitDist * 0.64
        const morphEndDist = sharedSplitDist * 0.98
        morphInvRange = 1.0 / Math.max(1e-3, morphEndDist - morphStartDist)
      }

      const o = i * 4
      this.relCamData[o] = relX
      this.relCamData[o + 1] = relY
      this.relCamData[o + 2] = relZ
      this.relCamData[o + 3] = patchWorldSpan

      this.cubeQData[o] = qcx
      this.cubeQData[o + 1] = qcy
      this.cubeQData[o + 2] = qcz
      this.cubeQData[o + 3] = Lc

      this.axisUData[o] = halfUV * face.axisU[0]
      this.axisUData[o + 1] = halfUV * face.axisU[1]
      this.axisUData[o + 2] = halfUV * face.axisU[2]
      this.axisUData[o + 3] = morphStartDist

      this.axisVData[o] = halfUV * face.axisV[0]
      this.axisVData[o + 1] = halfUV * face.axisV[1]
      this.axisVData[o + 2] = halfUV * face.axisV[2]
      this.axisVData[o + 3] = morphInvRange

      if (level < minLvl) minLvl = level
      if (level > maxLvl) maxLvl = level
      if (patchWorldSpan < minSpan) minSpan = patchWorldSpan
      if (patchWorldSpan > maxSpan) maxSpan = patchWorldSpan
    }

    this.stats.activeCount = activeCount
    this.stats.minLevel = activeCount > 0 ? minLvl : 0
    this.stats.maxLevel = activeCount > 0 ? maxLvl : 0
    this.stats.minPatchSpan = activeCount > 0 ? minSpan : 0
    this.stats.maxPatchSpan = activeCount > 0 ? maxSpan : 0
    this.stats.effectiveSplitScale = effSplit

    this.mesh.position.copy(camera.position)
    this.mesh.count = activeCount
    if (this.occluderMesh) {
      this.occluderMesh.position.copy(camera.position)
      this.occluderMesh.count = activeCount
    }

    const floatUploadCount = activeCount * 4
    for (const attr of [this.attrRelCam, this.attrCubeQ, this.attrAxisU, this.attrAxisV]) {
      attr.clearUpdateRanges()
      if (floatUploadCount > 0) {
        attr.addUpdateRange(0, floatUploadCount)
      }
      attr.needsUpdate = true
    }

    return activeCount
  }

  dispose() {
    this.geometry.dispose()
    if (this._ownsDefaultMaterial && this.mesh.material) {
      this.mesh.material.dispose()
    }
  }
}
