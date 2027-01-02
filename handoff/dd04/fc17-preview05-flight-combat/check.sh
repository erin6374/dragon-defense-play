#!/bin/sh
fail=0
for t in *test*.mjs dd04-match.mjs dd04-flight-acceptance-cadence.mjs;do
 if node "$t";then echo PASS "$t";else echo FAIL "$t";fail=1;fi
done
exit $fail
