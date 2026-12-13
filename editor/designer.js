import { section, choice } from './controls.js'
import { options, rules } from '../src/rules.js'
import { foliageProfile } from '../src/foliage.js'
import { supportsAutumn } from '../src/autumn.js'
import { coarse, peeling, bladeDefaults, profileKeys, customOrgan, organShape } from '../src/designer.js'
import { fruitShape, floweringShape } from '../src/plants/catalog.js'
import './designer.css'

const labels = {
  native: 'As grown',
  none: 'Leaves only',
  fruit: 'Fruit',
  flower: 'Flowers',
  cone: 'Cones',
  block: 'Block plates',
  scroll: 'Curling sheets',
  lace: 'Lacebark',
  ribbon: 'Ribbon gum',
  satin: 'Satin cherry',
  box: 'Box bark',
  lenticel: 'Lenticels',
  diamond: 'Diamond furrows',
  shaggy: 'Shaggy plates',
  scaly: 'Small scales',
  reticulate: 'Interlaced ridges',
  scribbly: 'Scribbly gum',
  bilobed: 'Split apex',
  lobed: 'Deep lobes',
  cordate: 'Heart shaped',
  elm: 'Unequal base',
  fiddle: 'Fiddle shaped',
  double: 'Double serrate',
  marginal: 'Marginal loop',
}
const name = (v) => labels[v] ?? v[0].toUpperCase() + v.slice(1)
const entries = (key) => options[key].map((v) => [v, name(v)])
const expanded = new Set()
function drawer(root, title, icon = 'Leaf') {
  const el = section(root, title, icon)
  el.classList.add('designer')
  el.open = expanded.has(title)
  el.ontoggle = () => {
    if (el.isConnected) el.open ? expanded.add(title) : expanded.delete(title)
  }
  return el
}
function note(box, text) {
  const p = document.createElement('p')
  p.textContent = text
  box.append(p)
}
function reset(box, title, fn) {
  const button = document.createElement('button')
  button.textContent = title
  button.className = 'designerReset'
  button.onclick = fn
  box.append(button)
}
export function materialDesigner(root, wood, p, { field, tint, commit }) {
  const profile = foliageProfile(p)
  const slider = (box, title, key, step = 0.01, fallback) =>
    field(box, title, key, step, '', p, undefined, profile[profileKeys[key]] ?? fallback)
  const menu = (box, title, key) => choice(box, title, p[key], entries(key), (v) => commit({ [key]: v }))
  const native = rules({ species: p.species })
  wood.classList.add('designer')
  menu(wood, 'Surface', 'barkType')
  tint(wood, 'Base colour', 'bark')
  field(wood, 'Bark scale', 'barkScale', 0.01, '×')
  field(wood, 'Bark relief', 'ridges')
  field(wood, 'Roughness', 'roughness')
  const structure = drawer(root, 'Bark structure', 'Layers2')
  if (
    coarse.has(p.barkType) ||
    ['lace', 'spotted', 'scribbly', 'scroll', 'smooth', 'lenticel', 'satin', 'ribbon'].includes(
      p.barkType,
    )
  )
    field(structure, 'Pattern scale', 'grooveScale', 0.01, '×')
  if (coarse.has(p.barkType)) field(structure, 'Groove depth', 'grooveDepth')
  field(structure, 'Grain lean', 'grainLean')
  if (peeling.has(p.barkType)) {
    field(structure, 'Loose strips', 'peelAmount')
    field(structure, 'Peel lift', 'peelLift')
    note(structure, 'Loose strips are part of the mesh and follow the trunk in a rig.')
  }
  field(structure, 'Weathering', 'weathering')
  field(structure, 'Lichen', 'lichen')
  if (p.barkType !== 'ringed') field(structure, 'Branch scars', 'scars')
  field(structure, 'Rough base', 'barkTransition')
  field(structure, 'Twig smoothness', 'twigSmooth')
  tint(structure, 'Young bark', 'youngBark')
  note(
    structure,
    'Rough base sets the fraction of the trunk that keeps its mature bark. At 1 the whole trunk retains it.',
  )
  choice(
    structure,
    'Bark map size',
    p.barkResolution,
    options.barkResolution.map((v) => [v, v ? v + ' × ' + v : 'Auto']),
    (v) => commit({ barkResolution: v }),
  )
  reset(structure, 'Restore species bark', () =>
    commit(
      Object.fromEntries(
        'barkType bark barkScale ridges roughness grooveScale grooveDepth grainLean peelAmount peelLift weathering lichen scars barkTransition twigSmooth youngBark'
          .split(' ')
          .map((k) => [k, native[k]]),
      ),
    ),
  )
  const foliage = section(root, 'Foliage', 'Leaf')
  foliage.classList.add('designer')
  foliage.insertAdjacentHTML('beforeend', '<div class="tiles" data-kind="leaf"></div>')
  const restore = (source) => {
    const defaults = rules({ species: source === 'native' ? p.species : source })
    return {
      ...Object.fromEntries(Object.keys(bladeDefaults).map((k) => [k, defaults[k]])),
      leafSource: source,
      shape: defaults.shape,
    }
  }
  choice(
    foliage,
    'Leaf source',
    p.leafSource,
    options.leafSource.map((v) => [v, v === 'native' ? 'This species' : v]),
    (source) => commit(restore(source)),
  )
  choice(foliage, 'Profile', p.shape, entries('shape'), (shape) =>
    commit(
      shape === native.shape ? restore('native') : { ...bladeDefaults, leafSource: 'native', shape },
    ),
  )
  tint(foliage, 'Leaf colour', 'leaf')
  const organ = organShape(p)
  tint(
    foliage,
    customOrgan(p)
      ? 'New growth'
      : floweringShape(organ)
        ? 'Flower colour'
        : fruitShape(organ)
          ? 'Fruit colour'
          : 'New growth',
    'tips',
  )
  if (p.leafOpacity != null) field(foliage, 'Leaf opacity', 'leafOpacity', 1, '%')
  field(foliage, 'Leaf roughness', 'leafRoughness')
  if (supportsAutumn(p) && !['winter', 'dead', 'charred'].includes(p.habit)) {
    field(foliage, 'Autumn progress', 'autumn', 1, '%')
    tint(foliage, 'Late colour', 'autumnColour')
    note(
      foliage,
      'Outer leaves turn gold first, then take on the late colour. Keep vertex colours when importing the model.',
    )
  }
  reset(foliage, 'Restore native leaf profile', () => commit(restore('native')))
  const shape = drawer(root, 'Leaf shape and edge')
  const needle = !!profile.branchlet || ['needle', 'pine'].includes(p.shape),
    compound = p.shape === 'compound' || (!!profile.pairs && !needle)
  const simple =
    [
      'oval',
      'lance',
      'bloom',
      'magnolia',
      'apple',
      'citrus',
      'brush',
      'rhododendron',
      'firebush',
      'wattle',
    ].includes(p.shape) &&
    !compound &&
    !profile.fingers &&
    !profile.lobes
  const maple = ['maple', 'star', 'oak'].includes(p.shape) || profile.lobes || profile.form === 'lobed'
  slider(shape, 'Half-width', 'leafWidth', 0.001, 0.33)
  if (simple) menu(shape, 'Blade', 'leafForm')
  if (simple || maple || p.shape === 'round') {
    menu(shape, 'Margin', 'margin')
    if (p.margin !== 'entire') {
      slider(shape, 'Teeth', 'leafTeeth', 1, 12)
      if (p.margin !== 'native') slider(shape, 'Tooth depth', 'toothDepth')
    }
  }
  if (maple) {
    slider(shape, 'Lobes', 'leafLobes', 1, 5)
    slider(shape, 'Lobe depth', 'lobeDepth', 0.01, p.shape === 'oak' ? 0.29 : 0.52)
  }
  if (simple) {
    slider(shape, 'Taper', 'taper')
    slider(shape, 'Asymmetry', 'asymmetry')
    slider(shape, 'Tip length', 'apex')
    slider(shape, 'Split tip', 'splitTip')
    slider(shape, 'Base notch', 'basalNotch')
  }
  const conifer = profile.spruce || profile.pine || profile.branchlet
  if (needle || compound) {
    if (profile.branchlet) {
      const notes = {
        whorl: 'Long green blades radiate from nodes along the shoot.',
        ranks: 'Mature shoots carry four ranks of flat leaves. Saplings have two.',
        awl: 'Short, incurved leaves spiral around the branchlets.',
        lance: 'Stiff, pointed leaves overlap around each shoot.',
        spur: 'Cedar needles form rosettes on short spurs and grow singly at the tips.',
      }
      note(shape, notes[profile.branchlet.layout])
    } else if (profile.spruce) {
      const { min, max } = profile.spruce
      note(
        shape,
        `Spruce shoots branch into smaller twigs. At native size, individual needles are ${min}–${max} mm long. Use Inspect foliage to see them in 3D.`,
      )
    } else if (profile.pine) {
      note(
        shape,
        'Pine needles share a base in bundles along each shoot. Change Bundle count to set the number of needles per bundle.',
      )
    }
    if (conifer) slider(shape, 'Side bend', 'leafBend', 0.01, 0)
    slider(
      shape,
      conifer ? 'Shoot density' : needle ? 'Needle rows' : 'Leaflet pairs',
      'leafPairs',
      1,
      6,
    )
    if (needle) {
      if (!profile.branchlet || profile.branchlet.layout === 'spur')
        slider(shape, profile.branchlet ? 'Rosette density' : 'Bundle count', 'needleBundle', 1, 1)
      slider(shape, 'Needle rise', 'needleRise', 0.01, 0.37)
    } else if (p.shape !== 'fern') {
      slider(shape, 'Pinnae', 'pinnae', 1, 0)
      menu(shape, 'Terminal leaflet', 'terminalLeaf')
    }
  }
  if (profile.scales && !profile.branchlet) {
    slider(shape, 'Scale rows', 'scaleRows', 1, 7)
    slider(shape, 'Spray rise', 'needleRise', 0.01, 0.37)
  }
  if (profile.fingers || p.shape === 'palmate' || p.shape === 'pleated')
    slider(shape, 'Fingers', 'leafFingers', 1, 5)
  if (!needle && !compound && !profile.scales) slider(shape, 'Side bend', 'leafBend', 0.01, 0)
  const layout = drawer(root, 'Arrangement and growth', 'Sprout')
  menu(layout, 'Arrangement', 'arrangement')
  if (p.arrangement === 'whorled') slider(layout, 'Per whorl', 'whorlSize', 1)
  slider(layout, 'Spacing', 'leafSpacing')
  slider(layout, 'Leaf maturity', 'leafAge')
  for (const [k, label] of [
    ['leafCurl', 'Curl'],
    ['leafTwist', 'Twist'],
    ['leafFold', 'Fold'],
    ['leafCup', 'Cupping'],
  ])
    slider(layout, label, k)
  const skin = drawer(root, 'Veins and finish')
  if (!conifer) {
    menu(skin, 'Venation', 'venation')
    slider(skin, 'Vein count', 'leafRibs', 1, 8)
    slider(skin, 'Vein width', 'veinWidth')
  }
  field(skin, conifer ? 'Needle ridge' : 'Vein strength', 'veins')
  field(skin, 'Colour variation', 'variation')
  field(skin, 'Blemishes', 'spots')
  tint(skin, 'Underside', 'underside')
  field(skin, 'Underside tint', 'undersideMix')
  field(skin, 'Transmission', 'transmission')
  note(
    skin,
    'Underside tint and transmitted light are live material effects. The exported colour, normal and roughness maps use the upper surface.',
  )
  const extras = drawer(root, 'Flowers, fruit and cones', 'Sprout')
  menu(extras, 'Growth', 'organ')
  if (customOrgan(p)) {
    tint(extras, 'Colour', 'organColour')
    slider(extras, 'Frequency', 'organDensity')
    slider(extras, 'Size', 'organSize')
  } else note(extras, 'Choose a growth type to add it independently of the leaf profile.')
}
