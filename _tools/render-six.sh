#!/bin/bash
# The six downtowns of the new size and rules, one after the other (each one 4K image-model call, about $0.24; the guide painter uses a fixed browser port so they cannot run side by side).
cd "$(dirname "$0")/.."
# wait for the Financial District render, which is running
until grep -q "DONE\|FAILED" /tmp/r-fidi.log 2>/dev/null; do sleep 5; done
r() { node _tools/render-hood.mjs "$@" > /tmp/r-$1.log 2>&1; tail -1 /tmp/r-$1.log; }
r us-ca-san-diego downtown hlaalu 32.7101 -117.17593 32.72132 -117.16258 "Downtown San Diego" "32.7150,-117.1755;32.7112,-117.1752" ""
r us-ca-los-angeles downtown velothi 34.04239 -118.25888 34.05361 -118.24532 "Downtown Los Angeles" "" ""
r us-fl-miami downtown argonian 25.76515 -80.20025 25.77638 -80.18778 "Downtown Miami" "" ""
r us-wa-seattle downtown telvanni 47.60392 -122.35028 47.61514 -122.33363 "Downtown Seattle" "47.6045,-122.3490;47.6140,-122.3490" ""
r us-ma-boston downtown imperial 42.3533 -71.0675 42.3645 -71.0527 "Downtown Boston" "" ""
r us-dc-washington downtown imperial 38.8905 -77.0400 38.9017 -77.0252 "Downtown Washington" "" ""
echo SIX DONE
