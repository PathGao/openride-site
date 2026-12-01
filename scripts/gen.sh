#!/usr/bin/env bash
# Regenerate site/gen/ from an openride checkout. Everything in site/gen/ comes from here; nothing there is edited by hand.
#   OPENRIDE=../openride-wt/integrate scripts/gen.sh          (default OPENRIDE: ../openride)
# Needs the openride toolchain (.toolchain/env.sh): KiCad 9 (kicad-cli + its Python), InteractiveHtmlBom, Emscripten,
# cmake + ninja, node. Steps can be skipped: SKIP="wasm board" scripts/gen.sh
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

echo "== enclosures (2.8 and 3.5 inch)"
rm -f "$OUT/device.glb"
for s in 28 35; do cp "$OPENRIDE/hardware/enclosure/out/$s/assembly.glb" "$OUT/device-$s.glb"; done

echo "== firmware screenshots"
rm -rf "$OUT/screens"
mkdir -p "$OUT/screens/240x320" "$OUT/screens/320x480"
cp "$OPENRIDE"/firmware/sim/screenshots/*.png "$OUT/screens/240x320/"
cp "$OPENRIDE"/firmware/sim/screenshots/320x480/*.png "$OUT/screens/320x480/"

if ! skip board; then
  echo "== mainboard 3D and interactive BOM"
  kicad-cli pcb export glb -f -o "$(w "$OUT/mainboard.glb")" --include-silkscreen --include-soldermask \
    "$(w "$OPENRIDE/hardware/mainboard/mainboard.kicad_pcb")" | tail -1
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

echo "== Android app screenshots (openride android/screenshots, docs/ANDROID.md)"
rm -rf "$OUT/app"
mkdir -p "$OUT/app"
# settings-disconnected.png is left out: at 66872f1 it is a blank frame taken before the page drew
for f in settings-light settings-light-2 settings-dark record-light; do cp "$OPENRIDE/android/screenshots/$f.png" "$OUT/app/"; done

echo "== manifest"
node "$SITE/scripts/manifest.mjs" "$OPENRIDE" "$OUT"
echo "done: $OUT"
