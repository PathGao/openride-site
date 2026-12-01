#!/usr/bin/env bash
# Regenerate site/gen/ from an openride checkout. Everything in site/gen/ comes from here; nothing there is edited by hand.
#   OPENRIDE=../openride-wt/integrate scripts/gen.sh          (default OPENRIDE: ../openride)
# Needs the openride toolchain (.toolchain/env.sh): KiCad 9 (kicad-cli + its Python), InteractiveHtmlBom, Emscripten,
# clang + cmake + ninja (simulator), node, Chrome or Edge (render). Steps can be skipped: SKIP="wasm board" scripts/gen.sh
# Sources other than the checkout: ENCLOSURE=<dir with 28/assembly.glb and 35/assembly.glb>, APP_SHOTS=<dir of App PNGs>.
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
OPENRIDE="$(cd "${OPENRIDE:-$SITE/../openride}" && pwd)"
TC="${OPENRIDE_TOOLCHAIN:-$(cd "$SITE/../openride/.toolchain" && pwd)}"
# shellcheck disable=SC1091
. "$TC/env.sh"
OUT="$SITE/site/gen"
BUILD="$SITE/build"
SKIP=" ${SKIP:-} "
mkdir -p "$OUT" "$BUILD"
skip() { [[ "$SKIP" == *" $1 "* ]]; }
w() { cygpath -w "$1" 2>/dev/null || echo "$1"; }

echo "== light animations"
cp "$OPENRIDE/docs/design/light-animations.json" "$OUT/light-animations.json"

# The enclosure GLBs are build outputs, not in the openride repository: built here from the checkout's CadQuery
# source when missing, or taken from ENCLOSURE=<dir with 28/assembly.glb and 35/assembly.glb> (e.g. the assets of a
# hw-v* release of PathGao/openride, put in that layout).
ENCLOSURE="${ENCLOSURE:-$OPENRIDE/hardware/enclosure/out}"
glbs() { [ -s "$ENCLOSURE/28/assembly.glb" ] && [ -s "$ENCLOSURE/35/assembly.glb" ]; }
if ! glbs && [ "$ENCLOSURE" = "$OPENRIDE/hardware/enclosure/out" ]; then
  echo "== enclosures: no GLB in $ENCLOSURE, building them (bash hardware/enclosure/build.sh, a few minutes)"
  bash "$OPENRIDE/hardware/enclosure/build.sh" > "$BUILD/enclosure.log" 2>&1 || { tail -30 "$BUILD/enclosure.log"; exit 1; }
fi
if ! glbs; then
  echo "error: $ENCLOSURE/28/assembly.glb or $ENCLOSURE/35/assembly.glb is missing." >&2
  echo "  Build them in the openride checkout with  bash hardware/enclosure/build.sh,  or download a hw-v* release's" >&2
  echo "  enclosure GLBs (gh release download <tag> -R PathGao/openride) into <dir>/28/ and <dir>/35/ as assembly.glb" >&2
  echo "  and run with ENCLOSURE=<dir>." >&2
  exit 1
fi
echo "== enclosures (2.8 and 3.5 inch) from $ENCLOSURE"
for s in 28 35; do cp "$ENCLOSURE/$s/assembly.glb" "$OUT/device-$s.glb"; done

# The simulator built from this checkout writes the screenshots into build/, so the page never shows pictures older
# than the firmware it runs. SKIP=shots copies the ones committed in openride instead.
SHOTS="$OPENRIDE/firmware/sim/screenshots"
if ! skip shots; then
  echo "== firmware screenshots (simulator)"
  cmake -S "$OPENRIDE/firmware/sim" -B "$BUILD/sim" -G Ninja -DCMAKE_C_COMPILER=clang -DCMAKE_BUILD_TYPE=Release > "$BUILD/sim-configure.log"
  cmake --build "$BUILD/sim" --target openride_sim > "$BUILD/sim-build.log" 2>&1 || { tail -30 "$BUILD/sim-build.log"; exit 1; }
  SHOTS="$BUILD/shots"
  rm -rf "$SHOTS"; mkdir -p "$SHOTS/320x480"
  sim() { "$BUILD/sim/openride_sim" "$@" > /dev/null; }
  for size in 240x320 320x480; do
    d="$SHOTS"; [ "$size" = 320x480 ] && d="$SHOTS/320x480"
    sim --size "$size" --shots "$d"
    sim --size "$size" --replay "$OPENRIDE/firmware/sim/replay/synthetic" --headless --shots "$d"
    sim --size "$size" --replay "$OPENRIDE/firmware/sim/replay/tunnel" --headless --tunnel --shots "$d"
  done
fi
echo "== firmware screenshots from $SHOTS"
rm -rf "$OUT/screens"
mkdir -p "$OUT/screens/240x320" "$OUT/screens/320x480"
cp "$SHOTS"/*.png "$OUT/screens/240x320/"
cp "$SHOTS"/320x480/*.png "$OUT/screens/320x480/"

if ! skip board; then
  echo "== boards 3D (mainboard, screen adapters, dev kit bridge) and the mainboard's interactive BOM"
  for pcb in mainboard/mainboard adapter/a28/a28 adapter/a35/a35 devkit-bridge/devkit-bridge; do
    [ -f "$OPENRIDE/hardware/$pcb.kicad_pcb" ] || continue
    kicad-cli pcb export glb -f -o "$(w "$OUT/$(basename "$pcb").glb")" --include-silkscreen --include-soldermask \
      "$(w "$OPENRIDE/hardware/$pcb.kicad_pcb")" | tail -1
  done
  "$TC/kicad/bin/python.exe" "$(w "$IBOM_DIR/InteractiveHtmlBom/generate_interactive_bom.py")" --no-browser \
    --dest-dir "$(w "$OUT")" --name-format ibom --dark-mode \
    "$(w "$OPENRIDE/hardware/mainboard/mainboard.kicad_pcb")" 2>&1 | grep -E "Created|ERROR" || true
  test -s "$OUT/ibom.html"
fi

if ! skip wasm; then
  echo "== firmware UI + core as WebAssembly"
  cmake -S "$SITE/wasm" -B "$BUILD/wasm" -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_TOOLCHAIN_FILE="$EMSDK/upstream/emscripten/cmake/Modules/Platform/Emscripten.cmake" \
    -DOPENRIDE="$OPENRIDE" -DSIFLI_SDK="$TC/sifli/SiFli-SDK" -DMAP_FILE="$TC/maps/macau.map" > "$BUILD/wasm-configure.log"
  cmake --build "$BUILD/wasm" > "$BUILD/wasm-build.log" 2>&1 || { tail -30 "$BUILD/wasm-build.log"; exit 1; }
  cp "$BUILD/wasm/fw.js" "$BUILD/wasm/fw.wasm" "$BUILD/wasm/fw.data" "$OUT/"
fi

APP_SHOTS="${APP_SHOTS:-$OPENRIDE/android/screenshots}"
echo "== Android app screenshots from $APP_SHOTS (docs/ANDROID.md)"
rm -rf "$OUT/app"
mkdir -p "$OUT/app"
# The screens the page shows, each in the light and the dark theme (the App's numbered screenshots). A folder with
# none of them (the older naming) is copied whole, except settings-disconnected.png, a blank frame at 66872f1.
APP_PICK="01-home 08-routes-ready 04-home-navigating 11-ride-detail 16-offline-maps 18-settings"
for n in $APP_PICK; do for t in light dark; do [ -f "$APP_SHOTS/$n-$t.png" ] && cp "$APP_SHOTS/$n-$t.png" "$OUT/app/"; done; done
if [ -z "$(ls -A "$OUT/app")" ]; then
  for f in "$APP_SHOTS"/*.png; do [ "$(basename "$f")" = settings-disconnected.png ] || cp "$f" "$OUT/app/"; done
fi
# 1080 px wide phone shots, shown about 230 px wide: 480 px webp (2x) when ffmpeg is there, the PNGs otherwise
if command -v ffmpeg > /dev/null; then
  for f in "$OUT"/app/*.png; do
    ffmpeg -loglevel error -y -i "$f" -vf scale=480:-2 -c:v libwebp -quality 85 "${f%.png}.webp" && rm "$f"
  done
fi

echo "== manifest"
node "$SITE/scripts/manifest.mjs" "$OPENRIDE" "$OUT"

if ! skip render; then
  echo "== device pictures (every view of the device on the page, from the enclosure GLBs, 2x)"
  node "$SITE/scripts/render.mjs" "$SITE"
fi
echo "done: $OUT"
