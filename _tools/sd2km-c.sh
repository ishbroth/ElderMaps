#!/bin/bash
# San Diego downtown, 2 km, third try (same guide as the second; roof details; whole ships): the sea cut with room for the ships, the painting (paid, one call), the final sea cut
cd "$(dirname "$0")/.."
D=us-ca-san-diego-downtown-2km; BK=_data/atlas-bake
S=32.7070; W=-117.1782; N=32.7250; E=-117.15686
SEEDS="32.7125,-117.1780;32.7185,-117.1780;32.7235,-117.1780;32.7085,-117.1776"
export BG='#86bfcb'
unset NOTE
node _tools/atlas-piers.mjs ring $BK/$D-guide.png $S $W $N $E || exit 1
node _tools/atlas-shore.mjs $BK/$D-guide.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-guide-shore.png 2>&1 | tail -1 || exit 1
node _tools/atlas-piers.mjs draw $BK/$D-guide-shore.png $BK/$D-guide.png $S $W $N $E || exit 1
node _tools/atlas-ai-whole.mjs $BK/$D-guide-shore.png $BK/$D-ai.png hlaalu 4K 2>&1 | tail -2 || exit 1
cp $BK/$D-guide.png.coast.json $BK/$D-ai.png.coast.json
node _tools/atlas-shore.mjs $BK/$D-ai.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-final.png 2>&1 | tail -1 || exit 1
echo STAGE-C-END
