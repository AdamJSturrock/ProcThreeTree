import { createForestModel } from '../../src/forest/model.js'
import { packGeometry, packMaps } from '../parts.js'

self.onmessage = ({ data: { input, options } }) => {
  try {
    const tree = createForestModel(input, options)
    const buffers = []
    function transfer(array) {
      buffers.push(array.buffer)
      return array
    }
    const geometry = {
      wood: packGeometry(tree.children[0].geometry, transfer),
      foliage: packGeometry(tree.children[1].geometry, transfer),
      leaves: tree.stats.leaves,
    }
    self.postMessage(
      {
        recipe: tree.recipe,
        studyChanges: tree.userData.studyChanges,
        geometry,
        bark: packMaps(tree.maps.bark, transfer),
        leaf: packMaps(tree.maps.leaf, transfer),
      },
      buffers,
    )
    tree.dispose()
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
