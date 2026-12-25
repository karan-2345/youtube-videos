#!/bin/bash
# tools/shots.sh out.png scale prefix t...   stills of several times in 4 browsers at once, laid on one sheet (BAND=1 draws the caption band)
out=$1; sc=$2; pf=$3; shift 3; rm -f renders/test/$pf[0-9][0-9][0-9].[0-9][0-9].png; n=$#; k=$(( (n+3)/4 )); a=("$@")
for i in 0 1 2 3; do s=("${a[@]:$((i*k)):$k}"); [ ${#s[@]} -gt 0 ] && STILLS=renders/test PFX=$pf Q="${Q:-ss=0.8&mb=1}" node tools/capture.js stills "${s[@]}" 2>&1 | grep -v "ReadPixels\|renderer:\|renders/" & done; wait
python3 tools/look.py $out $sc renders/test/$pf[0-9][0-9][0-9].[0-9][0-9].png
