#!/bin/bash
# Downtown New York City (Imperial), Midtown Manhattan (Orcish), Downtown Los Angeles (Velothi): paint, trim, tile, upload.
cd "$(dirname "$0")/.."
export BG='#86bfcb'
BK=_data/atlas-bake
ref=spzkqfjdbzdbjemolhlx

finish() { # name style south west north east guide shore-seeds metro
  name=$1; style=$2; S=$3; W=$4; N=$5; E=$6; guide=$7; seeds=$8
  echo "=== $name ($style)"
  TAG=$name node _tools/atlas-ai.mjs $BK/$guide.png $BK/$name-ai.png $style 22 || { echo "AI FAILED $name"; return 1; }
  if [ -n "$seeds" ]; then
    cp $BK/${10}.png.coast.json $BK/$name-ai.png.coast.json 2>/dev/null
    node _tools/atlas-shore.mjs $BK/$name-ai.png $S $W $N $E 17 "$seeds" 0 $BK/$name-final.png || { echo "SHORE FAILED $name"; return 1; }
  else
    cp $BK/$name-ai.png $BK/$name-final.png
  fi
  node _tools/atlas-tiles.mjs $BK/$name-final.png $S $W $N $E 17 $BK/tiles-$name 14 | tail -1
  node -e "
const fs=require('fs');const f='$BK/tiles-$name/meta.json';const m=JSON.parse(fs.readFileSync(f));m.name='$9';m.look='$style';m.plottedBy='the ElderMaps Cartographers';fs.writeFileSync(f,JSON.stringify(m))"
  npx --yes supabase storage cp --remote=$ref --yes --experimental -r -j 8 $BK/tiles-$name ss:///gazetteer/$name 2>&1 | tail -1 | cut -c1-80
  echo "DONE $name"
}

finish us-ny-new-york-city-downtown imperial 40.70035 -74.02434 40.72819 -73.9876 ny-guide-shore "40.7150,-74.0225;40.7060,-73.9955" "Downtown New York City" ny-guide
finish us-ny-new-york-city-midtown orcish 40.7441 -74.0034 40.77195 -73.9667 nm-guide-shore "40.7650,-74.0031" "Midtown Manhattan" nm-guide
finish us-ca-los-angeles-downtown velothi 34.03831 -118.26049 34.06615 -118.22687 la-guide "" "Downtown Los Angeles"
echo ALL DONE
