#!/bin/bash
# San Diego downtown, 2 km, second try: the free stages (shapes, guide, sea cut, piers and ships)
cd "$(dirname "$0")/.."
D=us-ca-san-diego-downtown-2km; BK=_data/atlas-bake
S=32.7070; W=-117.1782; N=32.7250; E=-117.15686
SEEDS="32.7125,-117.1780;32.7185,-117.1780;32.7235,-117.1780;32.7085,-117.1776"
[ -f $BK/$D-final.png ] && cp $BK/$D-final.png $BK/$D-v1-final.png
rm -f _data/world-packs/$D.json $BK/$D-guide.png $BK/$D-guide-shore.png $BK/$D-ai.png $BK/$D-final.png $BK/$D-guide.png.coast.json $BK/$D-ai.png.coast.json $BK/$D-guide.png.piers.json
node _tools/build-world-pack.mjs $D 32.7045 -117.1807 32.7275 -117.15436 2>&1 | tail -2 || exit 1
node -e "const p=require('./_data/world-packs/$D.json');console.log('pack',p.bldg.length,p.roads.length);if(p.bldg.length+p.roads.length<200)process.exit(1)" || exit 1
node _tools/atlas-paint.mjs $BK/$D-guide.png $D $S $W $N $E 18 2>&1 | tail -1 || exit 1
node _tools/atlas-shore.mjs $BK/$D-guide.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-guide-shore.png 2>&1 | tail -1 || exit 1
node _tools/atlas-piers.mjs ring $BK/$D-guide.png $S $W $N $E || exit 1
node _tools/atlas-shore.mjs $BK/$D-guide.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-guide-shore.png 2>&1 | tail -2 || exit 1
node _tools/atlas-piers.mjs draw $BK/$D-guide-shore.png $BK/$D-guide.png $S $W $N $E || exit 1
echo STAGE-A-END
