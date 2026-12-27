set -eu
export OUT="${OUT:-/workspace/Tide}"
export LIB="${LIB:-/workspace/scratch/rooms}"
mkdir -p "$OUT"
for entry in 4:Alaya-school-dusk 3:Alaya-school-day 1:Alaya-day 2:Alaya-dusk; do
 frame=${entry%:*}
 shot=${entry#*:}
 if test "$frame" = 4; then export SAVE="$OUT/Alaya-wood-school.blend"; else unset SAVE; fi
 if test "$frame" -ge 3; then export RES=920 SPP=17; else export RES=814 SPP=14; fi
 FRAME="$frame" sh render.sh "Tide-$shot" Alaya-wood-school
 cp "$LIB/Tide-$shot.png" "$OUT/$shot.png"
done
