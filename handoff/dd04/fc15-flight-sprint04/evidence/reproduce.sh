#!/bin/bash
# Run inside evidence with an extracted, patched review directory as argument.
# Requires Node 24, g++, Python with Pillow and NumPy, DejaVu Sans and FFmpeg.
set -eu
work=$(mktemp -d)
cp -r "$1" "$work/game"
cp export.mjs "$work/game/"
cp r.cpp video.py "$work/"
mkdir "$work/frames"
(cd "$work/game" && node export.mjs)
(cd "$work" && g++ -O3 r.cpp -o render && python video.py)
echo "Generated video and intermediate files in $work"
