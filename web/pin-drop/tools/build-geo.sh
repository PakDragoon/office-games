#!/bin/sh
# Builds Pin Drop's map data from Natural Earth (public domain). A dev tool; not served.
#   tools/world.json        every country, 1:50m, simplified: the input for render-texture.cjs (geo/earth.jpg)
#   geo/pakistan-lines.json crisp lines drawn over the texture in Pakistan mode: Pakistan's outline ("pak"),
#                           its provincial borders ("prov"; former FATA is part of Khyber Pakhtunkhwa) and the
#                           borders of its neighbours ("border"), all 1:10m
# No names or labels are kept, so the map gives nothing away.
# Usage: web/pin-drop/tools/build-geo.sh <dir with the Natural Earth GeoJSON files>, then render-texture.cjs
set -e
SRC=${1:-.}
TOOLS=$(cd "$(dirname "$0")" && pwd)
OUT=$TOOLS/../geo
TMP=$(mktemp -d)
mkdir -p "$OUT"
MS="npx -y mapshaper@0.6.121"
$MS "$SRC/ne_50m_admin_0_countries.geojson" -filter-fields ADM0_A3 -rename-fields id=ADM0_A3 \
  -simplify interval=12000 keep-shapes -filter-islands min-area=800km2 -filter '!this.isNull' \
  -o "$TOOLS/world.json" format=geojson precision=0.01
# Pakistan's outline
$MS "$SRC/ne_10m_admin_0_countries.geojson" -filter 'ADM0_A3=="PAK"' -filter-fields \
  -simplify interval=600 -filter-islands min-area=20km2 -lines -each 'k="pak"' -explode \
  -o "$TMP/pak.json" format=geojson precision=0.004
# Borders between the neighbours (inside a box around Pakistan), without Pakistan's own (drawn above)
$MS "$SRC/ne_10m_admin_0_countries.geojson" \
  -filter '["IND","AFG","IRN","CHN","TJK","TKM","OMN","NPL","UZB","KGZ"].includes(ADM0_A3)' \
  -clip bbox=56,18,84,42 -simplify interval=1500 -innerlines -each 'k="border"' -explode \
  -o "$TMP/border.json" format=geojson precision=0.005
$MS "$SRC/ne_10m_admin_1_states_provinces.geojson" -filter 'adm0_a3=="PAK"' \
  -each 'prov = name=="F.A.T.A." ? "K.P." : name' -dissolve prov -simplify interval=600 -innerlines -each 'k="prov"' -explode \
  -o "$TMP/prov.json" format=geojson precision=0.004
$MS -i "$TMP/pak.json" "$TMP/border.json" "$TMP/prov.json" combine-files -merge-layers force -filter-fields k \
  -o "$OUT/pakistan-lines.json" format=geojson geojson-type=FeatureCollection
rm -r "$TMP"
