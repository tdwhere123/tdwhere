set -eu
export LIB="${LIB:-/workspace/scratch/light}"
export AUX="$1"
oidn="${OIDN:-/workspace/scratch/botany/v2/oidn-2.3.3.x86_64.linux/bin/oidnDenoise}"
blender -b -t 4 --python-exit-code 1 -P assist.py
"$oidn" --ldr "$LIB/$1.pfm" --srgb --alb "$LIB/${1}Albedo.pfm" --nrm "$LIB/${1}Normal.pfm" -o "$LIB/$1-clean.pfm" --threads 4 > "$LIB/$1-detail.log"
convert "$LIB/$1-clean.pfm" -depth 8 "$LIB/$1-clean.png"
