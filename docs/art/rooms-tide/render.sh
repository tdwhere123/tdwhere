set -eu
export LIB="${LIB:-/workspace/scratch/rooms}"
export ORIG="${ORIG:-/workspace/scratch/light}"
export AUX="$1"
export SET="$2"
export OIDN="${OIDN:-/workspace/scratch/botany/v2/oidn-2.3.3.x86_64.linux/bin/oidnDenoise}"
blender -b -t 4 --python-exit-code 1 -P study.py >"$LIB/$1.log" 2>&1 || { tail -23 "$LIB/$1.log";exit 1; }
if test -z "${ONLY_SAVE:-}";then
 convert "$LIB/$1-raw.png" -depth 32 -define quantum:format=floating-point -endian LSB "$LIB/$1.pfm"
 blender -b -t 4 --python-exit-code 1 -P ../alaya-light/assist.py
 "$OIDN" --ldr "$LIB/$1.pfm" --srgb --alb "$LIB/${1}Albedo.pfm" --nrm "$LIB/${1}Normal.pfm" -o "$LIB/$1-clean.pfm" --threads 4 >"$LIB/$1-denoise.log"
 convert "$LIB/$1-clean.pfm" -depth 8 "$LIB/$1.png"
fi
tail -4 "$LIB/$1.log"
