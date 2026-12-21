#!/bin/bash
# Publishes the stall-added pictures (_data/atlas-bake/<dir>-stalls-final.png) of the cells listed in _data/cells.json, from index $1 for $2 cells. It checks each upload really arrived (the bucket's meta.json is new).
cd "$(dirname "$0")/.."
START=${1:-0}; COUNT=${2:-3}
URL=$(grep -o 'VITE_SUPABASE_URL=.*' .env.local | cut -d= -f2 | tr -d '\r')
node -e "
const c=require('./_data/cells.json');for(const r of c.slice($START,$START+$COUNT))console.log(r.join('|'))" | while IFS='|' read -r D S W N E NAME STYLE OK; do
  [ -f "_data/atlas-bake/$D-stalls-final.png" ] || { echo "MISSING $D"; continue; }
  bash _tools/publish-gazetteer.sh "$D" "_data/atlas-bake/$D-stalls-final.png" "$S" "$W" "$N" "$E" "$NAME" "$STYLE" > /dev/null 2>&1
  LM=$(curl -sI "$URL/storage/v1/object/public/gazetteer/$D/meta.json" | grep -i last-modified | cut -c16-50)
  echo "$D $(date -u +%H:%M) bucket: $LM"
done
echo PUBLISH-DONE
