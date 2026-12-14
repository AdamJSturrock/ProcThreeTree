import * as T from 'three/webgpu'

export const MAP_N = 512
export const MAP_SPAN = 7680.0
export const MAP_HALF = MAP_SPAN * 0.5
export const MAP_STEP = MAP_SPAN / MAP_N // 15.0 m per texel
export const HEIGHT_BIAS = 36.0
export const SEA_LEVEL = 0.0

function mulberry32(seed) {
  let a = (seed >>> 0) || 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ss = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

// Fast seeded 2D Gradient Perlin Noise (zero grid alignment, zero periodic crater walls!)
function makeNoise2D(seed) {
  const rnd = mulberry32(seed)
  const perm = new Uint8Array(512)
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = p[i]
    p[i] = p[j]
    p[j] = tmp
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const gx = new Float32Array(256)
  const gy = new Float32Array(256)
  for (let i = 0; i < 256; i++) {
    const a = rnd() * Math.PI * 2
    gx[i] = Math.cos(a)
    gy[i] = Math.sin(a)
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  const grad2 = (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = fade(xf)
    const v = fade(yf)
    const X = xi & 255
    const Y = yi & 255
    const h00 = perm[perm[X] + Y]
    const h10 = perm[perm[X + 1] + Y]
    const h01 = perm[perm[X] + Y + 1]
    const h11 = perm[perm[X + 1] + Y + 1]
    const n00 = gx[h00] * xf + gy[h00] * yf
    const n10 = gx[h10] * (xf - 1) + gy[h10] * yf
    const n01 = gx[h01] * xf + gy[h01] * (yf - 1)
    const n11 = gx[h11] * (xf - 1) + gy[h11] * (yf - 1)
    const nx0 = n00 + (n10 - n00) * u
    const nx1 = n01 + (n11 - n01) * u
    return nx0 + (nx1 - nx0) * v
  }
  // Golden-angle rotated multi-octave FBM (completely non-repeating!)
  const fbm = (x, y, octaves = 6) => {
    let sum = 0,
      amp = 0.5,
      norm = 0
    let px = x,
      py = y
    for (let o = 0; o < octaves; o++) {
      sum += grad2(px, py) * amp
      norm += amp
      const nx = (px * 0.8 - py * 0.6) * 2.07 + 13.7
      const ny = (px * 0.6 + py * 0.8) * 2.07 - 9.3
      px = nx
      py = ny
      amp *= 0.5
    }
    return sum / norm
  }
  // Domain-warped ridged multifractal FBM (Matterhorn/Dolomites jagged alpine peaks & drainage ridges!)
  const ridged = (x, y, octaves = 6) => {
    const wx = x + fbm(x * 0.65 + 4.1, y * 0.65 - 2.7, 3) * 0.85
    const wy = y + fbm(x * 0.65 - 7.3, y * 0.65 + 5.9, 3) * 0.85
    let sum = 0,
      amp = 0.55,
      weight = 1.0,
      norm = 0
    let px = wx,
      py = wy
    for (let o = 0; o < octaves; o++) {
      let n = 1.0 - Math.abs(grad2(px, py))
      n = n * n * weight
      weight = Math.min(1.0, Math.max(0.18, n * 1.65))
      sum += n * amp
      norm += amp
      const nx = (px * 0.8 - py * 0.6) * 2.09 + 7.1
      const ny = (px * 0.6 + py * 0.8) * 2.09 - 11.4
      px = nx
      py = ny
      amp *= 0.48
    }
    return sum / norm
  }
  return { grad2, fbm, ridged }
}

// Fast binary min-heap for Barnes (2014) Priority-Flood depression filling & watershed routing
class MinHeap {
  constructor(cap) {
    this.k = new Float32Array(cap)
    this.v = new Int32Array(cap)
    this.size = 0
  }
  push(key, val) {
    let i = this.size++
    const k = this.k,
      v = this.v
    k[i] = key
    v[i] = val
    while (i > 0) {
      const p = (i - 1) >> 1
      if (k[p] <= k[i]) break
      const tk = k[p],
        tv = v[p]
      k[p] = k[i]
      v[p] = v[i]
      k[i] = tk
      v[i] = tv
      i = p
    }
  }
  pop() {
    const k = this.k,
      v = this.v
    const out = v[0]
    const n = --this.size
    if (n > 0) {
      k[0] = k[n]
      v[0] = v[n]
      let i = 0
      while (true) {
        let l = (i << 1) + 1
        let r = l + 1
        let sm = i
        if (l < n && k[l] < k[sm]) sm = l
        if (r < n && k[r] < k[sm]) sm = r
        if (sm === i) break
        const tk = k[i],
          tv = v[i]
        k[i] = k[sm]
        v[i] = v[sm]
        k[sm] = tk
        v[sm] = tv
        i = sm
      }
    }
    return out
  }
}

export function buildWorldTerrain(seed = 4281) {
  const N = MAP_N
  const total = N * N
  const rnd = mulberry32(seed)
  const noise = makeNoise2D(seed)
  const h = new Float32Array(total)
  const erosion = new Float32Array(total)

  // Seeded organic lake basin offset inside the scenic central/northern valley
  const lakeTargetX = -180 + (rnd() - 0.5) * 320
  const lakeTargetZ = -260 + (rnd() - 0.5) * 240
  const lakeRadX = 185 + rnd() * 75
  const lakeRadZ = 140 + rnd() * 65
  const coastBias = 680 + (rnd() - 0.5) * 180

  // ── Stage 1: Seeded Non-Repeating Alpine Mountain Ranges + Central Valley + Sweeping Coastline ─
  for (let iz = 0; iz < N; iz++) {
    const wz = (iz + 0.5) * MAP_STEP - MAP_HALF
    for (let ix = 0; ix < N; ix++) {
      const wx = (ix + 0.5) * MAP_STEP - MAP_HALF
      const idx = iz * N + ix

      // Sweeping curved coastline along the south (non-repeating FBM coves & headlands!)
      const cWarp = noise.fbm(wx / 1650 + 3.1, 0.7, 4) * 620 + noise.fbm(wx / 520 - 1.4, 2.3, 3) * 155
      const coastZ = coastBias + cWarp
      const seaDist = wz - coastZ

      // Non-repeating domain-warped alpine massif rising dramatically to the north/west/east
      const dOrigin = Math.hypot(wx, wz)
      const ridge = noise.ridged(wx / 1850 + 1.3, wz / 1850 - 0.9, 6)
      const detailH = noise.fbm(wx / 460 - 2.1, wz / 460 + 3.4, 5) * 26
      // Keep vast sweeping forested valleys (35-175m) with towering eroded alpine peaks rising sharply above 220-450m!
      const broadSlope = ss(1500, -3200, wz) * 95 + ss(1600, 3600, Math.abs(wx)) * 42
      const mtnMask = ss(320, 1250, dOrigin) * (0.36 + 0.96 * ss(250, -1750, wz))
      const peakH = Math.pow(Math.max(0, ridge), 2.15) * 485 * mtnMask

      // Gentle scenic valley & meadow floor near (0,0) so Hero Grove & Wildflower Meadow are lush & walkable
      const meadowFlat = Math.exp(-(wx * wx + wz * wz) / (190 * 190))
      const inlandH = 38 + detailH * (1 - 0.65 * meadowFlat) + (broadSlope + peakH) * (1 - 0.88 * meadowFlat)

      // Smooth descent into curved sandy coastline & deep ocean seabed (-38m)
      const coastDrop = ss(-380, 30, seaDist)
      const seaDepth = Math.pow(Math.min(1, Math.max(0, seaDist / 480)), 0.82) * 38
      // Occasional scenic offshore rocky islets
      const islet =
        seaDist > 220 && seaDist < 1200
          ? Math.max(0, noise.fbm(wx / 320 + 8.2, wz / 320 - 4.1, 4) - 0.28) * 65
          : 0
      let elev = inlandH * (1 - coastDrop) - seaDepth + islet

      // Sculpt a crisp deep glacial tarn/lake depression in the sunlit mid-valley so Priority-Flood fills a true Alpine Lake!
      const lx = (wx - lakeTargetX) / lakeRadX
      const lz = (wz - lakeTargetZ) / lakeRadZ
      const lWarp = noise.fbm(wx / 140 + 5.1, wz / 140 - 3.3, 3) * 0.42
      const lDist = Math.hypot(lx, lz) + lWarp
      if (lDist < 1.55) {
        const bowl = ss(1.5, 0.22, lDist)
        elev -= bowl * 36
      }

      // Softly feather map borders so MirroredRepeatWrapping never has sharp border cliffs
      const edgeT = Math.max(Math.abs(wx), Math.abs(wz))
      if (edgeT > MAP_HALF - 260) {
        const ef = ss(MAP_HALF - 260, MAP_HALF, edgeT)
        elev = elev * (1 - ef * 0.25)
      }
      h[idx] = elev
    }
  }

  // ── Stage 2: 32,000-Droplet Hydraulic Erosion (Carves REAL Alpine Gullies, Arêtes & Scree!) ─
  const DROPLETS = 32000
  for (let d = 0; d < DROPLETS; d++) {
    let px = 4 + rnd() * (N - 9)
    let pz = 4 + rnd() * (N - 9)
    // Concentrate 75% of rainfall on inland highlands & mountains
    if (d % 4 !== 0) pz = 4 + rnd() * (N * 0.68)
    let dirX = 0,
      dirZ = 0,
      speed = 1.0,
      water = 1.0,
      sed = 0.0

    for (let step = 0; step < 36; step++) {
      const ix = Math.floor(px)
      const iz = Math.floor(pz)
      if (ix < 2 || ix >= N - 3 || iz < 2 || iz >= N - 3) break
      const fx = px - ix
      const fz = pz - iz
      const i00 = iz * N + ix
      const h00 = h[i00],
        h10 = h[i00 + 1],
        h01 = h[i00 + N],
        h11 = h[i00 + N + 1]
      const curH = (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz
      if (curH <= SEA_LEVEL + 0.5) break
      // Protect immediate central meadow (0,0) from erosion gullies
      const wxC = px * MAP_STEP - MAP_HALF
      const wzC = pz * MAP_STEP - MAP_HALF
      if (wxC * wxC + wzC * wzC < 95 * 95) break

      const gx = (h10 - h00) * (1 - fz) + (h11 - h01) * fz
      const gz = (h01 - h00) * (1 - fx) + (h11 - h10) * fx
      dirX = dirX * 0.28 - gx * 0.72
      dirZ = dirZ * 0.28 - gz * 0.72
      const len = Math.hypot(dirX, dirZ)
      if (len < 1e-4) {
        const a = rnd() * Math.PI * 2
        dirX = Math.cos(a)
        dirZ = Math.sin(a)
      } else {
        dirX /= len
        dirZ /= len
      }
      const npx = px + dirX
      const npz = pz + dirZ
      const nix = Math.floor(npx)
      const niz = Math.floor(npz)
      if (nix < 2 || nix >= N - 3 || niz < 2 || niz >= N - 3) break
      const nfx = npx - nix
      const nfz = npz - niz
      const ni00 = niz * N + nix
      const newH =
        (h[ni00] * (1 - nfx) + h[ni00 + 1] * nfx) * (1 - nfz) +
        (h[ni00 + N] * (1 - nfx) + h[ni00 + N + 1] * nfx) * nfz
      const dh = newH - curH
      const cap = Math.max(-dh * speed * water * 4.2, 0.08)

      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.28
        sed -= dep
        h[i00] += dep * (1 - fx) * (1 - fz)
        h[i00 + 1] += dep * fx * (1 - fz)
        h[i00 + N] += dep * (1 - fx) * fz
        h[i00 + N + 1] += dep * fx * fz
      } else {
        const ero = Math.min((cap - sed) * 0.3, -dh * 0.85, 1.8)
        sed += ero
        // 3x3 smooth erosion kernel carves crisp organic gullies without spiky 1-pixel holes
        const w0 = ero * 0.44
        const w1 = ero * 0.1
        const w2 = ero * 0.04
        h[i00] -= w0
        h[i00 - 1] -= w1
        h[i00 + 1] -= w1
        h[i00 - N] -= w1
        h[i00 + N] -= w1
        h[i00 - N - 1] -= w2
        h[i00 - N + 1] -= w2
        h[i00 + N - 1] -= w2
        h[i00 + N + 1] -= w2
        erosion[i00] = Math.min(1, erosion[i00] + ero * 0.35)
      }
      speed = Math.sqrt(Math.max(0.05, speed * speed + Math.max(0, -dh) * 2.5))
      water *= 0.96
      px = npx
      pz = npz
    }
  }

  // ── Stage 3: Priority-Flood Depression Filling + D8 Dendritic Watershed & Feeder Streams! ─
  const visited = new Uint8Array(total)
  const filled = new Float32Array(total)
  const downstream = new Int32Array(total).fill(-1)
  const popOrder = new Int32Array(total)
  const heap = new MinHeap(total + 16)

  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const idx = iz * N + ix
      const onBorder = ix === 0 || ix === N - 1 || iz === 0 || iz === N - 1
      if (onBorder || h[idx] <= SEA_LEVEL) {
        visited[idx] = 1
        filled[idx] = Math.max(h[idx], SEA_LEVEL)
        heap.push(filled[idx], idx)
      }
    }
  }

  const dx8 = [-1, 1, 0, 0, -1, 1, -1, 1]
  const dz8 = [0, 0, -1, 1, -1, -1, 1, 1]
  let popCount = 0
  while (heap.size > 0) {
    const c = heap.pop()
    popOrder[popCount++] = c
    const cx = c % N
    const cz = (c - cx) / N
    const ch = filled[c]
    for (let k = 0; k < 8; k++) {
      const nx = cx + dx8[k]
      const nz = cz + dz8[k]
      if (nx < 0 || nx >= N || nz < 0 || nz >= N) continue
      const ni = nz * N + nx
      if (visited[ni]) continue
      visited[ni] = 1
      downstream[ni] = c
      // Tiny epsilon guarantees monotonic downhill drainage even across flat lake surfaces
      filled[ni] = Math.max(h[ni], ch + 0.0025)
      heap.push(filled[ni], ni)
    }
  }

  // D8 Flow Accumulation in reverse topological order (highest peak -> ocean!)
  const flowAcc = new Float32Array(total)
  for (let i = 0; i < total; i++) flowAcc[i] = h[i] > SEA_LEVEL + 0.2 ? 1.0 : 0.0
  for (let p = popCount - 1; p >= 0; p--) {
    const c = popOrder[p]
    const dn = downstream[c]
    if (dn >= 0) flowAcc[dn] += flowAcc[c]
  }

  // Compute exact water surface, carve dendritic feeder streams & winding rivers strictly BELOW valley banks!
  const bedH = new Float32Array(h)
  const waterDepth = new Float32Array(total)
  const streamFlux = new Float32Array(total)
  const flowX = new Float32Array(total)
  const flowZ = new Float32Array(total)

  // 1) Natural Priority-Flood Alpine Lakes (strictly valley basins below 140m where filled > h + 0.6m!)
  for (let i = 0; i < total; i++) {
    if (h[i] > SEA_LEVEL && h[i] < 140) {
      const lakeD = filled[i] - h[i]
      if (lakeD > 0.6) {
        waterDepth[i] = lakeD
      }
    }
  }

  // 2) Realistic Dendritic Feeder Streams (flowAcc >= 165) -> Winding Creeks (600+) -> Main Valley Rivers (2000+)!
  // Emerge naturally below the glacial snowline (h < 185m) so water NEVER paints over high snow cliffs!
  for (let i = 0; i < total; i++) {
    const fa = flowAcc[i]
    if (fa < 165 || h[i] <= SEA_LEVEL || h[i] > 185) continue
    const cx = i % N
    const cz = (i - cx) / N
    const dn = downstream[i]
    let fvx = 0,
      fvz = 1
    if (dn >= 0) {
      const dnx = dn % N
      const dnz = (dn - dnx) / N
      const dl = Math.hypot(dnx - cx, dnz - cz) || 1
      fvx = (dnx - cx) / dl
      fvz = (dnz - cz) / dl
    }
    const flux = Math.min(1.0, Math.log2(fa / 120) / 7.5)
    // Natural realistic widths: narrow 15m mountain feeder streams -> 30m creeks -> 55m meandering valley rivers!
    const rad = fa > 2400 ? 2 : 1
    const bankW = fa > 2400 ? 2.15 : fa > 650 ? 1.45 : 0.95
    const maxCarve = Math.min(4.8, 0.75 + Math.pow(fa / 160, 0.36) * 1.35)
    const surfY = filled[i] - 0.55

    for (let oz = -rad; oz <= rad; oz++) {
      const nz = cz + oz
      if (nz < 1 || nz >= N - 1) continue
      for (let ox = -rad; ox <= rad; ox++) {
        const nx = cx + ox
        if (nx < 1 || nx >= N - 1) continue
        const distT = Math.hypot(ox, oz)
        if (distT > bankW) continue
        const ni = nz * N + nx
        const t = 1 - distT / bankW
        const prof = t * t * (3 - 2 * t)
        const targetBed = surfY - maxCarve * prof
        if (targetBed < bedH[ni]) {
          bedH[ni] = targetBed
        }
        const dHere = surfY - bedH[ni]
        if (dHere > 0.08 && dHere > waterDepth[ni]) {
          waterDepth[ni] = dHere
        }
        if (dHere > 0.08 && flux * prof > streamFlux[ni]) {
          streamFlux[ni] = flux * prof
          flowX[ni] = fvx
          flowZ[ni] = fvz
        }
      }
    }
  }

  // 3) Smooth riverbed & flow directions gently (1 pass) so stream banks & rapids look silky natural
  const flowXSm = new Float32Array(total)
  const flowZSm = new Float32Array(total)
  for (let iz = 1; iz < N - 1; iz++) {
    for (let ix = 1; ix < N - 1; ix++) {
      const i = iz * N + ix
      const sx = flowX[i] * 2 + flowX[i - 1] + flowX[i + 1] + flowX[i - N] + flowX[i + N]
      const sz = flowZ[i] * 2 + flowZ[i - 1] + flowZ[i + 1] + flowZ[i - N] + flowZ[i + N]
      const sl = Math.hypot(sx, sz)
      if (sl > 0.01) {
        flowXSm[i] = sx / sl
        flowZSm[i] = sz / sl
      } else {
        flowXSm[i] = 0.25
        flowZSm[i] = 0.968
      }
      // Ocean depth below SEA_LEVEL = 0.0m
      if (bedH[i] < SEA_LEVEL) {
        const od = SEA_LEVEL - bedH[i]
        if (od > waterDepth[i]) waterDepth[i] = od
      }
    }
  }

  // ── Auto-discover iconic scenic Camera Spots for THIS Seed! ────────────────
  // 1) Tallest snow-capped peak in the northern range
  let peakX = 0,
    peakZ = -1800,
    peakY = 120
  // 2) Largest natural Alpine Lake / deep inland water body
  let lakeBestX = lakeTargetX,
    lakeBestZ = lakeTargetZ,
    lakeBestY = 30,
    lakeBestScore = -1
  // 3) Main river mouth / coastal estuary where the biggest river meets the ocean!
  let coastBestX = 0,
    coastBestZ = 700,
    coastBestScore = -1
  // 4) Scenic mid-valley river overlook
  let riverMidX = -60,
    riverMidZ = 220,
    riverMidScore = -1

  for (let iz = 24; iz < N - 24; iz += 2) {
    const wz = (iz + 0.5) * MAP_STEP - MAP_HALF
    for (let ix = 24; ix < N - 24; ix += 2) {
      const wx = (ix + 0.5) * MAP_STEP - MAP_HALF
      const i = iz * N + ix
      const y = bedH[i]
      if (wz < -400 && Math.abs(wx) < 2200 && y > peakY) {
        peakY = y
        peakX = wx
        peakZ = wz
      }
      // Best Alpine Lake cell (deep flat valley lake away from snow cliffs & ocean!)
      if (y > 4 && y < 95 && waterDepth[i] > 2.2 && streamFlux[i] < 0.25 && Math.abs(wx) < 1500 && Math.abs(wz) < 1300) {
        const sc = waterDepth[i] * 4 - Math.hypot(wx - lakeTargetX, wz - lakeTargetZ) * 0.015
        if (sc > lakeBestScore) {
          lakeBestScore = sc
          lakeBestX = wx
          lakeBestZ = wz
          lakeBestY = y + waterDepth[i]
        }
      }
      // Best Coastal Estuary / River-meets-Sea overlook
      if (y > -3 && y < 3 && Math.abs(wx) < 1500 && wz > 200 && wz < 1700) {
        const sc = flowAcc[i] + (waterDepth[i] > 0.2 ? 120 : 0) - Math.abs(wx) * 0.15
        if (sc > coastBestScore) {
          coastBestScore = sc
          coastBestX = wx
          coastBestZ = wz
        }
      }
      // Scenic mid-valley river cell
      if (y > 6 && y < 65 && streamFlux[i] > 0.25 && wz > -150 && wz < 520 && Math.abs(wx) < 900) {
        const sc = flowAcc[i] - Math.abs(wx) * 0.35
        if (sc > riverMidScore) {
          riverMidScore = sc
          riverMidX = wx
          riverMidZ = wz
        }
      }
    }
  }

  // ── Pack GPU Textures (HalfFloatType worldMapTex + UnsignedByteType worldFlowTex) ─
  const mapHalf = new Uint16Array(total * 4)
  const flowByte = new Uint8Array(total * 4)
  const toHalf = T.DataUtils.toHalfFloat

  for (let iz = 0; iz < N; iz++) {
    const zm = Math.max(0, iz - 1)
    const zp = Math.min(N - 1, iz + 1)
    for (let ix = 0; ix < N; ix++) {
      const xm = Math.max(0, ix - 1)
      const xp = Math.min(N - 1, ix + 1)
      const i = iz * N + ix
      const o = i * 4
      mapHalf[o] = toHalf(bedH[i] - HEIGHT_BIAS)
      mapHalf[o + 1] = toHalf(waterDepth[i])
      mapHalf[o + 2] = toHalf(streamFlux[i])
      mapHalf[o + 3] = toHalf(erosion[i])

      // Precomputed analytical world normal (nx, nz) from eroded heightmap
      const dhx = (bedH[iz * N + xp] - bedH[iz * N + xm]) / (2 * MAP_STEP)
      const dhz = (bedH[zp * N + ix] - bedH[zm * N + ix]) / (2 * MAP_STEP)
      const invLen = 1 / Math.hypot(dhx, 1, dhz)
      const nx = -dhx * invLen
      const nz = -dhz * invLen
      flowByte[o] = Math.round(Math.max(0, Math.min(1, nx * 0.5 + 0.5)) * 255)
      flowByte[o + 1] = Math.round(Math.max(0, Math.min(1, nz * 0.5 + 0.5)) * 255)
      flowByte[o + 2] = Math.round(Math.max(0, Math.min(1, flowXSm[i] * 0.5 + 0.5)) * 255)
      flowByte[o + 3] = Math.round(Math.max(0, Math.min(1, flowZSm[i] * 0.5 + 0.5)) * 255)
    }
  }

  const worldMapTex = new T.DataTexture(mapHalf, N, N, T.RGBAFormat, T.HalfFloatType)
  worldMapTex.wrapS = worldMapTex.wrapT = T.MirroredRepeatWrapping
  worldMapTex.minFilter = T.LinearFilter
  worldMapTex.magFilter = T.LinearFilter
  worldMapTex.generateMipmaps = false
  worldMapTex.needsUpdate = true

  const worldFlowTex = new T.DataTexture(flowByte, N, N, T.RGBAFormat, T.UnsignedByteType)
  worldFlowTex.wrapS = worldFlowTex.wrapT = T.MirroredRepeatWrapping
  worldFlowTex.minFilter = T.LinearFilter
  worldFlowTex.magFilter = T.LinearFilter
  worldFlowTex.generateMipmaps = false
  worldFlowTex.needsUpdate = true

  // Exact mirrored-repeat bilinear CPU sampler matching GPU hardware MirroredRepeatWrapping!
  const mirrorCoord = (u) => {
    const f = Math.floor(u)
    const frac = u - f
    return (f & 1) !== 0 ? 1 - frac : frac
  }
  const sampleJS = (wx, wz) => {
    const u = mirrorCoord(wx / MAP_SPAN + 0.5) * N - 0.5
    const v = mirrorCoord(wz / MAP_SPAN + 0.5) * N - 0.5
    const x0 = Math.max(0, Math.min(N - 1, Math.floor(u)))
    const z0 = Math.max(0, Math.min(N - 1, Math.floor(v)))
    const x1 = Math.min(N - 1, x0 + 1)
    const z1 = Math.min(N - 1, z0 + 1)
    const fx = Math.max(0, Math.min(1, u - x0))
    const fz = Math.max(0, Math.min(1, v - z0))
    const i00 = z0 * N + x0,
      i10 = z0 * N + x1,
      i01 = z1 * N + x0,
      i11 = z1 * N + x1
    const hVal =
      (bedH[i00] * (1 - fx) + bedH[i10] * fx) * (1 - fz) + (bedH[i01] * (1 - fx) + bedH[i11] * fx) * fz
    const dVal =
      (waterDepth[i00] * (1 - fx) + waterDepth[i10] * fx) * (1 - fz) +
      (waterDepth[i01] * (1 - fx) + waterDepth[i11] * fx) * fz
    return { height: hVal, waterDepth: dVal, waterY: hVal + dVal }
  }

  return {
    seed,
    worldMapTex,
    worldFlowTex,
    sampleJS,
    landmarks: {
      peak: { x: peakX, y: peakY, z: peakZ },
      lake: { x: lakeBestX, y: lakeBestY, z: lakeBestZ },
      coast: { x: coastBestX, z: coastBestZ },
      riverMid: { x: riverMidX, z: riverMidZ },
    },
    dispose() {
      worldMapTex.dispose()
      worldFlowTex.dispose()
    },
  }
}
