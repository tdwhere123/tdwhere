set -eu
export OUT="${OUT:-/workspace/Tide}"
export LIB="${LIB:-/workspace/scratch/rooms}"
mkdir -p "$OUT"
SAVE="$OUT/Exodus-fjord.blend" RES=1100 SPP=24 sh render.sh Tide-Exodus Exodus
cp "$LIB/Tide-Exodus.png" "$OUT/Exodus-fjord.png"
DETAIL=1 RES=960 SPP=24 sh render.sh Tide-exodus-detail Exodus
cp "$LIB/Tide-exodus-detail.png" "$OUT/exodus-detail.png"
