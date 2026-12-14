import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { float } from 'three/tsl'
import {
  R_PLANET,
  MAX_LEVEL,
  MAX_PATCHES,
  DEFAULT_PATCH_SEGS,
  CUBE_FACES,
  cubeToSphere64,
  createPatchGridGeometry,
  morphGridCoordJS,
  buildPatchVertexTSL,
  evalPatchVertexJS,
  worldToUnitDirJS,
  unitDirToNorthTangentJS,
  sphericalUpJS,
  PlanetQuadtree,
} from '../examples/million-tree-forest/planetQuadtree.js'

function cross3(ax, ay, az, bx, by, bz) {
  return {
    x: ay * bz - az * by,
    y: az * bx - ax * bz,
    z: ax * by - ay * bx,
  }
}

function makePatchDescriptor64(faceIndex, level, uCenter, vCenter, halfUV, camPos, morphKMode = 0) {
  const face = CUBE_FACES[faceIndex]
  const qcx = face.origin[0] + uCenter * face.axisU[0] + vCenter * face.axisV[0]
  const qcy = face.origin[1] + uCenter * face.axisU[1] + vCenter * face.axisV[1]
  const qcz = face.origin[2] + uCenter * face.axisU[2] + vCenter * face.axisV[2]
  const Lc = Math.hypot(qcx, qcy, qcz)
  const ncx = qcx / Lc
  const ncy = qcy / Lc
  const ncz = qcz / Lc

  const relX = ncx * R_PLANET - camPos.x
  const relY = -R_PLANET + ncy * R_PLANET - camPos.y
  const relZ = ncz * R_PLANET - camPos.z
  const patchWorldSpan = (2.0 * halfUV * R_PLANET) / Lc

  const morphStartDist = morphKMode === 1 ? 0.0 : 0.0
  const morphInvRange = morphKMode === 1 ? 1e9 : 0.0

  return {
    face: faceIndex,
    level,
    uCenter,
    vCenter,
    halfUV,
    aPatchRelCam: [Math.fround(relX), Math.fround(relY), Math.fround(relZ), Math.fround(patchWorldSpan)],
    aPatchCubeQ: [Math.fround(qcx), Math.fround(qcy), Math.fround(qcz), Math.fround(Lc)],
    aPatchAxisU: [
      Math.fround(halfUV * face.axisU[0]),
      Math.fround(halfUV * face.axisU[1]),
      Math.fround(halfUV * face.axisU[2]),
      Math.fround(morphStartDist),
    ],
    aPatchAxisV: [
      Math.fround(halfUV * face.axisV[0]),
      Math.fround(halfUV * face.axisV[1]),
      Math.fround(halfUV * face.axisV[2]),
      Math.fround(morphInvRange),
    ],
  }
}

function unitDirToCubeFaceUV(nx, ny, nz) {
  const ax = Math.abs(nx)
  const ay = Math.abs(ny)
  const az = Math.abs(nz)
  let faceIdx = 0
  if (ay >= ax && ay >= az) {
    faceIdx = ny >= 0 ? 0 : 1
  } else if (ax >= ay && ax >= az) {
    faceIdx = nx >= 0 ? 2 : 3
  } else {
    faceIdx = nz >= 0 ? 4 : 5
  }
  const f = CUBE_FACES[faceIdx]
  const w = nx * f.origin[0] + ny * f.origin[1] + nz * f.origin[2]
  const u = (nx * f.axisU[0] + ny * f.axisU[1] + nz * f.axisU[2]) / w
  const v = (nx * f.axisV[0] + ny * f.axisV[1] + nz * f.axisV[2]) / w
  return { faceIdx, u, v }
}

test('createPatchGridGeometry uses 1 vertex attribute and fits WebGPU 8-buffer limit', () => {
  const geo = createPatchGridGeometry(48)
  const attrNames = Object.keys(geo.attributes)
  assert.deepEqual(attrNames, ['position'])
  assert.equal(geo.attributes.position.itemSize, 3)
  assert.equal(geo.attributes.position.count, 49 * 49 + 4 * 48)
  assert.equal(geo.index.count, (48 * 48 + 4 * 48) * 6)
  geo.dispose()

  const qt = new PlanetQuadtree({ segs: 48 })
  assert.equal(Object.keys(qt.geometry.attributes).length, 5)
  assert.equal(qt.mesh.material.side, T.FrontSide)
  qt.dispose()
})

test('all 6 cube faces have outward CCW front-face winding and seamless 12-edge / 8-corner coverage', () => {
  const segs = 8
  const geo = createPatchGridGeometry(segs)
  const pos = geo.attributes.position
  const idx = geo.index.array
  const camOrigin = { x: 0, y: 0, z: 0 }

  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const face = CUBE_FACES[faceIdx]
    const c = cross3(
      face.axisV[0],
      face.axisV[1],
      face.axisV[2],
      face.axisU[0],
      face.axisU[1],
      face.axisU[2],
    )
    assert.ok(c.x === face.origin[0])
    assert.ok(c.y === face.origin[1])
    assert.ok(c.z === face.origin[2])

    const patch = makePatchDescriptor64(faceIdx, 0, 0.0, 0.0, 1.0, camOrigin, 0)
    let interiorTris = 0
    let skirtTris = 0

    for (let i = 0; i < idx.length; i += 3) {
      const i0 = idx[i]
      const i1 = idx[i + 1]
      const i2 = idx[i + 2]

      const s0 = pos.getZ(i0)
      const s1 = pos.getZ(i1)
      const s2 = pos.getZ(i2)

      const v0 = evalPatchVertexJS(patch, pos.getX(i0), pos.getY(i0), s0, segs)
      const v1 = evalPatchVertexJS(patch, pos.getX(i1), pos.getY(i1), s1, segs)
      const v2 = evalPatchVertexJS(patch, pos.getX(i2), pos.getY(i2), s2, segs)

      const e1x = v1.relToCam.x - v0.relToCam.x
      const e1y = v1.relToCam.y - v0.relToCam.y
      const e1z = v1.relToCam.z - v0.relToCam.z
      const e2x = v2.relToCam.x - v0.relToCam.x
      const e2y = v2.relToCam.y - v0.relToCam.y
      const e2z = v2.relToCam.z - v0.relToCam.z
      const nTri = cross3(e1x, e1y, e1z, e2x, e2y, e2z)

      if (s0 === 0 && s1 === 0 && s2 === 0) {
        const nx = (v0.unitDir.x + v1.unitDir.x + v2.unitDir.x) / 3
        const ny = (v0.unitDir.y + v1.unitDir.y + v2.unitDir.y) / 3
        const nz = (v0.unitDir.z + v1.unitDir.z + v2.unitDir.z) / 3
        const dotOut = nTri.x * nx + nTri.y * ny + nTri.z * nz
        assert.ok(dotOut > 0, `Face ${face.name} interior tri ${i / 3} has inward winding dot=${dotOut}`)
        interiorTris++
      } else {
        // Skirt quad triangle: normal must point outward from patch boundary in cube tangent direction
        const gxAvg = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3
        const gzAvg = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3
        const outDirX =
          (Math.abs(gxAvg) > 0.999 ? Math.sign(gxAvg) * face.axisU[0] : 0) +
          (Math.abs(gzAvg) > 0.999 ? Math.sign(gzAvg) * face.axisV[0] : 0)
        const outDirY =
          (Math.abs(gxAvg) > 0.999 ? Math.sign(gxAvg) * face.axisU[1] : 0) +
          (Math.abs(gzAvg) > 0.999 ? Math.sign(gzAvg) * face.axisV[1] : 0)
        const outDirZ =
          (Math.abs(gxAvg) > 0.999 ? Math.sign(gxAvg) * face.axisU[2] : 0) +
          (Math.abs(gzAvg) > 0.999 ? Math.sign(gzAvg) * face.axisV[2] : 0)
        const dotSkirt = nTri.x * outDirX + nTri.y * outDirY + nTri.z * outDirZ
        assert.ok(
          dotSkirt > 0,
          `Face ${face.name} skirt tri ${i / 3} has inward skirt normal dot=${dotSkirt}`,
        )
        skirtTris++
      }
    }

    assert.equal(interiorTris, segs * segs * 2)
    assert.equal(skirtTris, 4 * segs * 2)
  }

  // Verify all 8 cube corners meet identically across 3 touching faces with zero gap
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const hits = []
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f]
          if (sx * face.origin[0] + sy * face.origin[1] + sz * face.origin[2] <= 0) continue
          const u = sx * face.axisU[0] + sy * face.axisU[1] + sz * face.axisU[2]
          const v = sx * face.axisV[0] + sy * face.axisV[1] + sz * face.axisV[2]
          hits.push(cubeToSphere64(f, u, v))
        }
        assert.equal(hits.length, 3)
        for (let k = 1; k < 3; k++) {
          const gap =
            Math.hypot(hits[k].nx - hits[0].nx, hits[k].ny - hits[0].ny, hits[k].nz - hits[0].nz) *
            R_PLANET
          assert.ok(gap < 1e-9, `Corner (${sx},${sy},${sz}) seam gap ${gap}`)
        }
      }
    }
  }

  // Verify all 12 cube edges meet identically at every grid sample along [-1, +1]
  let sharedEdgeSamples = 0
  const edgeSteps = 16
  for (let fA = 0; fA < 6; fA++) {
    for (let fB = fA + 1; fB < 6; fB++) {
      const a = CUBE_FACES[fA]
      const b = CUBE_FACES[fB]
      // Orthogonal faces share an edge; opposite faces do not
      if (a.origin[0] * b.origin[0] + a.origin[1] * b.origin[1] + a.origin[2] * b.origin[2] !== 0) {
        continue
      }
      // Shared edge midpoint in 3D cube coords is a.origin + b.origin
      const mx = a.origin[0] + b.origin[0]
      const my = a.origin[1] + b.origin[1]
      const mz = a.origin[2] + b.origin[2]
      // Tangent axis along the shared edge is perpendicular to both origins
      const tx = Math.abs(mx) === 0 ? 1 : 0
      const ty = Math.abs(my) === 0 ? 1 : 0
      const tz = Math.abs(mz) === 0 ? 1 : 0

      for (let s = 0; s <= edgeSteps; s++) {
        const t = -1.0 + (2.0 * s) / edgeSteps
        const px = mx + t * tx
        const py = my + t * ty
        const pz = mz + t * tz
        const uA = px * a.axisU[0] + py * a.axisU[1] + pz * a.axisU[2]
        const vA = px * a.axisV[0] + py * a.axisV[1] + pz * a.axisV[2]
        const uB = px * b.axisU[0] + py * b.axisU[1] + pz * b.axisU[2]
        const vB = px * b.axisV[0] + py * b.axisV[1] + pz * b.axisV[2]
        const pA = cubeToSphere64(fA, uA, vA)
        const pB = cubeToSphere64(fB, uB, vB)
        const gapMeters = Math.hypot(pA.nx - pB.nx, pA.ny - pB.ny, pA.nz - pB.nz) * R_PLANET
        assert.ok(gapMeters < 1e-9, `Edge ${a.name}/${b.name} sample ${s} gap ${gapMeters} m`)
        sharedEdgeSamples++
      }
    }
  }
  assert.equal(sharedEdgeSamples, 12 * (edgeSteps + 1))
  geo.dispose()
})

test('cancellation-free Float32 evalPatchVertexJS matches Float64 ground truth to <0.05 mm walk, <5 mm 15 km, <1 m 11,500 km orbit', () => {
  const elevFn64 = (nx, ny, nz) => 85.25 * nx - 42.5 * ny + 63.75 * nz + 38.0
  const elevFnF32 = (N) => Math.fround(85.25 * N.x - 42.5 * N.y + 63.75 * N.z + 38.0)

  const measurePatchMaxError = (faceIdx, level, uC, vC, camPos) => {
    const halfUV = Math.pow(2, -level)
    const patch = makePatchDescriptor64(faceIdx, level, uC, vC, halfUV, camPos, 0)
    const face = CUBE_FACES[faceIdx]
    let maxErr = 0

    for (let ir = 0; ir <= 12; ir++) {
      const gz = Math.fround(-1.0 + (2.0 * ir) / 12)
      for (let ic = 0; ic <= 12; ic++) {
        const gx = Math.fround(-1.0 + (2.0 * ic) / 12)
        const u64 = uC + gx * halfUV
        const v64 = vC + gz * halfUV
        const s64 = cubeToSphere64(faceIdx, u64, v64)
        const elev64 = elevFn64(s64.nx, s64.ny, s64.nz)
        const r64 = R_PLANET + elev64
        const truthRelX = s64.nx * r64 - camPos.x
        const truthRelY = -R_PLANET + s64.ny * r64 - camPos.y
        const truthRelZ = s64.nz * r64 - camPos.z

        const f32Res = evalPatchVertexJS(patch, gx, gz, 0.0, 48, elevFnF32)
        const err = Math.hypot(
          f32Res.relToCam.x - truthRelX,
          f32Res.relToCam.y - truthRelY,
          f32Res.relToCam.z - truthRelZ,
        )
        if (err > maxErr) maxErr = err

        // Sanity-check unit normal accuracy
        const nDot = f32Res.unitDir.x * s64.nx + f32Res.unitDir.y * s64.ny + f32Res.unitDir.z * s64.nz
        assert.ok(nDot > 0.999999, `Normal mismatch on face ${face.name}`)
      }
    }
    return maxErr
  }

  const h16 = Math.pow(2, -16)

  // 1) 1.7 m Walk Height: North Pole Hero Meadow (0, 0, 0)
  {
    const s = cubeToSphere64(0, h16, -h16)
    const groundR = R_PLANET + elevFn64(s.nx, s.ny, s.nz)
    const camPos = {
      x: s.nx * (groundR + 1.7),
      y: -R_PLANET + s.ny * (groundR + 1.7),
      z: s.nz * (groundR + 1.7),
    }
    const err = measurePatchMaxError(0, 16, h16, -h16, camPos)
    assert.ok(err < 5e-5, `Walk 1.7m North Pole error ${err} m exceeds 0.05 mm`)
  }

  // 2) 1.7 m Walk Height: Equator (+X face, world x ~ +6,371,000 m, y ~ -6,371,000 m)
  {
    const s = cubeToSphere64(2, 3 * h16, -5 * h16)
    const groundR = R_PLANET + elevFn64(s.nx, s.ny, s.nz)
    const camPos = {
      x: s.nx * (groundR + 1.7),
      y: -R_PLANET + s.ny * (groundR + 1.7),
      z: s.nz * (groundR + 1.7),
    }
    const err = measurePatchMaxError(2, 16, 3 * h16, -5 * h16, camPos)
    assert.ok(err < 5e-5, `Walk 1.7m Equator error ${err} m exceeds 0.05 mm`)
  }

  // 3) 1.7 m Walk Height: South Pole Antipode (world y ~ -12,742,000 m = -2*R_PLANET)
  {
    const s = cubeToSphere64(1, -h16, h16)
    const groundR = R_PLANET + elevFn64(s.nx, s.ny, s.nz)
    const camPos = {
      x: s.nx * (groundR + 1.7),
      y: -R_PLANET + s.ny * (groundR + 1.7),
      z: s.nz * (groundR + 1.7),
    }
    const err = measurePatchMaxError(1, 16, -h16, h16, camPos)
    assert.ok(err < 5e-5, `Walk 1.7m South Pole antipode error ${err} m exceeds 0.05 mm`)
  }

  // 4) 1.7 m Walk Height: 3-Face Cube Corner (u ~ 1, v ~ 1)
  {
    const uCorner = 1.0 - h16
    const vCorner = 1.0 - h16
    const s = cubeToSphere64(0, uCorner, vCorner)
    const groundR = R_PLANET + elevFn64(s.nx, s.ny, s.nz)
    const camPos = {
      x: s.nx * (groundR + 1.7),
      y: -R_PLANET + s.ny * (groundR + 1.7),
      z: s.nz * (groundR + 1.7),
    }
    const err = measurePatchMaxError(0, 16, uCorner, vCorner, camPos)
    assert.ok(err < 5e-5, `Walk 1.7m cube corner error ${err} m exceeds 0.05 mm`)
  }

  // 5) 15 km High-Altitude Flight (Level 10 patches, ~12.4 km span)
  {
    const h10 = Math.pow(2, -10)
    const camPos = { x: 250.0, y: 15000.0, z: -180.0 }
    const err = measurePatchMaxError(0, 10, h10, -h10, camPos)
    assert.ok(err < 5e-3, `15 km altitude error ${err} m exceeds 5 mm`)
  }

  // 6) 11,500 km Deep-Space Orbit across visible planetary disc (North Pole + mid-disc + Equatorial limb)
  {
    const camPos = { x: 0.0, y: 11500000.0, z: 0.0 }
    const errSubSat = measurePatchMaxError(0, 2, 0.25, -0.25, camPos)
    const errMid = measurePatchMaxError(0, 2, 0.75, 0.75, camPos)
    const errLimb = measurePatchMaxError(2, 2, 0.25, 0.75, camPos)
    assert.ok(errSubSat < 1.0, `11,500 km orbit sub-satellite error ${errSubSat} m exceeds 1 m`)
    assert.ok(errMid < 1.0, `11,500 km orbit mid-disc error ${errMid} m exceeds 1 m`)
    assert.ok(errLimb < 1.0, `11,500 km orbit equatorial limb error ${errLimb} m exceeds 1 m`)
  }
})

test('CDLOD morphing keeps morphK=0 exact, holds even vertices fixed, and collapses child onto parent grid at morphK=1', () => {
  const segs = DEFAULT_PATCH_SEGS

  for (let i = 0; i <= segs; i++) {
    const g = Math.fround(-1.0 + (2.0 * i) / segs)
    // At morphK = 0, every coordinate is bit-for-bit identical
    assert.equal(morphGridCoordJS(g, 0.0, segs), g)

    const gMorphed1 = morphGridCoordJS(g, 1.0, segs)
    if (i % 2 === 0) {
      // Even vertices stay untouched on the parent grid
      assert.ok(
        Math.abs(gMorphed1 - g) < 2e-7,
        `Even grid index ${i} shifted by ${Math.abs(gMorphed1 - g)}`,
      )
    } else {
      // Odd vertices sit at the exact midpoint of neighbor even vertices at morphK=0
      // and snap cleanly onto the neighbor even parent-grid vertex at morphK=1
      const gEvenPrev = Math.fround(-1.0 + (2.0 * (i - 1)) / segs)
      const gEvenNext = Math.fround(-1.0 + (2.0 * (i + 1)) / segs)
      const midpoint = 0.5 * (gEvenPrev + gEvenNext)
      assert.ok(Math.abs(g - midpoint) < 2e-7)
      assert.ok(
        Math.abs(gMorphed1 - gEvenPrev) < 2e-7,
        `Odd grid index ${i} failed to snap to parent even line: got ${gMorphed1} vs ${gEvenPrev}`,
      )
    }
  }

  // End-to-end 3D verification: child patch (level 12) at morphK=1 lands on the exact same
  // 3D vertices as its parent patch (level 11) with zero pop!
  const camPos = { x: 0, y: 1200, z: 0 }
  const parentHalf = Math.pow(2, -11)
  const childHalf = Math.pow(2, -12)
  const parentPatch = makePatchDescriptor64(0, 11, 0.0, 0.0, parentHalf, camPos, 0)
  const childPatch = makePatchDescriptor64(0, 12, childHalf, childHalf, childHalf, camPos, 1)
  const elevFn = (N) => Math.fround(240.0 * Math.sin(N.x * 800.0) + 120.0 * Math.cos(N.z * 800.0))

  for (let ir = 0; ir <= segs; ir++) {
    for (let ic = 0; ic <= segs; ic++) {
      const gxChild = Math.fround(-1.0 + (2.0 * ic) / segs)
      const gzChild = Math.fround(-1.0 + (2.0 * ir) / segs)
      const childVtx = evalPatchVertexJS(childPatch, gxChild, gzChild, 0.0, segs, elevFn)
      assert.equal(childVtx.morphK, 1.0)

      // Corresponding even vertex index in parent quadrant [0, +1] x [0, +1]
      const evenCol = ic - (ic % 2)
      const evenRow = ir - (ir % 2)
      const gxParent = Math.fround(evenCol / segs)
      const gzParent = Math.fround(evenRow / segs)
      const parentVtx = evalPatchVertexJS(parentPatch, gxParent, gzParent, 0.0, segs, elevFn)

      const popDist = Math.hypot(
        childVtx.relToCam.x - parentVtx.relToCam.x,
        childVtx.relToCam.y - parentVtx.relToCam.y,
        childVtx.relToCam.z - parentVtx.relToCam.z,
      )
      assert.ok(popDist < 1e-3, `Child->Parent CDLOD morph pop ${popDist} m at (${ic},${ir})`)
    }
  }
})

test('PlanetQuadtree.update produces bounded patches and full horizon/disc coverage from 1.7 m walk to 11,500 km orbit', () => {
  const occMat = new T.MeshBasicNodeMaterial({ side: T.FrontSide })
  const qt = new PlanetQuadtree({ occluderMaterial: occMat })
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.25, 100000000)

  const altitudes = [
    { label: '1.7 m Walk', alt: 1.7, pitchDownDeg: 14, far: 120000, expectMaxLevel: MAX_LEVEL },
    { label: '3.8 km Alpine', alt: 3800, pitchDownDeg: 22, far: 600000, expectMinLevelAtLeast: 10 },
    { label: '18 km Flight', alt: 18000, pitchDownDeg: 28, far: 2500000, expectMinLevelAtLeast: 8 },
    { label: '95 km Sub-orbital', alt: 95000, pitchDownDeg: 35, far: 6000000, expectMinLevelAtLeast: 5 },
    { label: '420 km LEO', alt: 420000, pitchDownDeg: 48, far: 12000000, expectMinLevelAtLeast: 3 },
    {
      label: '11,500 km Orbit',
      alt: 11500000,
      pitchDownDeg: 90,
      far: 80000000,
      expectMinLevelAtLeast: 1,
    },
  ]

  let prevMinSpan = 0
  for (const cfg of altitudes) {
    cam.far = cfg.far
    cam.updateProjectionMatrix()
    cam.position.set(0, cfg.alt, 0)
    const pitchRad = (cfg.pitchDownDeg * Math.PI) / 180
    cam.up.set(0, 1, 0)
    if (cfg.pitchDownDeg >= 89.9) {
      cam.up.set(0, 0, -1)
      cam.lookAt(0, -R_PLANET, 0)
    } else {
      cam.lookAt(0, cfg.alt - Math.sin(pitchRad) * 10000, -Math.cos(pitchRad) * 10000)
    }

    const count = qt.update(cam)
    assert.ok(count >= 1 && count <= MAX_PATCHES, `${cfg.label}: invalid patch count ${count}`)
    assert.equal(qt.mesh.count, count)
    assert.equal(qt.occluderMesh.count, count)
    assert.equal(qt.mesh.position.y, cfg.alt)
    assert.equal(qt.occluderMesh.position.y, cfg.alt)

    if (cfg.expectMaxLevel !== undefined) {
      assert.equal(qt.stats.maxLevel, cfg.expectMaxLevel, `${cfg.label} should reach level 16 underfoot`)
      const vertexSpacing = qt.stats.minPatchSpan / DEFAULT_PATCH_SEGS
      assert.ok(
        vertexSpacing > 3.5 && vertexSpacing < 4.5,
        `Expected ~4.0 m ground vertex spacing at 1.7 m walk height, got ${vertexSpacing.toFixed(2)} m`,
      )
    }
    if (cfg.expectMinLevelAtLeast !== undefined) {
      assert.ok(
        qt.stats.maxLevel >= cfg.expectMinLevelAtLeast,
        `${cfg.label}: maxLevel ${qt.stats.maxLevel} too coarse`,
      )
    }
    assert.ok(
      qt.stats.minPatchSpan >= prevMinSpan,
      `${cfg.label}: minPatchSpan ${qt.stats.minPatchSpan} should grow monotonically with altitude`,
    )
    prevMinSpan = qt.stats.minPatchSpan
  }

  // Verify 100% hole-free visible-disc coverage at 11,500 km Orbit by ray-casting across the full planetary disc
  // (including grazing limb rays at 99.5% of the spherical horizon disc!)
  const rCam = R_PLANET + 11500000.0
  const sinHorizon = R_PLANET / rCam
  const maxLimbAngle = Math.asin(sinHorizon) * 0.995

  let testedDiscRays = 0
  for (let iy = -12; iy <= 12; iy++) {
    for (let ix = -12; ix <= 12; ix++) {
      // Offset slightly from integer grid lines so rays probe patch interiors (while still reaching 99.5% limb)
      const ox = ix === 0 && iy === 0 ? 0.07 : ix + 0.13
      const oy = ix === 0 && iy === 0 ? -0.11 : iy - 0.09
      const rNorm = Math.min(1.0, Math.hypot(ox, oy) / 12.15)
      if (Math.hypot(ix, iy) > 12.01) continue
      const ang = rNorm * maxLimbAngle
      const az = Math.atan2(oy, ox)
      // Ray from camera (0, 11500000, 0) downward toward planet center (0, -R_PLANET, 0)
      const dx = Math.sin(ang) * Math.cos(az)
      const dy = -Math.cos(ang)
      const dz = Math.sin(ang) * Math.sin(az)

      // Ray-sphere intersection with |P - (0, -R_PLANET, 0)| = R_PLANET
      const b = rCam * dy
      const c = rCam * rCam - R_PLANET * R_PLANET
      const disc = b * b - c
      assert.ok(disc > 0)
      const tHit = -b - Math.sqrt(disc)
      const hx = dx * tHit
      const hy = 11500000.0 + dy * tHit
      const hz = dz * tHit
      const nx = hx / R_PLANET
      const ny = (hy + R_PLANET) / R_PLANET
      const nz = hz / R_PLANET

      const { faceIdx, u, v } = unitDirToCubeFaceUV(nx, ny, nz)
      let coveringPatches = 0
      for (let p = 0; p < qt.activeCount; p++) {
        const patch = qt.getPatch(p)
        if (patch.face !== faceIdx) continue
        if (
          u >= patch.uCenter - patch.halfUV - 1e-12 &&
          u <= patch.uCenter + patch.halfUV + 1e-12 &&
          v >= patch.vCenter - patch.halfUV - 1e-12 &&
          v <= patch.vCenter + patch.halfUV + 1e-12
        ) {
          coveringPatches++
        }
      }
      assert.equal(
        coveringPatches,
        1,
        `11,500 km disc ray (ix=${ix}, iy=${iy}, rNorm=${rNorm.toFixed(2)}) covered by ${coveringPatches} patches (expected 1)`,
      )
      testedDiscRays++
    }
  }
  assert.ok(testedDiscRays > 400)

  // Verify walk mode across a 45-degree cube-face seam (+Y / -Z edge) has zero horizon or seam holes
  {
    const seamDir = cubeToSphere64(0, 0.0, -0.998)
    const rWalk = R_PLANET + 1.7
    cam.fov = 65
    cam.far = 150000
    cam.updateProjectionMatrix()
    cam.position.set(seamDir.nx * rWalk, -R_PLANET + seamDir.ny * rWalk, seamDir.nz * rWalk)
    const up = sphericalUpJS(cam.position)
    cam.up.set(up.x, up.y, up.z)
    // Look across the +Y / -Z cube edge toward the southern (-Z) horizon
    const lookTarget = cubeToSphere64(5, 0.0, 0.85)
    cam.lookAt(lookTarget.nx * R_PLANET, -R_PLANET + lookTarget.ny * R_PLANET, lookTarget.nz * R_PLANET)
    const seamCount = qt.update(cam)
    assert.ok(seamCount >= 1 && seamCount <= MAX_PATCHES)
    assert.equal(qt.stats.maxLevel, MAX_LEVEL)

    // Both Face 0 (+Y) and Face 5 (-Z) must contribute active patches seamlessly across the cube edge
    let hasFace0 = false
    let hasFace5 = false
    for (let i = 0; i < qt.activeCount; i++) {
      const f = qt.getPatch(i).face
      if (f === 0) hasFace0 = true
      if (f === 5) hasFace5 = true
    }
    assert.ok(
      hasFace0 && hasFace5,
      'Expected seamless active patches on both +Y and -Z faces across seam',
    )
  }

  // Verify walk mode at South Pole Antipode (0, -2*R_PLANET - 1.7, 0) & pathological 145-deg ultra-wide FOV
  cam.fov = 145
  cam.far = 200000
  cam.updateProjectionMatrix()
  cam.position.set(0, -2 * R_PLANET - 1.7, 0)
  cam.up.set(0, 0, 1)
  cam.lookAt(0, -2 * R_PLANET + 500, 1000)
  const antipodeCount = qt.update(cam)
  assert.ok(antipodeCount >= 1 && antipodeCount <= MAX_PATCHES)
  assert.equal(qt.stats.maxLevel, MAX_LEVEL)

  occMat.dispose()
  qt.dispose()
})

test('TSL builder and JS spherical camera helpers produce consistent coordinates', () => {
  const vtxNodes = buildPatchVertexTSL((unitDir) => unitDir.y.mul(float(10.0)), 48)
  assert.ok(vtxNodes.relToCam)
  assert.ok(vtxNodes.unitDir)
  assert.ok(vtxNodes.elev)
  assert.ok(vtxNodes.patchSpan)
  assert.ok(vtxNodes.morphK)

  const north = worldToUnitDirJS(0, 1.7, 0)
  assert.ok(Math.abs(north.ny - 1.0) < 1e-12)
  assert.ok(Math.abs(north.seaAlt - 1.7) < 1e-9)

  const heroTan = unitDirToNorthTangentJS(north.nx, north.ny, north.nz)
  assert.equal(heroTan.inHeroHemisphere, true)
  assert.equal(heroTan.tx, 0)
  assert.equal(heroTan.tz, 0)

  // At 3,840 m from North Pole, tangent (tx, tz) matches world (wx, wz) to < 1 mm
  const wx = 3840.0
  const wz = -2450.0
  const wy = Math.sqrt(R_PLANET * R_PLANET - wx * wx - wz * wz) - R_PLANET
  const uHero = worldToUnitDirJS(wx, wy, wz)
  const tHero = unitDirToNorthTangentJS(uHero.nx, uHero.ny, uHero.nz)
  assert.equal(tHero.inHeroHemisphere, true)
  assert.ok(Math.hypot(tHero.tx - wx, tHero.tz - wz) < 1e-3)

  const south = worldToUnitDirJS(0, -2 * R_PLANET - 10.0, 0)
  assert.ok(Math.abs(south.ny + 1.0) < 1e-12)
  assert.ok(Math.abs(south.seaAlt - 10.0) < 1e-8)
  assert.equal(unitDirToNorthTangentJS(south).inHeroHemisphere, false)

  const upEq = sphericalUpJS({ x: R_PLANET + 50, y: -R_PLANET, z: 0 })
  assert.ok(Math.abs(upEq.x - 1.0) < 1e-12)
  assert.ok(Math.abs(upEq.y) < 1e-12)
  assert.ok(Math.abs(upEq.z) < 1e-12)
})
