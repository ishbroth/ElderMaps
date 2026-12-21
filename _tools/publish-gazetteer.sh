#!/bin/bash
# Cuts a finished Gazetteer painting into tiles and puts the folder in the bucket (removing the old one first: the bucket will not overwrite), then puts its walking-paths file back.
#   bash _tools/publish-gazetteer.sh <dir> <final.png> <south> <west> <north> <east> "<name>" <style>
# Run it as a plain command (the storage tool refuses to run from a program started in the background).
cd "$(dirname "$0")/.."
D="$1"; F="$2"; S="$3"; W="$4"; N="$5"; E="$6"; NAME="$7"; STYLE="$8"
BK=_data/atlas-bake; REF=spzkqfjdbzdbjemolhlx
rm -rf "$BK/tiles-$D"
node _tools/atlas-tiles.mjs "$F" "$S" "$W" "$N" "$E" 18 "$BK/tiles-$D" 15 2>&1 | tail -1 || exit 1
node -e "const fs=require('fs');const f='$BK/tiles-$D/meta.json';const m=JSON.parse(fs.readFileSync(f,'utf8'));m.name='$NAME';m.look='$STYLE';m.plottedBy='the ElderMaps Cartographers';fs.writeFileSync(f,JSON.stringify(m))" || exit 1
npx --yes supabase storage rm --remote=$REF --yes --experimental -r "ss:///gazetteer/$D" 2>&1 | tail -1 | cut -c1-70
npx --yes supabase storage cp --remote=$REF --yes --experimental -r -j 8 "$BK/tiles-$D" "ss:///gazetteer/$D" 2>&1 | tail -1 | cut -c1-70
[ -f "_data/folk/$D.json" ] && npx --yes supabase storage cp --remote=$REF --yes --experimental "_data/folk/$D.json" "ss:///gazetteer/$D/folk.json" 2>&1 | tail -1 | cut -c1-70
echo "PUBLISHED $D"
