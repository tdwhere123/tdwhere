set -eu
export LIB=${LIB:-/workspace/scratch/blue}
mkdir -p "$LIB" assets
blender -b -t 4 --python-exit-code 1 -P voile.py >"$LIB/voile.log" 2>&1 || { tail -30 "$LIB/voile.log";exit 1; }
for k in blue sun; do
 convert "$LIB/$k.png" -depth 32 -define quantum:format=floating-point -endian LSB "$LIB/$k.pfm"
 "${OIDN:-/workspace/scratch/botany/v2/oidn-2.3.3.x86_64.linux/bin/oidnDenoise}" --ldr "$LIB/$k.pfm" --srgb -o "$LIB/$k-clean.pfm" --threads 4 >"$LIB/$k.log"
 convert "$LIB/$k-clean.pfm" -quality 96 "assets/$k.webp"
done
