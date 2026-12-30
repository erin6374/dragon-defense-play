#!/bin/sh
set -eu
for t in dd04*test.mjs dd04-match.mjs dd04-flight-acceptance-cadence.mjs fc13-evaluation-and-flight-test.mjs; do
 echo "RUN $t"
 node "$t"
 echo "PASS $t"
done
