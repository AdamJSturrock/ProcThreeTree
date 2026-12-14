import * as T from 'three/webgpu'
import { float, positionGeometry, uint, uniformArray } from 'three/tsl'

export const HULL_VERTEX_COUNT = 8
export const HULL_TRIANGLE_COUNT = 6

// Fixed 4-level horizontal trapezoid strip topology (8 vertices, 6 CCW front-facing triangles):
//   v6 (xL3, y3) ─────── v7 (xR3, y3)
//    │  \             \   │
//   v4 (xL2, y2) ─────── v5 (xR2, y2)
//    │  \             \   │
//   v2 (xL1, y1) ─────── v3 (xR1, y1)
//    │  \             \   │
//   v0 (xL0, y0) ─────── v1 (xR0, y0)
export const HULL_INDICES = new Uint16Array([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6])

function lerp(a, b, t) {
  return a + (b - a) * t
}

function extractHullUvs(hull) {
  if (!hull) throw new Error('Expected a silhouette hull')
  if (hull.uvs instanceof Float32Array && hull.uvs.length === 16) return hull.uvs
  if ((hull instanceof Float32Array || Array.isArray(hull)) && hull.length === 16) {
    return hull instanceof Float32Array ? hull : Float32Array.from(hull)
  }
  if (Array.isArray(hull) && hull.length === 8 && Array.isArray(hull[0])) {
    const out = new Float32Array(16)
    for (let i = 0; i < 8; i++) {
      out[i * 2] = hull[i][0]
      out[i * 2 + 1] = hull[i][1]
    }
    return out
  }
  throw new Error('Unrecognised silhouette hull format')
}

function buildSupportLine(chain, vTouch) {
  const last = chain.length - 1
  if (last <= 0) {
    const c0 = chain[0]
    return { at: () => c0.u }
  }
  let idx = 0
  for (let i = 0; i < last; i++) {
    if (vTouch <= chain[i + 1].v || i === last - 1) {
      idx = i
      break
    }
  }
  const a = chain[idx]
  const b = chain[idx + 1]
  const dv = b.v - a.v
  const slope = dv > 1e-8 ? (b.u - a.u) / dv : 0
  return {
    at(v) {
      return a.u + slope * (v - a.v)
    },
  }
}

function buildFallbackHull() {
  const ySplits = [0, 1 / 3, 2 / 3, 1]
  const uvs = new Float32Array([0, 0, 1, 0, 0, 1 / 3, 1, 1 / 3, 0, 2 / 3, 1, 2 / 3, 0, 1, 1, 1])
  const positions = new Float32Array(16)
  const vertices = []
  for (let i = 0; i < 8; i++) {
    const u = uvs[i * 2]
    const v = uvs[i * 2 + 1]
    positions[i * 2] = u * 2 - 1
    positions[i * 2 + 1] = v * 2 - 1
    vertices.push([u, v])
  }
  return {
    uvs,
    positions,
    vertices,
    ySplits,
    indices: HULL_INDICES,
    areaRatio: 1.0,
    areaSaved: 0.0,
    opaquePixels: 0,
  }
}

/**
 * Scans all `grid * grid` (64) octahedral view cells of one species' baked RGBA8 atlas
 * and computes an optimal conservative 8-vertex convex horizontal-trapezoid silhouette
 * padded outward by `2.5 / cellPixels` in `[0, 1]^2` UV space.
 */
export function measureSpeciesSilhouette8(rgbaUint8, atlasSize, grid = 8, alphaThreshold = 16) {
  if (!rgbaUint8 || rgbaUint8.length < atlasSize * atlasSize * 4) {
    throw new Error(`Expected RGBA buffer of at least ${atlasSize * atlasSize * 4} bytes`)
  }
  const cellPixels = Math.floor(atlasSize / grid)
  if (cellPixels < 4) throw new Error(`Invalid atlasSize (${atlasSize}) for grid (${grid})`)

  const rowMinPx = new Int32Array(cellPixels).fill(cellPixels)
  const rowMaxPx = new Int32Array(cellPixels).fill(-1)
  let opaquePixels = 0

  for (let cy = 0; cy < grid; cy++) {
    const cellBaseY = cy * cellPixels
    for (let py = 0; py < cellPixels; py++) {
      const atlasRowOffset = (cellBaseY + py) * atlasSize
      let minP = rowMinPx[py]
      let maxP = rowMaxPx[py]
      for (let cx = 0; cx < grid; cx++) {
        const alphaBase = (atlasRowOffset + cx * cellPixels) * 4 + 3
        for (let px = 0; px < cellPixels; px++) {
          if (rgbaUint8[alphaBase + px * 4] >= alphaThreshold) {
            opaquePixels++
            if (px < minP) minP = px
            if (px > maxP) maxP = px
          }
        }
      }
      rowMinPx[py] = minP
      rowMaxPx[py] = maxP
    }
  }

  if (opaquePixels === 0) return buildFallbackHull()

  let pyMin = cellPixels
  let pyMax = -1
  for (let py = 0; py < cellPixels; py++) {
    if (rowMaxPx[py] >= 0) {
      if (py < pyMin) pyMin = py
      if (py > pyMax) pyMax = py
    }
  }

  const invCell = 1 / cellPixels
  const pad = Math.min(0.25, 2.5 * invCell)

  let y0 = Math.max(0, pyMin * invCell - pad)
  let y3 = Math.min(1, (pyMax + 1) * invCell + pad)
  if (y3 - y0 < 6e-3) {
    const midY = 0.5 * (y0 + y3)
    y0 = Math.max(0, midY - 3e-3)
    y3 = Math.min(1, y0 + 6e-3)
    y0 = Math.max(0, y3 - 6e-3)
  }

  const rawLeft = []
  const rawRight = []
  for (let py = pyMin; py <= pyMax; py++) {
    if (rowMaxPx[py] < 0) continue
    let uL = Math.max(0, rowMinPx[py] * invCell - pad)
    let uR = Math.min(1, (rowMaxPx[py] + 1) * invCell + pad)
    if (uR - uL < 2e-3) {
      const midU = 0.5 * (uL + uR)
      uL = Math.max(0, midU - 1e-3)
      uR = Math.min(1, uL + 2e-3)
      uL = Math.max(0, uR - 2e-3)
    }
    const vB = Math.max(y0, py * invCell - pad)
    const vT = Math.min(y3, (py + 1) * invCell + pad)
    rawLeft.push({ v: vB, u: uL }, { v: vT, u: uL })
    rawRight.push({ v: vB, u: uR }, { v: vT, u: uR })
  }

  // Deduplicate equal v entries while keeping conservative outer extreme at each v
  rawRight.sort((a, b) => a.v - b.v || b.u - a.u)
  const rightPts = []
  for (let i = 0; i < rawRight.length; i++) {
    const p = rawRight[i]
    const prev = rightPts[rightPts.length - 1]
    if (prev && Math.abs(p.v - prev.v) <= 1e-7) {
      if (p.u > prev.u) prev.u = p.u
    } else {
      rightPts.push({ v: p.v, u: p.u })
    }
  }

  rawLeft.sort((a, b) => a.v - b.v || a.u - b.u)
  const leftPts = []
  for (let i = 0; i < rawLeft.length; i++) {
    const p = rawLeft[i]
    const prev = leftPts[leftPts.length - 1]
    if (prev && Math.abs(p.v - prev.v) <= 1e-7) {
      if (p.u < prev.u) prev.u = p.u
    } else {
      leftPts.push({ v: p.v, u: p.u })
    }
  }

  // Upper concave envelope u_R(v) on [y0, y3] and lower convex envelope u_L(v) on [y0, y3]
  const rightHull = []
  for (let i = 0; i < rightPts.length; i++) {
    const p = rightPts[i]
    while (rightHull.length >= 2) {
      const a = rightHull[rightHull.length - 2]
      const b = rightHull[rightHull.length - 1]
      if ((b.u - a.u) * (p.v - b.v) <= (p.u - b.u) * (b.v - a.v)) rightHull.pop()
      else break
    }
    rightHull.push(p)
  }

  const leftHull = []
  for (let i = 0; i < leftPts.length; i++) {
    const p = leftPts[i]
    while (leftHull.length >= 2) {
      const a = leftHull[leftHull.length - 2]
      const b = leftHull[leftHull.length - 1]
      if ((b.u - a.u) * (p.v - b.v) >= (p.u - b.u) * (b.v - a.v)) leftHull.pop()
      else break
    }
    leftHull.push(p)
  }

  // Evaluate candidate (t1, t2) splits to find the minimum-area 8-vertex convex hull
  const candidates = [[1 / 3, 2 / 3]]
  for (let t1 = 0.1; t1 <= 0.56; t1 += 0.05) {
    for (let t2 = t1 + 0.15; t2 <= 0.91; t2 += 0.05) {
      candidates.push([t1, t2])
    }
  }

  let bestArea = Infinity
  let bestYSplits = null
  let bestXL = null
  let bestXR = null
  const spanY = y3 - y0

  for (let c = 0; c < candidates.length; c++) {
    const y1 = y0 + spanY * candidates[c][0]
    const y2 = y0 + spanY * candidates[c][1]
    const ym0 = 0.5 * (y0 + y1)
    const ym1 = 0.5 * (y1 + y2)
    const ym2 = 0.5 * (y2 + y3)

    const sR0 = buildSupportLine(rightHull, ym0)
    const sR1 = buildSupportLine(rightHull, ym1)
    const sR2 = buildSupportLine(rightHull, ym2)

    const r0 = Math.min(1, sR0.at(y0))
    let r1 = Math.min(1, Math.max(sR0.at(y1), sR1.at(y1)))
    let r2 = Math.min(1, Math.max(sR1.at(y2), sR2.at(y2)))
    const r3 = Math.min(1, sR2.at(y3))

    // Exact 4-point 1D upper concave envelope (preserves r_k <= 1 and guarantees convexity)
    r1 = Math.max(r1, lerp(r0, r3, (y1 - y0) / (y3 - y0)))
    r2 = Math.max(r2, lerp(r0, r3, (y2 - y0) / (y3 - y0)))
    r1 = Math.max(r1, lerp(r0, r2, (y1 - y0) / (y2 - y0)))
    r2 = Math.max(r2, lerp(r1, r3, (y2 - y1) / (y3 - y1)))

    const sL0 = buildSupportLine(leftHull, ym0)
    const sL1 = buildSupportLine(leftHull, ym1)
    const sL2 = buildSupportLine(leftHull, ym2)

    const l0 = Math.max(0, sL0.at(y0))
    let l1 = Math.max(0, Math.min(sL0.at(y1), sL1.at(y1)))
    let l2 = Math.max(0, Math.min(sL1.at(y2), sL2.at(y2)))
    const l3 = Math.max(0, sL2.at(y3))

    // Exact 4-point 1D lower convex envelope (preserves l_k >= 0 and guarantees convexity)
    l1 = Math.min(l1, lerp(l0, l3, (y1 - y0) / (y3 - y0)))
    l2 = Math.min(l2, lerp(l0, l3, (y2 - y0) / (y3 - y0)))
    l1 = Math.min(l1, lerp(l0, l2, (y1 - y0) / (y2 - y0)))
    l2 = Math.min(l2, lerp(l1, l3, (y2 - y1) / (y3 - y1)))

    const w0 = Math.max(1e-4, r0 - l0)
    const w1 = Math.max(1e-4, r1 - l1)
    const w2 = Math.max(1e-4, r2 - l2)
    const w3 = Math.max(1e-4, r3 - l3)
    const area = 0.5 * ((w0 + w1) * (y1 - y0) + (w1 + w2) * (y2 - y1) + (w2 + w3) * (y3 - y2))

    if (area < bestArea) {
      bestArea = area
      bestYSplits = [y0, y1, y2, y3]
      bestXL = [l0, l1, l2, l3]
      bestXR = [r0, r1, r2, r3]
    }
  }

  const uvs = new Float32Array(16)
  const positions = new Float32Array(16)
  const vertices = []
  for (let b = 0; b < 4; b++) {
    const y = bestYSplits[b]
    const xL = bestXL[b]
    const xR = Math.max(xL + 1e-4, bestXR[b])
    const iL = b * 2
    const iR = iL + 1
    uvs[iL * 2] = xL
    uvs[iL * 2 + 1] = y
    uvs[iR * 2] = xR
    uvs[iR * 2 + 1] = y
    positions[iL * 2] = xL * 2 - 1
    positions[iL * 2 + 1] = y * 2 - 1
    positions[iR * 2] = xR * 2 - 1
    positions[iR * 2 + 1] = y * 2 - 1
    vertices.push([xL, y], [xR, y])
  }

  const areaRatio = hullAreaRatio({ uvs })
  return {
    uvs,
    positions,
    vertices,
    ySplits: bestYSplits,
    indices: HULL_INDICES,
    areaRatio,
    areaSaved: Math.max(0, 1 - areaRatio),
    opaquePixels,
  }
}

/**
 * Computes `area / 4.0`, the fraction of the full `[-1, +1]^2` impostor quad area kept
 * by the 8-vertex / 6-triangle CCW silhouette hull.
 */
export function hullAreaRatio(hull) {
  const uvs = extractHullUvs(hull)
  let doubleQuadArea = 0
  for (let t = 0; t < HULL_INDICES.length; t += 3) {
    const i0 = HULL_INDICES[t] * 2
    const i1 = HULL_INDICES[t + 1] * 2
    const i2 = HULL_INDICES[t + 2] * 2
    const ax = uvs[i0] * 2 - 1
    const ay = uvs[i0 + 1] * 2 - 1
    const bx = uvs[i1] * 2 - 1
    const by = uvs[i1 + 1] * 2 - 1
    const cx = uvs[i2] * 2 - 1
    const cy = uvs[i2 + 1] * 2 - 1
    doubleQuadArea += (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  }
  const quadArea = 0.5 * doubleQuadArea
  return quadArea / 4.0
}

/**
 * Tests whether a normalized cell UV `(u, v)` in `[0, 1]^2` lies inside any of the 6 CCW
 * hull triangles (with small numerical tolerance `eps`).
 */
export function isUvInsideHull(hull, u, v, eps = 1e-6) {
  const uvs = extractHullUvs(hull)
  for (let t = 0; t < HULL_INDICES.length; t += 3) {
    const i0 = HULL_INDICES[t] * 2
    const i1 = HULL_INDICES[t + 1] * 2
    const i2 = HULL_INDICES[t + 2] * 2
    const ax = uvs[i0]
    const ay = uvs[i0 + 1]
    const bx = uvs[i1]
    const by = uvs[i1 + 1]
    const cx = uvs[i2]
    const cy = uvs[i2 + 1]
    const e0 = (bx - ax) * (v - ay) - (by - ay) * (u - ax)
    const e1 = (cx - bx) * (v - by) - (cy - by) * (u - bx)
    const e2 = (ax - cx) * (v - cy) - (ay - cy) * (u - cx)
    if (e0 >= -eps && e1 >= -eps && e2 >= -eps) return true
  }
  return false
}

/**
 * Packs `S` species' 8 `[uvX, uvY]` hull vertices into a flat `Float32Array(S * 8 * 2)`
 * plus a ready-to-bind TSL `uniformArray` (`vec2` table of `S * 8` entries, zero extra
 * storage buffer bindings).
 */
export function packMultiSpeciesHulls(hullsArray) {
  if (!Array.isArray(hullsArray) || hullsArray.length === 0) {
    throw new Error('packMultiSpeciesHulls requires a non-empty array of species hulls')
  }
  const S = hullsArray.length
  const uvData = new Float32Array(S * HULL_VERTEX_COUNT * 2)
  const localData = new Float32Array(S * HULL_VERTEX_COUNT * 2)
  const vectors = new Array(S * HULL_VERTEX_COUNT)
  let ratioSum = 0

  for (let s = 0; s < S; s++) {
    const uvs = extractHullUvs(hullsArray[s])
    const baseFloat = s * HULL_VERTEX_COUNT * 2
    const baseVec = s * HULL_VERTEX_COUNT
    uvData.set(uvs, baseFloat)
    for (let c = 0; c < HULL_VERTEX_COUNT; c++) {
      const u = uvs[c * 2]
      const v = uvs[c * 2 + 1]
      localData[baseFloat + c * 2] = u * 2 - 1
      localData[baseFloat + c * 2 + 1] = v * 2 - 1
      vectors[baseVec + c] = new T.Vector2(u, v)
    }
    ratioSum += hullAreaRatio(uvs)
  }

  const avgAreaRatio = ratioSum / S
  const uniformNode = uniformArray(vectors, 'vec2')

  return {
    speciesCount: S,
    uvData,
    localData,
    vectors,
    uniformNode,
    avgAreaRatio,
    avgAreaSaved: Math.max(0, 1 - avgAreaRatio),
  }
}

/**
 * Creates the shared 8-vertex, 18-index (6-triangle CCW) template `BufferGeometry` for
 * single-indirect-draw multi-species impostors (Tier 1, Tier 2, Tier 3 Vista).
 *
 * `cornerId` (`0..7`) is stored in `position.z` AND `uv.x` (while fallback full-quad XY
 * lives in `position.xy` and band V lives in `uv.y`).
 */
export function createHullTemplateGeometry() {
  const geo = new T.BufferGeometry()
  const positions = new Float32Array(HULL_VERTEX_COUNT * 3)
  const normals = new Float32Array(HULL_VERTEX_COUNT * 3)
  const uvs = new Float32Array(HULL_VERTEX_COUNT * 2)

  for (let c = 0; c < HULL_VERTEX_COUNT; c++) {
    const band = c >> 1
    const side = c & 1
    const v = band / 3
    positions[c * 3] = side === 0 ? -1 : 1
    positions[c * 3 + 1] = v * 2 - 1
    positions[c * 3 + 2] = c
    normals[c * 3 + 2] = 1
    uvs[c * 2] = c
    uvs[c * 2 + 1] = v
  }

  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  geo.setIndex(new T.BufferAttribute(HULL_INDICES.slice(), 1))
  return geo
}

/**
 * TSL vertex helper: looks up `{ hullUv, localXY }` for `(speciesIdxNode, cornerIdxNode)`
 * from the packed `uniformArray` (`packMultiSpeciesHulls(...).uniformNode`) with zero
 * storage buffer bindings.
 */
export function evalHullVertexTSL(
  hullUniformNode,
  speciesIdxNode,
  cornerIdxNode = uint(positionGeometry.z.add(0.5)),
) {
  const tableIdx = uint(speciesIdxNode).mul(uint(HULL_VERTEX_COUNT)).add(uint(cornerIdxNode))
  const hullUv = hullUniformNode.element(tableIdx)
  const localXY = hullUv.mul(2.0).sub(float(1.0))
  return { hullUv, localXY }
}
