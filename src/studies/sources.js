// The editor works offline. Links are opened only when the reader requests a source.
export const sources = {
  waxPalm: [
    'Kew · Ceroxylon quindiuense photos',
    'https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A665697-1/general-information',
  ],
  andeanOak: [
    'iNaturalist · Quercus humboldtii photos',
    'https://www.inaturalist.org/taxa/133176-Quercus-humboldtii',
  ],
  quadrijuga: [
    'Caracol Radio · Polylepis quadrijuga gallery',
    'https://caracol.com.co/radio/2021/07/31/album/1627699322_203673.html',
  ],
  frailejon: [
    'Wikimedia Commons · Espeletia grandiflora photo',
    'https://commons.wikimedia.org/wiki/File%3AFrailej%C3%B3n%28Espeletia_Grandiflora%29.jpg',
  ],
  paramo: [
    'IGAC · David Rocha, field photos on p. 67',
    'https://www.igac.gov.co/sites/default/files/transparencia/normograma/RESOLUCION%20963%202025.pdf#page=89',
  ],
  wood: ['Fischer et al. · Global Wood Density Database 2.2', 'https://doi.org/10.5281/zenodo.18262736'],
  habitat: ['Tichý et al. · European indicator values 2.0', 'https://doi.org/10.5281/zenodo.7427088'],
  tallo: ['Jucker et al. · Tallo 1.0.0', 'https://doi.org/10.5281/zenodo.6637599'],
  aus: ['Falster, Gallagher et al. · AusTraits 6.0.0', 'https://doi.org/10.5281/zenodo.11188867'],
  grasses: ['Griffin-Nolan & Sandel · Grass traits', 'https://doi.org/10.5061/dryad.931zcrjqm'],
  fao: ['Allen et al. · FAO 56, table 12', 'https://www.fao.org/4/x0490e/x0490e0b.htm'],
  soil: ['FAO · Available water content, §2.4', 'https://www.fao.org/4/r4082e/r4082e03.htm'],
  stone: ['USGS · Wentworth scale, table 2', 'https://pubs.usgs.gov/wsp/2326b/report.pdf#page=30'],
  logs: [
    'US Forest Service · FIA 9.4',
    'https://research.fs.usda.gov/sites/default/files/2024-09/wo-v9-4_sep2024_fg_nfi_natl.pdf#page=187',
  ],
  shell: ['MarLIN · Mytilus edulis', 'https://www.marlin.ac.uk/species/detail/1421'],
  coral: [
    'NOAA Fisheries · Acropora cervicornis',
    'https://www.fisheries.noaa.gov/species/staghorn-coral',
  ],
  moss: [
    'British Bryological Society · Common haircap',
    'https://www.bibsbryology.org/wp-content/uploads/2020/12/Polytrichum-commune-var.-commune.pdf',
  ],
  liverwort: ['Lu & Huang · Marchantia in Taiwan', 'https://taiwania.ntu.edu.tw/pdf/tai.2017.62.55.pdf'],
  lichen: [
    'US Forest Service · Reindeer lichens',
    'https://research.fs.usda.gov/feis/species-reviews/claspp',
  ],
  fungus: [
    'Queensland Mycological Society · Cyathus',
    'https://qldfungi.org.au/fungi-id/garden-fungi/garden-fungi-what-is-that-fungus-in-my-garden/garden-fungi-cyathus-sp',
  ],
  orchid: [
    'Smithsonian Gardens · 2009-1270A',
    'https://collections.si.edu/search/detail/edanmdm%3Aofeo-sg_2009-1270A',
  ],
  eelgrass: [
    'USGS · Liberty Bay, table 5-1',
    'https://pubs.usgs.gov/sir/2011/5152/pdf/sir20115152.pdf#page=73',
  ],
  wind: [
    'Tadrist et al. · Cherry wind tunnel, table 1',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177/',
  ],
  spruce: [
    'American Journal of Botany · Sitka spruce, table 3',
    'https://doi.org/10.3732/ajb.93.10.1512',
  ],
}

// Mean maximum height (m) in the FAO reference management regime. Retain intervals.
// Omit chickpea (two incompatible entries), rye and leek. Millet isn't species-specific.
export const fieldHeights = {
  'Bread Wheat': [1],
  Barley: [1],
  Oats: [1],
  Rice: [1],
  'Grain Sorghum': [1, 2],
  Maize: [2, 2, 'Field maize for grain'],
  'Common Sunflower': [2],
  Rapeseed: [0.6],
  Peanut: [0.4],
  Soybean: [0.5, 1],
  'Garden Pea': [0.5],
  'Common Bean': [0.4],
  Lentil: [0.5],
  Tomato: [0.6],
  Aubergine: [0.8],
  'Bell Pepper': [0.7],
  Pumpkin: [0.4],
  Cucumber: [0.3],
  'Garden Strawberry': [0.2],
  Watermelon: [0.4],
  Courgette: [0.3],
  Cabbage: [0.4],
  Lettuce: [0.3],
  Beetroot: [0.4],
  Carrot: [0.3],
  Onion: [0.4, 0.4, 'Dry bulb crop'],
  Radish: [0.3],
  Potato: [0.6],
  'Upland Cotton': [1.2, 1.5],
  Sugarcane: [3],
  'Arabica Coffee': [2, 3, 'Managed coffee'],
  'Cocoa Tree': [3],
  Banana: [4, 4, 'Second-year banana'],
  Grapevine: [1.5, 2, 'Wine grapes'],
  'Manicured Lawn': [0.1, 0.1, 'Managed turf'],
}

// NC State Extension Plant Toolbox, Dimensions / Height, inches. These are horticultural
// ranges, separate from field samples. Link back to the entry for each taxon.
const gardenInches = {
  'Polystichum munitum': [36, 48],
  'Nephrolepis exaltata': [24, 36],
  'Matteuccia struthiopteris': [36, 60],
  'Adiantum pedatum': [12, 36],
  'Athyrium niponicum': [18, 24],
  'Dryopteris erythrosora': [18, 24],
  'Athyrium filix-femina': [24, 36],
  'Osmunda regalis': [60, 72],
  'Lavandula angustifolia': [12, 24],
  'Paeonia lactiflora': [12, 36],
  'Strelitzia reginae': [36, 48],
  'Calluna vulgaris': [4, 24],
  'Echinacea purpurea': [36, 48],
  'Rudbeckia hirta': [24, 48],
  'Salvia rosmarinus': [48, 60],
  'Fargesia nitida': [120, 180],
  'Sarracenia flava': [18, 36],
  'Drosera rotundifolia': [2, 10],
}
export function gardenReference(taxon) {
  const range = gardenInches[taxon]
  if (!range) return
  return {
    range: range.map((x) => x * 0.0254),
    source: [
      'NC State Extension · Plant Toolbox',
      'https://plants.ces.ncsu.edu/plants/' + taxon.toLowerCase().replaceAll(' ', '-') + '/',
    ],
  }
}

// The measurements here describe particular structures, sites or ecological analogues.
// A shell is not a bed. None of these entries may drive automatic changes to patch height.
export const context = {
  'Quindío Wax Palm': [
    'waxPalm',
    'Compare the size of the crown with the long ringed trunk. Young fronds point up and the outer fronds hang down.',
  ],
  'Andean Oak': [
    'andeanOak',
    'Compare the low boughs and rounded canopy with the open-grown trees in the photo gallery.',
  ],
  Polylepis: [
    'quadrijuga',
    'Look for the uneven forks and reddish peeling bark beneath the small clusters of compound leaves.',
  ],
  Frailejón: [
    'frailejon',
    'Compare the upright silver leaves, the skirt of old leaves around the stem and the flowering stalks above the rosette.',
  ],
  'Páramo Grass': [
    'paramo',
    'The lower centre photo shows the upright inner blades of a tussock. Older, straw-coloured blades arch over the base.',
  ],
  'Páramo Bamboo': [
    'paramo',
    'The lower left photo shows a thicket of slender canes with narrow leaves clustered along the upper shoots.',
  ],
  'Bird’s Nest Fungus': [
    'fungus',
    'A mature cup can reach 10 mm across the rim. The mesh covers a group of cups.',
  ],
  'Haircap Moss': [
    'moss',
    'Common haircap shoots are usually about 20 cm long and can reach 40 cm. Length follows the shoot.',
  ],
  'Umbrella Liverwort': [
    'liverwort',
    'The Taiwanese flora reports female stalks 6–61 mm long. The whole patch also includes discs and thalli.',
  ],
  'Reindeer Lichen': [
    'lichen',
    'The review covers several reindeer lichens. Their upright branches are generally 4–12 cm tall.',
  ],
  'White Moth Orchid': [
    'orchid',
    'The Smithsonian record gives 51–89 cm along the branching flower stem. The arch shortens its vertical reach.',
  ],
  Eelgrass: [
    'eelgrass',
    'In April 2006, mean longest leaves measured 23 cm at the fringing bed and 41 cm in the Sandy Hook meadow.',
  ],
  'Staghorn Coral': [
    'coral',
    'Atlantic staghorn colonies can reach 1.22 m tall and 2.44 m across. This preset represents a general colony form.',
  ],
  'Blue Mussel Bed': [
    'shell',
    'Individual blue mussel shells commonly measure 5–10 cm along the long axis. The bed contains many shells.',
  ],
  'Pearl Millet': [
    'fao',
    'The generic millet row gives a 1.5 m canopy. The table does not specify pearl millet.',
  ],
  Chickpea: [
    'fao',
    'The chick pea and garbanzo rows give different heights of 0.4 and 0.8 m. Neither is selected.',
  ],
  'Tea Bush': [
    'fao',
    'Management matters. Unshaded and shaded tea are listed at 1.5 m and 2 m respectively.',
  ],
}
for (const name of ['Fallen Oak Log', 'Hollow Log', 'Mossy Fallen Timber', 'Scattered Twigs']) {
  context[name] = [
    'logs',
    'The US forest inventory uses a 76.2 mm diameter threshold where the survey line crosses the wood. The model bounds include side branches.',
  ]
}
export const waterCapacity = { sand: [25, 100], loam: [100, 175], clay: [175, 250] }
export const grassReferences = { lawn: [0.1, 0.1, 'Turf'], pasture: [0.15, 0.3, 'Rotational grazing'] }
