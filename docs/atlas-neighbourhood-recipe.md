# How a neighbourhood picture ("Village View") is made

Worked example: Downtown San Diego (north Maple St 32.7330, south Commercial St 32.7052, west the bay -117.1800, east Park Blvd/19th St -117.1455). One run costs about $2.1 (15 Gemini calls) and about 10 minutes.

## Step 1: the guide picture (free, code only): softness and raised relief
`node _tools/atlas-paint.mjs <out.png> <metroPack> <south> <west> <north> <east> 17 [tall=1.9] [tilt=0.5]`
Source: `public/data/world/<metro>.json` (OpenStreetMap roads, land areas, building footprints with levels), painter `_tools/atlas-paint/paint.html`, run in headless Chrome.
- Ground: warm sand base with soft faint blotches; parks and woods drawn as lawns with a darker soft rim and light tufts; water pale blue.
- Roads: soft kerb rim, pale paving, a lighter worn middle, a faint dashed centre line; width by road class; tiny service alleys and paths left out (clutter).
- Trees: round, shaded blobs with a soft shadow, along the larger streets and through parks.
- Buildings: each is a rounded little block. RAISED RELIEF: its height (levels x 3.3 m, or a guess from footprint size) is multiplied by **TALL = 1.9**, and the roof is lifted up the picture by that height times **TILT = 0.5**, so every building is seen a little from the side (walls visible, lit left / shaded right, storey bands). Soft ground shadow thrown lower right. Rounded corners (round line joins, soft rims). Pitched terracotta roofs for small buildings, flat pale roofs with a parapet and a rooftop box for large ones.
- Final softening: `blur(0.55px) saturate(1.1) contrast(1.02) brightness(1.02)`.
- Drawn at zoom 17 (about 1.2 m per pixel).

## Step 2: the Elder Scrolls repaint (paid): `node _tools/atlas-ai.mjs <guide.png> <out.png> hlaalu 22`
- Model: Gemini `gemini-3-pro-image`. The guide is cut into 1024 px squares with 128 px overlap (16 squares for this area).
- Each call sends: the prompt, THAT square of the guide, and two reference pictures of the style's finished rooms (`public/house/hlaalu/living.webp` and `hallway.webp`, 640 px) so every chunk gets the same palette and material look.
- Prompt (verbatim): "The FIRST picture is an exact top-down map guide of a piece of a fantasy city, seen a little from the side: roads, lawns, trees and tall rounded buildings with lit and shaded walls and roofs. Repaint it EXACTLY: every road, building, tree, lawn and plaza stays precisely where it is, with the same outline, size and height; add nothing, remove nothing, and keep all the empty ground empty. Paint it in the very style of the OTHER pictures (finished rooms of a house from The Elder Scrolls games): rich painterly high-fantasy video game textures, warm soft lighting, but quasi-realistic and CARTOONY-SOFT with rounded edges, playful app-smooth shapes and only moderate detail (not photographic). The roads are painted worn cobblestone and flagstone with soft edges; the buildings get plaster and timber and stone walls, tiled and slate roofs, little doors and windows suggested softly; the trees are lush, painterly and round; the ground is warm sandy earth and grass. One consistent warm daylight from the upper left. The picture fills the whole square, with no text, no border, no people, no vehicles, no UI."
- The chunks are put back together with feathered blends over the overlaps.
- Known weakness: where a chunk is mostly empty (open water) the chunks disagree and ghost; step 3 removes that.

## Step 3: shoreline, tiles (free)
- `node _tools/atlas-shore.mjs <ai.png> S W N E 17 <seaLat> <seaLng> <out.png>` makes everything past the real OpenStreetMap coastline transparent (the plat's water shows through).
- `node _tools/atlas-tiles.mjs <shore.png> S W N E 17 public/atlas/tiles/<dir> 14` cuts Google-grid 256 px webp tiles (zoom 14 to 17; closer zooms enlarge the zoom-17 tile). About 2 MB for the neighbourhood.
- Add the directory to `public/atlas/tiles/index.json` under the metro id; `meta.json` carries `name`.

## Notes for selling it
- Costs: about $0.14 per 1024 chunk; a neighbourhood of 3 km x 3 km is about 16 chunks. A render is made once and stored; everyone after sees the same picture (like address and skyline renders).
- Consistency levers: fixed TALL/TILT, the same reference rooms and prompt, one style per region. Tiles can be stored per neighbourhood (about 2 MB).
- To improve: render at zoom 18 for closer detail (4x the chunks and cost); give each chunk its already-painted neighbour strip as a reference to cut seam drift.

## Neighbourhoods and places (added)
- `node _tools/build-gazetteer-hoods.mjs [metro ...]` divides every city into cells of about 3.1 km (centred on the core; the middle cell is "Downtown <city>"), kept only near a named neighbourhood (`public/data/hoods.json`) or a suburb town of 40,000+ (`public/data/cities.json`). Each cell is named for the most famous one nearest its middle and takes its district style (`public/data/districts.json`). Output: `public/atlas/hoods/<metro>.json` (3,757 metros, 33,525 cells). Countryside has no cells, so no offer. Hand-made cells (the rendered downtowns) are in `_tools/gazetteer-hand.json`.
- `_tools/atlas-styles.mjs` holds the architecture prompt for all 15 styles; `atlas-ai.mjs <guide> <out> <style>` uses it.
- `node _tools/build-hood-places.mjs <metro> <hood id> ...` finds 4 to 6 shops, taverns, markets, inns, guild halls and herbalists per neighbourhood from OpenStreetMap, keeping only places with a free Wikimedia Commons picture (own tag, Wikidata image, a name-matching photo taken within 45 m, or a Commons name search), and gives them lore names. Output: `public/data/hoodplaces/<metro>.json`. Run it slowly (Commons throttles).

## The look of a painting (settled Dec 27 on the Balmora Downtown)

These are written into the painter (`_tools/atlas-ai-whole.mjs`, `atlas-styles.mjs`, `atlas-variety.mjs`, `atlas-detail.mjs`) and hold for every people:

- Highly realistic, richly detailed, crisp. Not cartoonish, soft or toy-like.
- No blank roofs: laundry lines, potted plants, loungers, tables and chairs, an awning here and there, in the people's own materials.
- The style is told in words alone. No pictures of rooms or of finished maps go with the guide.
- Hlaalu is Balmora: ash stucco, crowned parapets, buttressed arched doors, wind towers, brown-grey flagstones; no tiles, domes or timber.
