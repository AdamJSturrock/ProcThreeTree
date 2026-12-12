import test from 'node:test'
import assert from 'node:assert/strict'
import { createToolRegistry } from '../src/index.js'

test('WebMCP and local calls share schemas, validate arguments, isolate outputs and support teardown', async () => {
  const state = { seed: 1 }
  const definition = {
    name: 'set_seed',
    description: 'Set the seed',
    properties: { seed: { type: 'integer', minimum: 0, maximum: 100 } },
    required: ['seed'],
    run: ({ seed }) => {
      state.seed = seed
      return state
    },
  }
  const api = createToolRegistry([definition])
  assert.throws(() => createToolRegistry([definition, definition]))
  assert.equal(await api.register({}), null)
  const calls = new Map()
  const dispose = await api.register({
    async registerTool(tool, { signal }) {
      calls.set(tool.name, tool)
      signal.addEventListener('abort', () => calls.delete(tool.name))
    },
  })
  const tool = calls.get('set_seed')
  assert.equal(tool.annotations.readOnlyHint, false)
  assert.equal(JSON.parse(await tool.execute({ seed: 43 })).seed, 43)
  const local = await api.call('set_seed', { seed: 0 })
  local.seed = 20
  api.list()[0].inputSchema.properties.seed.maximum = 200
  assert.equal(state.seed, 0)
  for (const invalid of [
    {},
    { seed: 1.2 },
    { seed: 101 },
    { seed: '2' },
    { seed: 5, unknown: 1 },
    null,
    JSON.parse('{"seed":1,"__proto__":{}}'),
  ])
    await assert.rejects(tool.execute(invalid))
  await assert.rejects(api.call('toString'))
  await assert.rejects(tool.execute({ seed: 12 }, { signal: AbortSignal.abort() }))
  assert.equal(state.seed, 0)
  dispose()
  assert.equal(calls.size, 0)
  await assert.rejects(tool.execute({ seed: 24 }))
})
test('registration failures remove only tools added by the failing registration', async () => {
  const api = createToolRegistry(
    ['one', 'two'].map((name) => ({ name, description: name, run: () => name })),
  )
  const old = []
  await assert.rejects(
    api.register({
      registerTool(tool) {
        if (tool.name === 'two') throw Error('duplicate')
      },
      unregisterTool(name) {
        old.push(name)
      },
    }),
  )
  assert.deepEqual(old, ['one'])
})
