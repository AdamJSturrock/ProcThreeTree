export function createFrameLoop(draw, { fps = 60, requestFrame, cancelFrame } = {}) {
  if (!Number.isFinite(fps) || fps <= 0) throw RangeError('Frame rate must be positive')
  const interval = 1000 / fps
  const request = requestFrame ?? ((callback) => requestAnimationFrame(callback))
  const cancel = cancelFrame ?? ((id) => cancelAnimationFrame(id))
  let handle = null,
    last = NaN,
    next = NaN,
    paused = false,
    disposed = false

  function schedule() {
    if (handle !== null || paused || disposed) return
    handle = request((time) => {
      handle = null
      if (paused || disposed) return
      // Allow for sub-millisecond rounding of the display timestamp.
      if (time < next - 0.25) {
        schedule()
        return
      }
      const elapsed = Number.isFinite(last) ? Math.min(100, Math.max(0, time - last)) : interval
      last = time
      // Keep cadence across bursts of input, including a change event
      // fired by OrbitControls inside draw. Do not replay missed frames.
      next = time < next + interval ? next + interval : time + interval
      if (draw(time, elapsed / 1000)) schedule()
      else if (handle === null) last = NaN
    })
  }

  return {
    invalidate: schedule,
    pause() {
      if (paused || disposed) return
      paused = true
      if (handle !== null) cancel(handle)
      handle = null
    },
    resume() {
      if (!paused || disposed) return
      paused = false
      last = next = NaN
      schedule()
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (handle !== null) cancel(handle)
      handle = null
    },
  }
}
