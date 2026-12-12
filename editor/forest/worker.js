import { createForestModel } from '../../src/forest/model.js'
import { packGeometry } from '../parts.js'

self.onmessage = ({ data: { input, options } }) => {
  try {
    const tree = createForestModel(input, options)
    const buffers = []
    function transfer(array) {
      buffers.push(array.buffer)
      return array
    }
    const packMaps = (maps) =>
      Object.fromEntries(Object.entries(maps).map(([k, v]) => [k, transfer(v.image.data)]))
    const geometry = {
      wood: packGeometry(tree.children[0].geometry, transfer),
      foliage: packGeometry(tree.children[1].geometry, transfer),
      leaves: tree.stats.leaves,
    }
    self.postMessage(
      { recipe: tree.recipe, geometry, bark: packMaps(tree.maps.bark), leaf: packMaps(tree.maps.leaf) },
      buffers,
    )
    tree.dispose()
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
