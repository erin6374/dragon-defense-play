#!/bin/sh
set -eu
for t in *test*.mjs dd04-match.mjs dd04-flight-acceptance-cadence.mjs; do
 echo "RUN $t"
 node "$t"
 echo "PASS $t"
done
