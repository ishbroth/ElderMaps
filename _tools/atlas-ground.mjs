// THE CITY'S GROUND AND STREETS, for every people: the words told to the painter, and the colours a district of another people has its guide's ground and roads drawn in
// before it is painted (words alone were not obeyed: the Dwemer Stockton was given its own people's paving inside a Hlaalu city).
export const GROUND = {
  hlaalu: { words: 'dry brown-grey earth, streets and broad roads laid in weathered brown-grey flagstones', road: '#8a7a68', ground: '#9c8a72', green: 'dry scrub, sage, a few olive and palm trees; every park, field and verge is tawny dry grass and bare earth with scattered low scrub, NEVER lush green lawn, meadow, hedgerow or dense woodland', lawn: ['#b3a272', '#9d8e62'] },
  redoran: { words: 'fine ash-grey ground everywhere, streets and broad roads of small grey cobbles with low stone kerbs, outcrops of grey-black volcanic rock', road: '#77767a', ground: '#8c8885', green: 'a few dense clumps of dark green trees in small stone-edged plots, and heaps of grey-black rock; open land is bare ash-grey, never lawn, never yellow sand, never red earth', lawn: ['#94908b', '#85817e'] },
  telvanni: { words: 'mossy damp ground, streets of pale weathered stone threaded with roots', road: '#8b8a72', ground: '#75805c' },
  velothi: { words: 'ash-dusted flagstone streets on bare dry volcanic ground', road: '#8f8c86', ground: '#a39e92', green: 'sparse grey-green ash scrub and a few bare trees; open land is ash-dusted earth and rock, never green lawn', lawn: ['#a29d88', '#8d8976'] },
  imperial: { words: 'green verges, straight well-laid grey flagstone roads and paved plazas', road: '#a8a8a4', ground: '#9aa878' },
  nordic: { words: 'cold hard earth and patches of snow, rough grey stone roads and timber boardwalks', road: '#8e939a', ground: '#d5dbdf' },
  breton: { words: 'damp green grass, grey cobbled lanes and fieldstone paving, hedges', road: '#8d9090', ground: '#86a066' },
  redguard: { words: 'sandy streets of packed earth and pale flagstone', road: '#d2b57c', ground: '#e3c98e' },
  khajiit: { words: 'sunbaked dusty roads with mosaics, warm ochre earth', road: '#c99a5c', ground: '#d8ac68' },
  argonian: { words: 'mud, moss and timber boardwalks', road: '#7a6648', ground: '#5f6b42' },
  bosmer: { words: 'dappled forest floor and soft dirt paths, ferns and moss', road: '#8a6f4c', ground: '#5e7a45' },
  altmer: { words: 'white paved avenues inlaid with gold lines, tended lawns', road: '#e6e0cc', ground: '#a9bf82' },
  oblivion: { words: 'scorched black and red rock, dark cracked basalt roads', road: '#3c3434', ground: '#5a2f28' },
  orcish: { words: 'packed earth yards and rough cobbled paths, scrubby ground', road: '#6f665a', ground: '#8a7a5c' },
  dwarven: { words: 'bare rocky ground, fitted dark stone paving with brass inlay', road: '#6d716c', ground: '#8a8c84' },
};

// THE GUIDE'S ROOFS AND WALLS IN EACH PEOPLE'S OWN COLOURS. The painter follows the picture it is given more closely than the words: drawn with red tiles on every house, a Hlaalu square
// came back with red tiles. [roof colours, wall colours]
export const BUILT = {
  hlaalu: [['#eadfc2', '#dcc79c', '#c9a46c', '#c29a70', '#e0cda6', '#f2ead4', '#d2b98e'], ['#e8d3a8', '#d0b07e', '#f2e6c8', '#c9a988']],   // (wide on purpose: five near-equal tans gave a mosaic of look-alike houses)
  redoran: [['#c9b688', '#b09a68', '#9a8a60', '#d6c8a0'], ['#c6b48c', '#b4a27c', '#d4c6a0']],
  telvanni: [['#6b4a7e', '#7a5a86', '#5d4a6c', '#86708c'], ['#b8ac90', '#a39a82', '#c4b89c']],
  velothi: [['#8e9488', '#b0a68e', '#6d8a76', '#9a6e4c', '#7d857a', '#c0b69c', '#857a6c', '#6d7d68'], ['#b4ac98', '#a29a88', '#c2baa4']],
  imperial: [['#b5573a', '#a84e36', '#c06a48', '#d8d2c2'], ['#e8e2d2', '#dcd5c3', '#f0ebdd']],
  nordic: [['#9a7f48', '#a89258', '#b29a64', '#8c7146', '#7a6248', '#a1854f', '#6b5a44', '#8d8a80'], ['#a8957a', '#8e7c64', '#9a9a98']],
  breton: [['#4a5f7e', '#3d567c', '#566a84', '#8a5a44'], ['#e2d6bc', '#cfc4aa', '#a8a49a']],
  redguard: [['#ecd9b0', '#e2c897', '#f4ecd8', '#d8b880', '#c2704a', '#a8503c', '#5d7f9a', '#b08a4a'], ['#f0ddb4', '#e6cc9c', '#f6e8c8']],
  khajiit: [['#d29a52', '#1f8f8a', '#8c3b4a', '#ddb06a', '#3f4f8c', '#c0562f', '#b98a5e', '#e8d9b0'], ['#e4bc7c', '#d2a262', '#ecd098']],
  argonian: [['#6f7a34', '#a3904f', '#4f6a3a', '#7d7a6a', '#8a5f38', '#5e6a32', '#9a8450', '#66784e'], ['#8a7452', '#766244', '#9c8660', '#8d8570']],
  bosmer: [['#46692f', '#56763a', '#3c5c2c', '#6a7a42'], ['#9a7a52', '#846644', '#ac8e64']],
  altmer: [['#f0ead4', '#e4d9a8', '#f6f2e2', '#cfd8c4'], ['#f8f4e6', '#efe9d6', '#e8e4d2']],
  oblivion: [['#5c1a1c', '#44181a', '#6e2420', '#2e2628'], ['#4a3434', '#3a2c2e', '#5a3c38']],
  orcish: [['#5a4632', '#4a3c2e', '#6a543c', '#57524a'], ['#8a765a', '#766450', '#9a866a']],
  dwarven: [['#8c9084', '#7e8478', '#9a9c90', '#a8842c'], ['#a4a89c', '#90948a', '#b4b6aa']],
};
