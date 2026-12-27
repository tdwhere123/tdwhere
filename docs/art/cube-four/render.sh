set -eu
export LIB="${LIB:-/workspace/scratch/four}"
mkdir -p "$LIB" assets
for k in sentC benchC sentL sentR benchL benchR;do
 case "$k" in *C) export RES=1152 SPP=12;; *) export RES=896 SPP=8;; esac
 sh raw.sh "$k"
 convert "$LIB/$k.png" -quality 95 "assets/$k.webp"
done
blender -b -t 4 --python-exit-code 1 -P forest.py
convert "$LIB/forest.png" -blur 0x3.2 -quality 91 assets/forest.webp
