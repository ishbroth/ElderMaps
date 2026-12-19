#!/bin/bash
# San Diego downtown, 2 km, fourth try: 3D piers and ships in the guide, whole ships scaled to their berths (one 4K painting, about $0.24)
cd "$(dirname "$0")/.."
D=us-ca-san-diego-downtown-2km; BK=_data/atlas-bake
S=32.7070; W=-117.1782; N=32.7250; E=-117.15686
export SEEDS="32.7125,-117.1780;32.7185,-117.1780;32.7235,-117.1780;32.7085,-117.1776"
export BG='#86bfcb'
export NOTE="$(node -e "console.log(require('./_tools/gazetteer-notes.json')['us-ca-san-diego-downtown-2km']||'')")"
node _tools/atlas-pier-art.mjs prep $D $S $W $N $E | tail -2 || exit 1
node _tools/atlas-piers.mjs ring $BK/$D-guide.png $S $W $N $E | tail -1 || exit 1
node _tools/atlas-ai-whole.mjs $BK/$D-pier-guide.png $BK/$D-ai.png hlaalu 4K 2>&1 | tail -2 || exit 1
cp $BK/$D-guide.png.coast.json $BK/$D-ai.png.coast.json
node _tools/atlas-shore.mjs $BK/$D-ai.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-final.png 2>&1 | tail -1 || exit 1
node _tools/atlas-piers.mjs unwater $BK/$D-final.png $BK/$D-guide.png $S $W $N $E | tail -1
echo STAGE-F-END
