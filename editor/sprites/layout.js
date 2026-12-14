import { Vector3, MathUtils } from 'three'

// Cap the complete output, including unused cells at the end of the last row.
export function spriteLayout(
  { target, mode, frameWidth: w, frameHeight: h, count, columns, fps, azimuth, elevation },
  maxPixels = 16777216,
) {
  const event = target === 'rpg'
  if (event && (mode !== 'loop' || count !== 3)) throw RangeError('RPG Maker events need three poses.')
  const frames = mode === 'sprite' ? 1 : count
  const cols =
    target === 'gamemaker' || event || frames === 1 ? frames : columns || Math.ceil(Math.sqrt(frames))
  if (
    !['sprite', 'loop', 'views'].includes(mode) ||
    ![w, h, frames, cols, fps].every(Number.isInteger) ||
    Math.min(w, h) < 16 ||
    Math.max(w, h) > 2048 ||
    frames < 1 ||
    frames > 64 ||
    cols < 1 ||
    cols > frames ||
    fps < 1 ||
    fps > 60 ||
    !Number.isFinite(azimuth) ||
    !Number.isFinite(elevation) ||
    Math.abs(elevation) > 90
  )
    throw RangeError('Check the size, frame count, columns and frame rate.')
  const rows = event ? 4 : Math.ceil(frames / cols)
  const width = cols * w,
    height = rows * h
  if (Math.max(width, height) > 8192 || width * height > maxPixels)
    throw RangeError('Sheet too large. Reduce the frame size or count, or use a grid.')
  const duration = mode === 'loop' ? (event ? 4 : frames) / fps : 0
  return {
    width,
    height,
    columns: cols,
    rows,
    duration,
    playback: event ? [1, 2, 1, 0] : Array.from({ length: frames }, (_, i) => i),
    frames: Array.from({ length: frames }, (_, i) => ({
      index: i,
      x: (i % cols) * w,
      y: Math.floor(i / cols) * h,
      width: w,
      height: h,
      azimuth: MathUtils.euclideanModulo(azimuth + (mode === 'views' ? (360 * i) / frames : 0), 360),
      elevation,
      time: duration ? (event ? [3, 0, 1][i] : i) / fps : 0,
    })),
  }
}

// The camera rotates about the planting point, with screen X right and Y up.
export function axes({ azimuth, elevation }) {
  const yaw = MathUtils.degToRad(azimuth),
    pitch = MathUtils.degToRad(elevation)
  const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
  const out = new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  )
  const up = out.clone().cross(right)
  return { right, up, out }
}

// Fit one shared projection to the mesh, including room for shader motion.
// Using a separately cropped silhouette per frame makes stationary roots slide.
export function fitSprite(tree, options) {
  const { mode, frameWidth: pw, frameHeight: ph, padding, wind, effects } = options
  if (!Number.isFinite(padding) || padding < 0 || padding > 30)
    throw RangeError('Padding must be between 0 and 30%.')
  const { right, up } = axes(options)
  const sweep = mode === 'views'
  const { min, max } = tree.bounds
  const extent = Math.max(max.x - min.x, max.y - min.y, max.z - min.z, 0.001)
  const h = Math.max(0.001, tree.parameters.height)
  const sway = wind.strength * 0.243 * Math.min(1, 0.55 * h)
  const flutter = wind.strength * wind.flutter * 0.36
  const storm = effects[2][2]
  let left = 0,
    bottom = 0,
    top = 0,
    last = 0,
    depth = 0.001
  for (const mesh of tree.children) {
    if (!mesh.visible) continue
    const { position, wind: leaf } = mesh.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      const weight = Math.min(1, Math.max(0, y / h))
      const gust = sway * weight * weight
      const tip = leaf ? flutter * leaf.getW(i) * leaf.getX(i) ** 2 : 0
      const flex = storm * Math.max(0, (y - min.y) / extent)
      const dx = gust + tip + extent * 0.126 * flex * flex
      const dy = tip + 0.13 * flex * Math.max(0, x - (max.x + min.x) * 0.5)
      const radius = Math.hypot(x, z) + dx
      depth = Math.max(depth, Math.hypot(radius, Math.abs(y) + dy))
      const u = sweep ? 0 : x * right.x + z * right.z
      const v = y * up.y + (sweep ? 0 : x * up.x + z * up.z)
      const reach = sweep ? radius : dx
      const lift = dy * Math.abs(up.y) + reach * Math.hypot(up.x, up.z)
      left = Math.min(left, u - reach)
      last = Math.max(last, u + reach)
      top = Math.max(top, v + lift)
      bottom = Math.min(bottom, v - lift)
    }
  }
  const margin = Math.max(2 * (options.pixelStep ?? 1), Math.round((Math.min(pw, ph) * padding) / 100))
  // An RPG Maker object anchors at bottom centre and has no adjustable pivot.
  // Centre the trunk on the tile even when the canopy leans to one side.
  const event = options.target === 'rpg'
  const width = event ? 2 * Math.max(-left, last) : last - left
  const ppm = Math.min(
    (pw - 2 * margin - 1) / Math.max(0.001, width),
    (ph - 2 * margin - 1) / Math.max(0.001, top - bottom),
  )
  const pivot = {
    x: Math.round((pw - (left + last) * ppm) / 2),
    y: Math.round((ph + (top + bottom) * ppm) / 2),
  }
  if (event) {
    pivot.x = pw / 2
    pivot.y = Math.floor(ph - margin + bottom * ppm)
  }
  return { pivot, pixelsPerMetre: ppm, spanX: pw / ppm, spanY: ph / ppm, depthRange: depth * 1.04 }
}

export function aim(camera, frame, { pivot, pixelsPerMetre, spanX, spanY, depthRange }) {
  const { out, up, right } = axes(frame)
  camera.up.copy(up)
  camera.position.copy(out).multiplyScalar(depthRange * 2)
  camera.lookAt(0, 0, 0)
  camera.position
    .addScaledVector(right, spanX / 2 - pivot.x / pixelsPerMetre)
    .addScaledVector(up, pivot.y / pixelsPerMetre - spanY / 2)
  Object.assign(camera, {
    left: -spanX / 2,
    right: spanX / 2,
    top: spanY / 2,
    bottom: -spanY / 2,
    near: depthRange,
    far: 3 * depthRange,
  })
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
