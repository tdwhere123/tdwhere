set -eu
export LIB="${LIB:-/workspace/scratch/rooms}"
export OUT="${OUT:-/workspace/Tide}"
mkdir -p "$OUT" "$LIB"
export PAINT=1
for i in 0 1 2 3 4; do convert "$LIB/pond$i.png" -quality 92 "$LIB/pond$i.webp"; done
SAVE="$OUT/Exodus-painted.blend" MASK=1 RES=1280 SPP=30 sh render.sh cabin Exodus
convert "$LIB/cabin.png" \( "$LIB/cabin-raw.png" -alpha extract \) -compose CopyOpacity -composite "$LIB/car.png"
