set -eu
export LIB="${LIB:-/workspace/scratch/cube/light}"
mkdir -p "$LIB"
for sample in carL carR homeR homeL homeC dayC dayR dayL;do
 test ! -f "$LIB/$sample.png" || continue
 case $sample in
 *C) RES=960 SPP=7 sh raw.sh "$sample" ;;
 *) RES=768 SPP=6 sh raw.sh "$sample" ;;
 esac
 convert "$LIB/$sample.png" -quality 93 assets/$sample.webp
done
rooms=${ROOMS:-/workspace/scratch/rooms}
convert "$rooms/cabin.png" -quality 95 assets/carC.webp
blender -b -t 4 --python-exit-code 1 -P garden.py >"$LIB/garden.log"
for k in dusk day; do
 convert "$LIB/${k}Garden.png" -blur 0x1.45 -quality 90 "assets/${k}Garden.webp"
done
