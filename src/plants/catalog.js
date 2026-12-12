import { canopyRows, canopyPresets } from './canopy.js'

// Scene tags are suggestions for planting, not distribution maps.
// prettier-ignore
export const plantRows = [
  ['Blue Blossom','Ceanothus thyrsiflorus','Shrub','north-america usa california','coastal chaparral','evergreen flowering blue rounded'],
  ['Hairpin Banksia','Banksia spinulosa','Shrub','australia oceania','coastal heathland','evergreen flowering yellow spreading'],
  ['Common Box','Buxus sempervirens','Shrub','europe asia','woodland temperate garden','evergreen hedge rounded'],
  ['Common Heather','Calluna vulgaris','Shrub','europe asia','heathland moorland','evergreen flowering purple low'],
  ['Satsuki Azalea','Rhododendron indicum','Shrub','asia japan','woodland garden','evergreen flowering pink rounded'],
  ['Bigleaf Hydrangea','Hydrangea macrophylla','Shrub','asia japan','temperate garden','deciduous flowering blue rounded'],
  ['Rosemary','Salvia rosmarinus','Shrub','europe africa','mediterranean dry','evergreen aromatic upright'],
  ['Big Sagebrush','Artemisia tridentata','Shrub','north-america usa','steppe desert dry','evergreen silver spreading'],
  ['Mānuka','Leptospermum scoparium','Shrub','new-zealand australia oceania','heathland coastal','evergreen flowering pink'],
  ['Oleander','Nerium oleander','Shrub','europe asia africa','mediterranean dry','evergreen flowering pink upright'],
  ['Japanese Spirea','Spiraea japonica','Shrub','asia japan china','temperate garden','deciduous flowering pink mounding'],
  ['King Protea','Protea cynaroides','Shrub','africa south-africa','fynbos mountain','evergreen flowering pink'],
  ['Blue Fescue','Festuca glauca','Grass','europe france','dry meadow','tufted blue fine'],
  ['Mexican Feather Grass','Nassella tenuissima','Grass','north-america mexico south-america','dry prairie','fine feathery golden'],
  ['Kangaroo Grass','Themeda triandra','Grass','australia oceania africa asia','grassland savanna','tufted copper'],
  ['Fountain Grass','Cenchrus alopecuroides','Grass','asia australia','grassland meadow','arching plumes'],
  ['Chinese Silver Grass','Miscanthus sinensis','Grass','asia china japan','grassland meadow','arching silver plumes tall'],
  ['Pink Muhly','Muhlenbergia capillaris','Grass','north-america usa','prairie coastal','pink fine plumes'],
  ['Marram Grass','Ammophila arenaria','Grass','europe africa','coastal dunes','upright silver tufted'],
  ['Cheatgrass','Bromus tectorum','Grass','europe asia','dry steppe','drooping golden annual'],
  ['Oxeye Daisy','Leucanthemum vulgare','Flower','europe asia','meadow temperate','white perennial'],
  ['Common Poppy','Papaver rhoeas','Flower','europe asia africa','meadow farmland','red annual'],
  ['Black-eyed Susan','Rudbeckia hirta','Flower','north-america usa canada','prairie meadow','yellow'],
  ['Cornflower','Centaurea cyanus','Flower','europe','meadow farmland','blue annual'],
  ['Large-leaved Lupine','Lupinus polyphyllus','Flower','north-america usa canada','meadow mountain','purple spires perennial'],
  ['California Poppy','Eschscholzia californica','Flower','north-america usa california mexico','dry grassland','orange'],
  ['Royal Bluebell','Wahlenbergia gloriosa','Flower','australia oceania','mountain woodland','blue perennial'],
  ['Garden Cosmos','Cosmos bipinnatus','Flower','north-america mexico','meadow garden','pink annual'],
  ['Purple Coneflower','Echinacea purpurea','Flower','north-america usa','prairie meadow','pink perennial'],
  ['Common Yarrow','Achillea millefolium','Flower','europe asia north-america','meadow grassland','white perennial clusters'],
  ...canopyRows,
  ['Labrador Tea','Rhododendron groenlandicum','Shrub','north-america canada usa alaska','boreal wetland bog','evergreen white flowering aromatic'],
  ['Dwarf Birch','Betula nana','Shrub','europe scandinavia asia siberia north-america alaska','alpine boreal tundra','deciduous low spreading'],
  ['Buttonbush','Cephalanthus occidentalis','Shrub','north-america usa canada mexico','wetland riparian temperate','deciduous flowering white rounded'],
  ['Magellan Fuchsia','Fuchsia magellanica','Shrub','south-america argentina chile patagonia','woodland riparian temperate','flowering red purple arching'],
  ['Princess Flower','Pleroma urvilleanum','Shrub','south-america brazil','subtropical rainforest garden','evergreen flowering purple'],
  ['Jungle Geranium','Ixora coccinea','Shrub','asia india sri-lanka','tropical rainforest garden','evergreen flowering red clusters'],
  ['Creosote Bush','Larrea tridentata','Shrub','north-america usa arizona california mexico','desert dry','evergreen yellow flowering spreading'],
  ['Common Reed','Phragmites australis','Grass','europe asia africa australia oceania north-america','wetland riparian marsh','tall plumes upright'],
  ['Tufted Hairgrass','Deschampsia cespitosa','Grass','europe asia north-america canada','alpine boreal wetland meadow','tufted golden fine'],
  ['Pampas Grass','Cortaderia selloana','Grass','south-america brazil argentina','grassland riparian subtropical','white plumes arching tall'],
  ['Hard Spinifex','Triodia basedowii','Grass','australia oceania','desert dry dunes','tufted needle-like golden'],
  ['Snow Tussock','Chionochloa rigida','Grass','new-zealand oceania','alpine mountain grassland','arching golden tufted'],
  ['Natal Grass','Melinis repens','Grass','africa south-africa','savanna grassland dry tropical','pink plumes feathery'],
  ['Basketgrass','Oplismenus hirtellus','Grass','asia africa australia oceania south-america','tropical rainforest woodland','low spreading shade'],
  ['Yellow Flag Iris','Iris pseudacorus','Flower','europe asia africa','wetland riparian marsh','yellow perennial upright'],
  ['Marsh Marigold','Caltha palustris','Flower','europe asia north-america canada','wetland boreal riparian','yellow low perennial'],
  ['Edelweiss','Leontopodium nivale','Flower','europe alps austria switzerland','alpine mountain meadow','white silver low perennial'],
  ['Fireweed','Chamaenerion angustifolium','Flower','north-america alaska canada europe asia','boreal woodland mountain','pink spires perennial'],
  ['Golden Peruvian Lily','Alstroemeria aurea','Flower','south-america chile argentina patagonia','woodland mountain temperate','orange clusters perennial'],
  ['Treasure Flower','Gazania rigens','Flower','africa south-africa','coastal dunes dry','orange low perennial'],
  ['Parrot Heliconia','Heliconia psittacorum','Flower','south-america brazil amazon central-america','tropical rainforest wetland','orange upright perennial'],
]
export const plantVariants = {
  tree: ['natural', 'sapling', 'old', 'windswept'],
  shrub: ['natural', 'compact', 'spreading', 'sparse', 'hedge'],
  grass: ['natural', 'short', 'lush', 'dry', 'seeded', 'windswept'],
  flower: ['natural', 'buds', 'peak', 'sparse', 'faded', 'windswept'],
}
Object.values(plantVariants).forEach(Object.freeze)
Object.freeze(plantVariants)
export const cardLayouts = Object.freeze({ flat: 1, cross: 2, star: 3, hash: 4 })
export const plantKind = Object.fromEntries(
  plantRows.filter(([name]) => !canopyPresets[name]).map(([name, , type]) => [name, type.toLowerCase()]),
)
export const isFlowerMesh = (p) => p.detail === 'closeup' && plantKind[p.species] === 'flower'
export const isTreeMesh = (p) => p.detail === 'closeup' && !plantKind[p.species]
export const meshAtlas = (p) => isFlowerMesh(p) || isTreeMesh(p)
export const fruitShape = (s) => s === 'apple' || s === 'citrus'
export const floweringShape = (s) =>
  [
    'bloom',
    'flame',
    'magnolia',
    'floss',
    'redbud',
    'raceme',
    'brush',
    'silk',
    'wattle',
    'firebush',
    'rhododendron',
  ].includes(s)
export const isCard = (name) => ['grass', 'flower'].includes(plantKind[name])

// Height (m), half-spread relative to height, stem count, leaf length
// relative to a 10 m specimen, colours, leaf form and inflorescence.
function shrub(height, spread, branches, leafSize, leaf, tips, shape, bloom, lift = 0.64) {
  return { height, spread, branches, leafSize, leaf, tips, shape, bloom, lift }
}
export const shrubs = {
  'Blue Blossom': shrub(2.2, 0.58, 21, 0.22, '#315429', '#899ae8', 'bloom', 'panicle'),
  'Hairpin Banksia': shrub(0.72, 0.8, 24, 0.39, '#456736', '#efa52e', 'bloom', 'candle', 0.44),
  'Common Box': shrub(1.35, 0.53, 24, 0.18, '#315120', '#93b759', 'oval', null),
  'Common Heather': shrub(0.48, 0.78, 29, 0.19, '#414b20', '#d258ad', 'bloom', 'spire', 0.46),
  'Satsuki Azalea': shrub(1.16, 0.72, 19, 0.33, '#2c5724', '#ff618d', 'bloom', 'single', 0.52),
  'Bigleaf Hydrangea': shrub(1.52, 0.62, 15, 0.4, '#387331', '#799df5', 'bloom', 'globe'),
  Rosemary: shrub(1.25, 0.52, 26, 0.26, '#446040', '#9ea989', 'lance', null, 0.88),
  'Big Sagebrush': shrub(1.28, 0.75, 16, 0.23, '#7b866c', '#bcc0a1', 'oval', null, 0.57),
  Mānuka: shrub(2.55, 0.49, 17, 0.13, '#374f28', '#fc72af', 'bloom', 'single', 0.81),
  Oleander: shrub(2.6, 0.49, 16, 0.39, '#21482a', '#f47c9c', 'bloom', 'cluster', 0.91),
  'Japanese Spirea': shrub(0.95, 0.72, 21, 0.27, '#578032', '#f595c6', 'bloom', 'flat', 0.51),
  'Labrador Tea': shrub(0.72, 0.66, 20, 0.3, '#395524', '#fff9ea', 'bloom', 'globe', 0.57),
  'Dwarf Birch': shrub(0.59, 0.8, 17, 0.25, '#67872c', '#b5c347', 'round', null, 0.35),
  Buttonbush: shrub(1.86, 0.57, 16, 0.35, '#41682b', '#fffbd9', 'bloom', 'sphere', 0.73),
  'Magellan Fuchsia': shrub(1.64, 0.69, 18, 0.235, '#365421', '#ec1957', 'bloom', 'pendant', 0.54),
  'Princess Flower': shrub(2.32, 0.52, 17, 0.35, '#466632', '#9c43ec', 'bloom', 'single', 0.74),
  'Jungle Geranium': shrub(1.16, 0.63, 18, 0.37, '#1a4928', '#ef2330', 'bloom', 'globe', 0.61),
  'Creosote Bush': shrub(1.24, 0.75, 16, 0.151, '#697836', '#ffcd17', 'bloom', 'single', 0.47),
  'King Protea': shrub(1.41, 0.64, 12, 0.4, '#456345', '#ea6686', 'bloom', 'protea', 0.7),
}
function card(height, spread, leaf, tips, form, count, size, core) {
  return { height, spread, leaf, tips, form, count, size, core }
}
export const cover = {
  'Blue Fescue': card(0.36, 0.74, '#76989d', '#d4cd97', 'fine', 116, 0.009),
  'Mexican Feather Grass': card(0.78, 0.62, '#94a048', '#f3dda3', 'silk', 112, 0.007),
  'Kangaroo Grass': card(1.14, 0.56, '#869143', '#af5a2e', 'forked', 66, 0.016),
  'Fountain Grass': card(0.95, 0.7, '#618533', '#e1be95', 'brush', 95, 0.014),
  'Chinese Silver Grass': card(1.85, 0.51, '#467532', '#f4e2c9', 'fan', 63, 0.021),
  'Pink Muhly': card(0.92, 0.67, '#507438', '#e780ac', 'cloud', 90, 0.009),
  'Marram Grass': card(0.84, 0.57, '#929653', '#eee4ae', 'spike', 92, 0.012),
  Cheatgrass: card(0.52, 0.51, '#a19247', '#cc8d46', 'drooping', 67, 0.011),
  'Oxeye Daisy': card(0.58, 0.51, '#588131', '#fffdf5', 'daisy', 19, 0.066, '#efae19'),
  'Common Poppy': card(0.62, 0.54, '#607236', '#fe331e', 'cup', 4, 0.081, '#26172b'),
  'Black-eyed Susan': card(0.72, 0.56, '#496932', '#ffba09', 'daisy', 13, 0.081, '#40201a'),
  Cornflower: card(0.71, 0.5, '#627c54', '#4575ff', 'fringe', 14, 0.058, '#433985'),
  'Large-leaved Lupine': card(1.12, 0.46, '#4b723e', '#9559dd', 'spire', 16, 0.072, '#fff1fe'),
  'California Poppy': card(0.4, 0.65, '#558873', '#ff8b05', 'cup', 4, 0.082, '#fcbc21'),
  'Royal Bluebell': card(0.26, 0.57, '#506f37', '#7952e4', 'star', 5, 0.082, '#efe7ff'),
  'Garden Cosmos': card(0.88, 0.56, '#597431', '#f27eaf', 'daisy', 8, 0.085, '#ffc31f'),
  'Purple Coneflower': card(0.89, 0.57, '#426d31', '#e37ba2', 'cone', 14, 0.087, '#973e0e'),
  'Common Reed': card(2.36, 0.34, '#6e893d', '#ab8062', 'reed', 32, 0.026),
  'Tufted Hairgrass': card(0.94, 0.58, '#476427', '#c0b480', 'mist', 125, 0.007),
  'Pampas Grass': card(2.69, 0.62, '#67834e', '#fff0cf', 'plume', 108, 0.017),
  'Hard Spinifex': card(0.61, 0.8, '#827e3c', '#cbb66e', 'hummock', 163, 0.008),
  'Snow Tussock': card(1.13, 0.77, '#93743c', '#e8cb89', 'cascade', 122, 0.013),
  'Natal Grass': card(0.82, 0.59, '#718143', '#dc788b', 'natal', 64, 0.01),
  Basketgrass: card(0.28, 0.79, '#539442', '#9fac5d', 'basket', 24, 0.028),
  'Yellow Flag Iris': card(0.9, 0.44, '#578148', '#ffda20', 'iris', 6, 0.094, '#a66c22'),
  'Marsh Marigold': card(0.32, 0.69, '#467528', '#ffca0c', 'marsh', 5, 0.072, '#db8b09'),
  Edelweiss: card(0.2, 0.62, '#92a491', '#fbfaf0', 'wool', 9, 0.09, '#c8a649'),
  Fireweed: card(1.3, 0.36, '#567435', '#d858c1', 'raceme', 4, 0.04, '#ffeeae'),
  'Golden Peruvian Lily': card(0.79, 0.49, '#458331', '#ff9b0a', 'lily', 6, 0.064, '#783213'),
  'Treasure Flower': card(0.25, 0.75, '#78865b', '#ff9512', 'eye', 15, 0.091, '#6d341e'),
  'Parrot Heliconia': card(1.45, 0.51, '#286c2b', '#fd5410', 'bract', 5, 0.115, '#fabc0e'),
  'Common Yarrow': card(0.67, 0.48, '#608340', '#fffae5', 'umbel', 11, 0.093, '#e2cc88'),
}
export const plantPresets = Object.fromEntries(
  plantRows.map(([name], id) => {
    if (canopyPresets[name]) return [name, canopyPresets[name]]
    const preset = shrubs[name] ?? cover[name]
    const { height, spread, leaf, tips } = preset
    const common = { seed: 31567 + id * 179, height, spread, leaf, tips, variant: 'natural' }
    if (shrubs[name]) {
      const { branches, leafSize, shape, lift } = preset
      return [
        name,
        {
          ...common,
          branches,
          leafSize,
          shape,
          lift,
          radius: height * 0.022,
          start: 0.09,
          forks: 6,
          twist: 0.66,
          density: 1.15,
          bark: '#71624e',
          barkType: 'fine',
          barkScale: 0.55,
        },
      ]
    }
    return [name, { ...common, planes: 'star', shape: 'lance', lean: 0, variation: 0.58, radius: 0.005 }]
  }),
)
