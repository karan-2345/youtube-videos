#!/bin/bash
# tools/errs.sh   shader errors and missing anchors, at the middle of every shot, four browsers at once
python3 - <<'P' > /tmp/mids.txt
import json; d=json.load(open('renders/cache/scene.json')); c=d['shots']['cuts']; e=[x[1] for x in c[1:]]+[d['duration']]
print('\n'.join(f"{a[0]} {(a[1]+b)/2:.2f}" for a,b in zip(c,e)))
P
xargs -P 4 -L 1 bash -c 'r=$(Q="ss=0.3&mb=1" node tools/capture.js eval $1 "shaderErrors()" 2>&1 | grep -v ReadPixels | tail -4 | tr "\n" " "); echo "$0 $1 $r"' < /tmp/mids.txt
