#!/bin/bash
# San Diego downtown, 2 km, second try: the painting (paid, one call), then the sea cut
cd "$(dirname "$0")/.."
D=us-ca-san-diego-downtown-2km; BK=_data/atlas-bake
S=32.7070; W=-117.1782; N=32.7250; E=-117.15686
SEEDS="32.7125,-117.1780;32.7185,-117.1780;32.7235,-117.1780;32.7085,-117.1776"
export BG='#86bfcb'
export NOTE="DETAIL: this picture is large, so give EVERY building, even the small ones, its own crisp fine architectural detail: doors, rows of arched windows, shutters, balconies, lamps, awnings, roof tiles and ridge lines, chimneys and rooftop clutter; never leave a roof or wall plain or blank, and keep the cobblestone and plaza paving texture visible in the streets. The parks, lawns and every single tree the guide shows stay GREEN and leafy, painted as individual trees. PIERS AND SHIPS: the weathered-wood shapes running out into the water are piers and docks: paint each one fully, as planked timber piers with posts and mooring bollards, exactly where the guide puts them, and keep all of them (none may be left out). The large grey ship-shaped hull moored along a pier is a famous great warship: paint it as a magnificent OLD-STYLE fantasy warship (a vast armoured war-galleon with a long flat battle deck, a tall castle-like tower on one side, masts, banners, rows of cannon ports and lanterns), with exactly the guide's outline and size, tied up at its pier; the small dark brown oval hulls are old tall sailing ships tied up at the museum piers, painted as old wooden sailing ships with masts and rigging."
node _tools/atlas-ai-whole.mjs $BK/$D-guide-shore.png $BK/$D-ai.png hlaalu 4K 2>&1 | tail -2 || exit 1
cp $BK/$D-guide.png.coast.json $BK/$D-ai.png.coast.json
node _tools/atlas-shore.mjs $BK/$D-ai.png $S $W $N $E 18 "$SEEDS" 0 $BK/$D-final.png 2>&1 | tail -1 || exit 1
echo STAGE-B-END
