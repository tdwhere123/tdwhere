set -eu
lib=${LIGHT:-/workspace/scratch/light}
rooms=${ROOMS:-/workspace/scratch/rooms}
mkdir -p assets
tiny(){ convert "$1" -resize "${3:-768}x" -quality 87 "assets/$2.webp"; }
for k in SchoolChair_01 binder_notebook tea_set_01 vintage_suitcase_01 vintage_suitcase_02; do
 p=$k
 case $k in vintage*)p=vintage_suitcase;;esac
 tiny "$rooms/$p/textures/${k}_diff_2k.jpg" "$k" 640
done
for k in chinese_armchair chinese_console_table pachira_aquatica_01_bark; do
 p=$k; if test "$k" = pachira_aquatica_01_bark; then p=pachira_aquatica_01; fi
 tiny "$lib/$p/textures/${k}_diff_2k.jpg" "$k"
done
for k in pachira_aquatica_01_leaves fern_02; do
 p=$k; if test "$k" = pachira_aquatica_01_leaves; then p=pachira_aquatica_01; fi
 convert "$lib/$p/textures/${k}_diff_2k.jpg" "$lib/$p/alpha.png" -compose copyopacity -composite -resize 960x -quality 87 "assets/$k.webp"
done
tiny "$lib/wood_table_worn/Diffuse.jpg" wood 1024
tiny "$lib/wood/Wood092_2K-JPG_Color.jpg" ash
tiny "$lib/painted_plaster_wall/Diffuse.jpg" wall
convert "$lib/epping_forest_01/garden.hdr" -resize 3200x -colorspace sRGB -blur 0x1.4 -quality 90 assets/forest.webp
for i in 0 1 2 3 4; do cp "$rooms/pond$i.webp" assets; done
cp ../../../src/assets/ground/home-painted.webp assets/sea.webp
