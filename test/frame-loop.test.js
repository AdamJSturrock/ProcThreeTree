import test from 'node:test'
import assert from 'node:assert/strict'
import { createFrameLoop } from '../editor/frame-loop.js'

function clock() {
  let now = 0,
    next = -1
  const callbacks = new Map()
  return {
    requestFrame(callback) {
      const id = ++next
      callbacks.set(id, callback)
      return id
    },
    cancelFrame(id) {
      callbacks.delete(id)
    },
    get pending() {
      return callbacks.size
    },
    step(time) {
      now = time
      const frame = [...callbacks.values()]
      callbacks.clear()
      for (const callback of frame) callback(now)
    },
  }
}

test('frame loop coalesces invalidations and stops after a static draw', () => {
  const fake = clock()
  let draws = 0
  const loop = createFrameLoop(() => {
    draws++
    return false
  }, fake)
  loop.invalidate()
  loop.invalidate()
  loop.invalidate()
  assert.equal(fake.pending, 1)
  fake.step(16.7)
  assert.equal(draws, 1)
  assert.equal(fake.pending, 0)
  loop.invalidate()
  fake.step(33.4)
  assert.equal(draws, 2)
  assert.equal(fake.pending, 0)
})

for (const refresh of [120, 144])
  test(`frame loop caps activity at 60 draws on a ${refresh} Hz display`, () => {
    const fake = clock()
    let draws = 0
    const loop = createFrameLoop((time) => {
      draws++
      return time < 1000
    }, fake)
    loop.invalidate()
    for (let time = 1000 / refresh; time <= 1020; time += 1000 / refresh) fake.step(time)
    assert.ok(draws >= 59 && draws <= 61, `${draws} draws in one second`)
    assert.equal(fake.pending, 0)
  })

test('frame loop can pause, resume, and dispose pending work', () => {
  const fake = clock()
  let draws = 0
  const loop = createFrameLoop(() => {
    draws++
    return true
  }, fake)
  loop.invalidate()
  assert.equal(fake.pending, 1)
  loop.pause()
  assert.equal(fake.pending, 0)
  loop.invalidate()
  assert.equal(fake.pending, 0)
  loop.resume()
  fake.step(16.7)
  assert.equal(draws, 1)
  assert.equal(fake.pending, 1)
  loop.dispose()
  assert.equal(fake.pending, 0)
  loop.invalidate()
  assert.equal(fake.pending, 0)
})

test('a stream of pointer events and damping updates shares the same frame limit', () => {
  for (const damping of [false, true]) {
    const fake = clock()
    let draws = 0
    const loop = createFrameLoop(() => {
      draws++
      if (damping) loop.invalidate()
    }, fake)
    for (let i = 0; i < 144; i++) {
      loop.invalidate()
      fake.step((i * 1000) / 144)
    }
    assert.equal(draws, 60)
    loop.dispose()
    assert.equal(fake.pending, 0)
  }
})

test('a long idle interval does not move the camera or queue catch-up frames', () => {
  const fake = clock()
  const deltas = []
  const loop = createFrameLoop((_, delta) => {
    deltas.push(delta)
  }, fake)
  loop.invalidate()
  fake.step(0)
  loop.invalidate()
  fake.step(5000)
  assert.deepEqual(deltas, [1 / 60, 1 / 60])
  assert.equal(fake.pending, 0)
})
