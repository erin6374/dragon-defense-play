#!/bin/bash
# From the evidence folder, pass the clean .29 path and the patched path.
set -eu
work=$(mktemp -d)
mkdir "$work/frames"
for name in a b;do
 mkdir "$work/$name"
 cp -r "$1/src" "$1/vendor" "$work/$name/"
 cp compare.mjs "$work/$name/"
 (cd "$work/$name";node compare.mjs "$name")
 shift
done
cp r.cpp video.py "$work/"
(cd "$work";g++ -O3 r.cpp -o render;python video.py)
cp "$work/DD04-FC15-Flight-Acceptance.mp4" ./
echo "Frame data in $work"
