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

  // C1-smooth coordinate ease near +/-MAP_HALF so dh/dn = 0 across MirroredRepeatWrapping seams (zero ridge/seam!)
  const mirrorEase = (w) => {
    const W = 220.0
    const inner = MAP_HALF - W
    const aw = Math.abs(w)
    if (aw <= inner) return w
    const t = Math.min(1, (aw - inner) / W)
    return Math.sign(w) * (inner + W * (t - (t * t * t) / 3))
  }

  // ── Stage 1: Seeded Non-Repeating Alpine Mountain Ranges + Central Valley + Sweeping Coastline ─
  for (let iz = 0; iz < N; iz++) {
    const wz = mirrorEase((iz + 0.5) * MAP_STEP - MAP_HALF)
    for (let ix = 0; ix < N; ix++) {
      const wx = mirrorEase((ix + 0.5) * MAP_STEP - MAP_HALF)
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
      // True Euclidean cardinal/diagonal distance + subtle meander jitter kills 45-deg staircase bias!
      const stepDist = k < 4 ? 1.0 : Math.SQRT2
      const mJit = 1.0 + 0.18 * noise.grad2(nx * 0.09 + 3.1, nz * 0.09 - 1.7)
      filled[ni] = Math.max(h[ni], ch + 0.0025 * stepDist * mJit)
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

  // 1) Natural Priority-Flood Alpine Lakes (strictly valley basins below 140m, keeping sunlit Hero Meadow (0,0) dry!)
  for (let i = 0; i < total; i++) {
    if (h[i] > SEA_LEVEL && h[i] < 140) {
      const ix = i % N
      const iz = (i - ix) / N
      const mwx = (ix + 0.5) * MAP_STEP - MAP_HALF
      const mwz = (iz + 0.5) * MAP_STEP - MAP_HALF
      if (mwx * mwx + mwz * mwz < 92 * 92) continue
      const lakeD = filled[i] - h[i]
      if (lakeD > 0.6) {
        waterDepth[i] = lakeD
      }
    }
  }

  // 2) Chaikin-Smoothed Continuous Meandering Rivers & Mountain Feeder Streams!
  // Eliminates 45-deg staircases, pinched diagonal beads, terraced bumps & grey high-altitude D8 spiderweb!
  const FA_MIN = 520
  const isChan = new Uint8Array(total)
  const hasUpChan = new Uint8Array(total)
  for (let i = 0; i < total; i++) {
    if (flowAcc[i] >= FA_MIN && h[i] > SEA_LEVEL && h[i] < 158) isChan[i] = 1
  }
  for (let i = 0; i < total; i++) {
    if (!isChan[i]) continue
    const dn = downstream[i]
    if (dn >= 0 && isChan[dn]) hasUpChan[dn] = 1
  }

  const traced = new Uint8Array(total)
  const bestDist = new Float32Array(total).fill(1e9)
  const waterSurfY = new Float32Array(total).fill(-1e9)

  for (let start = 0; start < total; start++) {
    if (!isChan[start] || hasUpChan[start]) continue
    const pts = []
    let cur = start
    let guard = 0
    while (cur >= 0 && guard++ < N * 3) {
      const cx = cur % N
      const cz = (cur - cx) / N
      const ySurf = filled[cur] - 0.55
      const prevY = pts.length ? pts[pts.length - 1].y : ySurf
      pts.push({ x: cx, z: cz, fa: flowAcc[cur], y: Math.min(prevY, ySurf) })
      if (traced[cur] || h[cur] <= SEA_LEVEL) break
      traced[cur] = 1
      cur = downstream[cur]
    }
    if (pts.length < 2) continue

    // 3 passes of organic Laplacian curve smoothing (stronger meander smoothing on flat valley floodplains!)
    for (let pass = 0; pass < 3; pass++) {
      for (let k = 1; k < pts.length - 1; k++) {
        const w = 0.34
        pts[k].x = pts[k].x * (1 - 2 * w) + (pts[k - 1].x + pts[k + 1].x) * w
        pts[k].z = pts[k].z * (1 - 2 * w) + (pts[k - 1].z + pts[k + 1].z) * w
      }
    }

    // Rasterize each smoothed river segment via exact point-to-segment distance + continuous Leopold-Maddock width!
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k],
        p1 = pts[k + 1]
      const segDx = p1.x - p0.x,
        segDz = p1.z - p0.z
      const segLen2 = segDx * segDx + segDz * segDz
      const segLen = Math.sqrt(segLen2) || 1
      const fvx = segDx / segLen,
        fvz = segDz / segLen
      const faMid = 0.5 * (p0.fa + p1.fa)
      const faEff = Math.max(0, faMid - (FA_MIN - 60))
      const taper = ss(FA_MIN - 60, FA_MIN + 780, faMid)
      const bankW = (0.85 + Math.min(2.65, Math.pow(faEff / 1350, 0.42) * 1.18)) * (0.48 + 0.52 * taper)
      const maxCarve = Math.min(5.2, (0.9 + Math.pow(faMid / 850, 0.36) * 1.45) * taper)
      const flux = Math.min(1.0, Math.log2(Math.max(1.1, faMid / 240)) / 6.2) * taper
      const rad = Math.ceil(bankW) + 1
      const minX = Math.max(0, Math.floor(Math.min(p0.x, p1.x)) - rad)
      const maxX = Math.min(N - 1, Math.ceil(Math.max(p0.x, p1.x)) + rad)
      const minZ = Math.max(0, Math.floor(Math.min(p0.z, p1.z)) - rad)
      const maxZ = Math.min(N - 1, Math.ceil(Math.max(p0.z, p1.z)) + rad)

      for (let nz = minZ; nz <= maxZ; nz++) {
        for (let nx = minX; nx <= maxX; nx++) {
          const tSeg = segLen2 > 1e-6 ? Math.max(0, Math.min(1, ((nx - p0.x) * segDx + (nz - p0.z) * segDz) / segLen2)) : 0
          const projX = p0.x + tSeg * segDx
          const projZ = p0.z + tSeg * segDz
          const dSeg = Math.hypot(nx - projX, nz - projZ)
          if (dSeg > bankW) continue
          const ni = nz * N + nx
          // Keep central sunlit Hero Meadow & Hero Grove dry for Close-Up / Walk Meadow presets!
          const mwx = (nx + 0.5) * MAP_STEP - MAP_HALF
          const mwz = (nz + 0.5) * MAP_STEP - MAP_HALF
          if (mwx * mwx + mwz * mwz < 78 * 78) continue
          const u = 1 - dSeg / bankW
          const prof = u * u * (3 - 2 * u)
          const sY = p0.y + (p1.y - p0.y) * tSeg
          const targetBed = sY - maxCarve * prof
          if (targetBed < bedH[ni]) bedH[ni] = targetBed
          if (dSeg < bestDist[ni]) {
            bestDist[ni] = dSeg
            waterSurfY[ni] = sY
          }
          const dHere = waterSurfY[ni] - bedH[ni]
          if (dHere > 0.08 && dHere > waterDepth[ni]) waterDepth[ni] = dHere
          if (dHere > 0.08 && flux * prof > streamFlux[ni]) {
            streamFlux[ni] = flux * prof
            flowX[ni] = fvx
            flowZ[ni] = fvz
          }
        }
      }
    }
  }

  // 3) Smooth flow directions & fill Ocean depth across ALL 0..N-1 texels (including borders -> ZERO + ocean seam!)
  const flowXSm = new Float32Array(total)
  const flowZSm = new Float32Array(total)
  for (let iz = 0; iz < N; iz++) {
    const zm = Math.max(0, iz - 1)
    const zp = Math.min(N - 1, iz + 1)
    for (let ix = 0; ix < N; ix++) {
      const xm = Math.max(0, ix - 1)
      const xp = Math.min(N - 1, ix + 1)
      const i = iz * N + ix
      const sx = flowX[i] * 2 + flowX[iz * N + xm] + flowX[iz * N + xp] + flowX[zm * N + ix] + flowX[zp * N + ix]
      const sz = flowZ[i] * 2 + flowZ[iz * N + xm] + flowZ[iz * N + xp] + flowZ[zm * N + ix] + flowZ[zp * N + ix]
      const sl = Math.hypot(sx, sz)
      if (sl > 0.01) {
        flowXSm[i] = sx / sl
        flowZSm[i] = sz / sl
      } else {
        flowXSm[i] = 0.25
        flowZSm[i] = 0.968
      }
      // Ocean depth below SEA_LEVEL = 0.0m across full 0..N-1 grid (kills MirroredRepeatWrapping + crosshair!)
      if (bedH[i] < SEA_LEVEL) {
        const od = SEA_LEVEL - bedH[i]
        if (od > waterDepth[i]) waterDepth[i] = od
      }
    }
  }

  // 4) Flat-Extrapolated Water Surface Elevation Field (kills bilinear water-climbing-canyon-cliffs!)
  // Every lake, river, and ocean cell holds its true flat water surface elevation; we then flood-fill
  // that exact flat elevation 3 texels (45 m) horizontally into dry banks so GPU bilinear filtering
  // stays razor-flat and tucks cleanly behind rocky cliffs via hardware Z-buffer!
  const waterSurf = new Float32Array(total)
  const hasWaterSurf = new Uint8Array(total)
  for (let i = 0; i < total; i++) {
    if (bedH[i] < SEA_LEVEL) {
      waterSurf[i] = SEA_LEVEL
      hasWaterSurf[i] = 1
    } else if (waterDepth[i] > 0.04) {
      // Lakes use exact flat filled[i]; rivers use monotonic smoothed waterSurfY[i]
      const sy = waterSurfY[i] > -1e8 ? Math.max(SEA_LEVEL, waterSurfY[i]) : bedH[i] + waterDepth[i]
      waterSurf[i] = sy
      hasWaterSurf[i] = 1
    } else {
      waterSurf[i] = bedH[i] - 14.0
    }
  }
  let curHas = hasWaterSurf
  let curSurf = waterSurf
  for (let pass = 0; pass < 4; pass++) {
    const nextHas = new Uint8Array(curHas)
    const nextSurf = new Float32Array(curSurf)
    for (let iz = 0; iz < N; iz++) {
      const zm = Math.max(0, iz - 1)
      const zp = Math.min(N - 1, iz + 1)
      for (let ix = 0; ix < N; ix++) {
        const i = iz * N + ix
        if (curHas[i]) continue
        const xm = Math.max(0, ix - 1)
        const xp = Math.min(N - 1, ix + 1)
        let minS = 1e9
        let found = false
        const nbrs = [iz * N + xm, iz * N + xp, zm * N + ix, zp * N + ix, zm * N + xm, zm * N + xp, zp * N + xm, zp * N + xp]
        for (let k = 0; k < 8; k++) {
          const ni = nbrs[k]
          if (curHas[ni] && curSurf[ni] < minS) {
            minS = curSurf[ni]
            found = true
          }
        }
        if (found) {
          nextSurf[i] = minS
          nextHas[i] = 1
        }
      }
    }
    curHas = nextHas
    curSurf = nextSurf
  }
  waterSurf.set(curSurf)
  hasWaterSurf.set(curHas)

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
  // 5) Steep rushing whitewater mountain river gorge
  let gorgeX = -60,
    gorgeZ = 220,
    gorgeY = 45,
    gorgeFx = 0,
    gorgeFz = 1,
    gorgeScore = -1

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
      // Scenic rushing mountain river gorge cell (wide flowing channel with flanking pine canyon walls, not a vertical cliff!)
      if (y > 14 && y < 105 && waterDepth[i] > 1.2 && streamFlux[i] > 0.25 && flowAcc[i] > 650 && Math.abs(wx) < 1500 && Math.abs(wz) < 1500) {
        const slp = Math.hypot(
          (bedH[i + 1] - bedH[i - 1]) / (2 * MAP_STEP),
          (bedH[i + N] - bedH[i - N]) / (2 * MAP_STEP),
        )
        if (slp < 0.24) {
          const sc = Math.min(slp, 0.14) * 550 + Math.min(flowAcc[i], 2200) * 0.35 + streamFlux[i] * 140 + waterDepth[i] * 25
          if (sc > gorgeScore) {
            gorgeScore = sc
            gorgeX = wx
            gorgeZ = wz
            gorgeY = waterSurf[i]
            gorgeFx = flowXSm[i]
            gorgeFz = flowZSm[i]
          }
        }
      }
    }
  }

  // ── Pack GPU Textures (HalfFloatType worldMapTex + worldWaterTex + UnsignedByteType worldFlowTex) ─
  const mapHalf = new Uint16Array(total * 4)
  const waterHalf = new Uint16Array(total * 4)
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
      waterHalf[o] = toHalf(waterSurf[i] - HEIGHT_BIAS)
      waterHalf[o + 1] = toHalf(hasWaterSurf[i] ? 1.0 : 0.0)
      waterHalf[o + 2] = toHalf(0.0)
      waterHalf[o + 3] = toHalf(1.0)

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

  const worldWaterTex = new T.DataTexture(waterHalf, N, N, T.RGBAFormat, T.HalfFloatType)
  worldWaterTex.wrapS = worldWaterTex.wrapT = T.MirroredRepeatWrapping
  worldWaterTex.minFilter = T.LinearFilter
  worldWaterTex.magFilter = T.LinearFilter
  worldWaterTex.generateMipmaps = false
  worldWaterTex.needsUpdate = true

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
    const sVal =
      (waterSurf[i00] * (1 - fx) + waterSurf[i10] * fx) * (1 - fz) +
      (waterSurf[i01] * (1 - fx) + waterSurf[i11] * fx) * fz
    const trueDepth = Math.max(0, sVal - hVal)
    return { height: hVal, waterDepth: dVal > 0.04 ? Math.max(0, trueDepth) : 0, waterY: Math.max(hVal, sVal), waterSurfY: sVal }
  }

  return {
    seed,
    worldMapTex,
    worldWaterTex,
    worldFlowTex,
    sampleJS,
    landmarks: {
      peak: { x: peakX, y: peakY, z: peakZ },
      lake: { x: lakeBestX, y: lakeBestY, z: lakeBestZ },
      coast: { x: coastBestX, z: coastBestZ },
      riverMid: { x: riverMidX, z: riverMidZ },
      gorge: { x: gorgeX, y: gorgeY, z: gorgeZ, fx: gorgeFx, fz: gorgeFz },
    },
    dispose() {
      worldMapTex.dispose()
      worldWaterTex.dispose()
      worldFlowTex.dispose()
    },
  }
}
