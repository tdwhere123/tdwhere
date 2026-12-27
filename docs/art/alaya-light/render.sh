set -eu
export LIB="${LIB:-/workspace/scratch/light}"
export OUT="$LIB/$1-raw.png"
oidn="${OIDN:-/workspace/scratch/botany/v2/oidn-2.3.3.x86_64.linux/bin/oidnDenoise}"
blender -b -t 4 --python-exit-code 1 -P study.py >"$LIB/$1.log" 2>&1 || { tail -20 "$LIB/$1.log"; exit 1; }
if test -z "${SAVE:-}"; then
 convert "$OUT" -depth 32 -define quantum:format=floating-point -endian LSB "$LIB/$1.pfm"
 "$oidn" --ldr "$LIB/$1.pfm" --srgb -o "$LIB/$1-final.pfm" --threads 4 > "$LIB/$1-denoise.log"
 convert "$LIB/$1-final.pfm" -depth 8 "$LIB/$1.png"
fi
tail -4 "$LIB/$1.log"
