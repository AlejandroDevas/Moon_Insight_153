#!/usr/bin/env bash
# Builds the images of the start screen (public/inicio) in two sizes, from the full-size originals: moon, moon_normal,
# capa_color, capa_normal, polo_sur_color and polo_sur_normal (.jpg). The originals are in the history of the repository
# (web/public/inicio, before the light images were added). Usage: scripts/build-moon-images.sh <folder of the originals>
#
# A normal map keeps the slope of the ground in its colours. WebP stores colour at half the resolution, which flattened
# the relief of the two general maps by 8 to 15 %, so those stay JPEG with full colour resolution (4:4:4).
set -euo pipefail
from=$1
to=$(cd "$(dirname "$0")/../public/inicio" && pwd)
scaler=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp

webp() { ffmpeg -v error -y -i "$from/$1.jpg" -vf "scale=$2:flags=$scaler,format=bgra" -c:v libwebp -compression_level 6 -quality "$3" "$to/$1$4.webp"; }
jpeg() { ffmpeg -v error -y -i "$from/$1.jpg" -vf "scale=$2:flags=$scaler,format=yuvj444p" -c:v mjpeg -huffman optimal -q:v "$3" "$to/$1$4.jpg"; }

webp moon 4096:2048 82 ''
webp capa_color 4096:4096 80 ''
webp polo_sur_color 2048:2048 82 ''
webp polo_sur_normal 4096:4096 84 ''
jpeg moon_normal 2048:1024 5 ''
jpeg capa_normal 2048:2048 5 ''

# the small set uses the same moon_normal: at half the size the relief of the globe looks blurred on a phone
webp moon 2048:1024 82 -small
webp capa_color 2048:2048 80 -small
webp polo_sur_color 1024:1024 82 -small
webp polo_sur_normal 2048:2048 84 -small
jpeg capa_normal 1024:1024 5 -small
