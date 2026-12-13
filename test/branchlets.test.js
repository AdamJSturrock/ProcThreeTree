import assert from 'node:assert/strict'
import test from 'node:test'
import { assetCatalog, foliageProfile, grow, rules } from '../src/index.js'
import { coniferShoot } from '../src/conifer.js'
import { Line3, Vector3 } from 'three'

const expected = {
  'Wollemi Pine': 'ranks',
  'Bunya Pine': 'lance',
  'Norfolk Island Pine': 'awl',
  'Paraná Pine': 'lance',
  'Japanese Umbrella Pine': 'whorl',
  'Atlas Cedar': 'spur',
  'Cedar of Lebanon': 'spur',
  'Deodar Cedar': 'spur',
  'Douglas Fir': 'fir',
  'Japanese Hemlock': 'fir',
  'Japanese Fir': 'fir',
  'Sacred Fir': 'fir',
  'Pacific Silver Fir': 'fir',
  'Eastern Redcedar': 'cypress',
  'Atlantic White Cedar': 'fan',
  'Alaska Yellow Cedar': 'fan',
  'Siberian Fir': 'fir',
  'English Yew': 'yew',
  'Italian Cypress': 'cypress',
  'Monterey Cypress': 'cypress',
  'Western Redcedar': 'fan',
  'Western Larch': 'larch',
  'European Larch': 'larch',
  Tamarack: 'larch',
  'Japanese Larch': 'larch',
  'Bald Cypress': 'alternate',
  'Dawn Redwood': 'opposite',
  'Coast Redwood': 'coastal',
  'Giant Sequoia': 'sequoia',
}

test('every pine tree and every pine-shaped profile uses the shoot generator', () => {
  for (const { name: species, isTree, botanicalName } of assetCatalog) {
    const p = rules({ species })
    if (
      !isTree ||
      !(p.shape === 'pine' || species.endsWith(' Pine') || botanicalName.startsWith('Pinus '))
    )
      continue
    const f = foliageProfile(p)
    assert.ok(f.pine || f.branchlet, species)
    assert.equal(!!f.pine, botanicalName.startsWith('Pinus '), species)
  }
  assert.ok(foliageProfile(rules({ species: 'English Oak', shape: 'pine' })).pine)
  assert.equal(
    foliageProfile(rules({ species: 'Wollemi Pine', leafSource: 'English Oak' })).branchlet,
    undefined,
  )
  assert.equal(
    foliageProfile(rules({ species: 'English Oak', leafSource: 'Wollemi Pine' })).branchlet.layout,
    'ranks',
  )
})

test('specialised shoots use connected stems, share the solid and texture layout and fit the budget', () => {
  for (const [species, layout] of Object.entries(expected)) {
    const p = rules({ species, detail: 'closeup', branches: 6, forks: 3 })
    const f = foliageProfile(p)
    assert.equal(f.branchlet.layout, layout)
    const plans = []
    for (let tile = 0; tile < 4; tile++) {
      const plan = coniferShoot(p, f, tile)
      plans.push(plan)
      const nodes = new Set([plan.stems[0].a])
      const branches = []
      for (const { a, b } of plan.stems) {
        // Short shoots emerge along the parent internode in larches.
        if (layout === 'larch' && !nodes.has(a))
          assert.ok(
            branches.some((s) => s.closestPointToPoint(a, true, new Vector3()).distanceTo(a) < 1e-6),
          )
        else assert.ok(nodes.has(a), species)
        branches.push(new Line3(a, b))
        nodes.add(b)
      }
      const sockets = new Map()
      for (const { a, mid, b } of plan.needles) {
        sockets.set(a, 1 + (sockets.get(a) ?? 0))
        assert.ok(a.distanceToSquared(b) > 0, species)
        for (const v of [a, b, mid])
          if (v) assert.ok(Math.abs(v.x) < plan.span && v.y > 0 && v.y < plan.length, species)
      }
      const max = Math.max(...sockets.values())
      if (layout === 'whorl') assert.ok(max >= 10 && max <= 30)
      if (layout === 'ranks' || layout === 'opposite') assert.equal(max, 2)
      if (layout === 'alternate' || layout === 'coastal') assert.equal(max, 1)
      if (layout === 'opposite') assert.ok([...sockets.values()].every((n) => n === 2))
      if (layout === 'spur') assert.ok(max >= 12)
      if (layout === 'larch') {
        const tuft = species === 'Tamarack' || species === 'Japanese Larch' ? 15 : 18
        assert.equal(max, tuft)
        assert.ok([...sockets].some(([a, count]) => count === tuft && nodes.has(a)))
        assert.ok([...sockets.values()].includes(1))
      }
      if (layout === 'yew' || layout === 'fir') {
        assert.equal(max, 1)
        assert.ok(plan.buds.length > 1 && plan.needles.every((n) => n.flat && n.mid))
      }
      if (layout === 'fan' || layout === 'cypress') {
        assert.ok([...sockets.values()].every((n) => n === 2))
        assert.ok(plan.stems.some((s) => s.green))
        assert.ok(plan.needles.every((n) => n.a.distanceTo(n.b) < 0.007))
      }
      assert.ok(plan.triangles > 0 && plan.triangles <= 64000, species)
    }
    const { wood, foliage: g } = grow(p)
    assert.ok(g.userData.coniferShoots, species)
    assert.ok(g.userData.detailTriangles <= 64000, species)
    const root = g.rigDetails[1] * 9 + 1,
      uv = g.attributes.uv
    const tile = Math.floor(2 * uv.getX(root)) + 2 * Math.floor(2 * uv.getY(root))
    assert.equal(g.userData.leafRange[1], plans[tile].triangles * 3, species)
    assert.ok(g.attributes.position.array.every(Number.isFinite), species)
    wood.dispose()
    g.dispose()
  }
})
