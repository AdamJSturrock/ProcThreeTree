// Lengths other than height and radius are relative to a 10 m specimen.
const base = {
  seed: 4217,
  height: 10,
  radius: 0.36,
  bend: 0.46,
  flare: 0.65,
  branches: 17,
  start: 0.27,
  spread: 0.51,
  lift: 0.43,
  twist: 0.54,
  forks: 7,
  density: 1,
  leafSize: 0.22,
  droop: 0.12,
  shape: 'oak',
  leaf: '#71963a',
  tips: '#bdd74e',
  bark: '#84634b',
  ridges: 1,
  roughness: 0.82,
  veins: 0.72,
  variation: 0.6,
  resolution: 512,
}
export const presets = {
  'English Oak': {
    branches: 22,
    spread: 0.64,
    lift: 0.52,
    start: 0.209,
    radius: 0.355,
    bend: 0.75,
    forks: 8,
    leafSize: 0.192,
    twist: 0.77,
    density: 1.17,
  },
  'Silver Birch': {
    seed: 6132,
    height: 14,
    radius: 0.21,
    bark: '#d5cdbc',
    ridges: 0.33,
    bend: 0.21,
    spread: 0.28,
    start: 0.21,
    droop: 0.52,
    lift: 0.5,
    shape: 'oval',
    leaf: '#74a83b',
    tips: '#d4e866',
    density: 0.82,
    leafSize: 0.17,
  },
  'Red Maple': {
    seed: 87,
    height: 9,
    radius: 0.29,
    bend: 0.31,
    spread: 0.43,
    start: 0.22,
    lift: 0.59,
    shape: 'maple',
    leaf: '#b72a17',
    tips: '#fe7928',
  },
  'Blue Spruce': {
    seed: 755,
    height: 14,
    radius: 0.28,
    bend: 0.055,
    spread: 0.245,
    start: 0.08,
    branches: 53,
    forks: 8,
    shape: 'needle',
    leaf: '#508678',
    tips: '#b2d1bc',
    leafSize: 0.29,
    density: 1.27,
    droop: 0.32,
    lift: 0.14,
  },
  'Golden Ash': {
    seed: 76,
    height: 11,
    radius: 0.29,
    spread: 0.38,
    lift: 0.65,
    start: 0.29,
    bend: 0.31,
    shape: 'oval',
    leaf: '#ce7515',
    tips: '#ffdf49',
    leafSize: 0.19,
  },
  'Scots Pine': {
    seed: 98,
    height: 15,
    radius: 0.32,
    bend: 0.22,
    spread: 0.44,
    start: 0.43,
    branches: 25,
    forks: 8,
    lift: 0.44,
    shape: 'pine',
    leaf: '#567935',
    tips: '#b2be6a',
    leafSize: 0.22,
    bark: '#ae7047',
  },
  'Cherry Bloom': {
    seed: 984,
    height: 7,
    radius: 0.29,
    spread: 0.59,
    start: 0.22,
    lift: 0.44,
    shape: 'oval',
    leaf: '#e3829a',
    tips: '#fff1ee',
    bark: '#59463d',
    density: 1.16,
  },
  Lombardy: {
    seed: 382,
    height: 16,
    radius: 0.32,
    spread: 0.134,
    start: 0.11,
    branches: 27,
    forks: 6,
    lift: 0.88,
    bend: 0.11,
    twist: 0.27,
    shape: 'oval',
    leaf: '#638130',
    tips: '#b8cf47',
    leafSize: 0.14,
  },
}
export const limits = {
  seed: [0, 999999],
  height: [3, 30],
  radius: [0.08, 0.9],
  bend: [0, 1],
  flare: [0, 1.5],
  branches: [5, 56],
  start: [0.04, 0.65],
  spread: [0.08, 0.8],
  lift: [0, 1],
  twist: [0, 1],
  forks: [3, 10],
  density: [0, 1.8],
  leafSize: [0.08, 0.4],
  droop: [0, 1],
  ridges: [0.1, 2],
  roughness: [0.25, 1],
  veins: [0, 1],
  variation: [0, 1],
}
export function rules(input = {}) {
  const species = Object.hasOwn(presets, input.species) ? input.species : 'English Oak'
  const r = { ...base, ...presets[species], species }
  for (const key of Object.keys(base)) {
    const v = input[key]
    if (v === undefined) continue
    if (Object.hasOwn(limits, key)) {
      const [lo, hi] = limits[key]
      if (!Number.isFinite(v)) throw Error('Invalid ' + key)
      r[key] = Math.max(
        lo,
        Math.min(hi, ['seed', 'branches', 'forks'].includes(key) ? Math.round(v) : v),
      )
    } else if (
      key === 'shape'
        ? ['oak', 'maple', 'needle', 'oval', 'pine'].includes(v)
        : key === 'resolution'
          ? [128, 256, 512, 1024].includes(v)
          : typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
    )
      r[key] = v
    else throw Error('Invalid ' + key)
  }
  return r
}
export function random(seed) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
