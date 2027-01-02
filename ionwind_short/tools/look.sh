#!/bin/bash
# tools/look.sh -- stills at the given times, in 4 processes, laid out on one sheet with the caption band drawn on:
#   Q="ss=1&samples=1" bash tools/look.sh out.png 0.5 2.3 ...
cd "$(dirname "$0")/.."; for f in scenes/3d/*.js scenes/3d/lib/*.js scenes/3d/sets/*.js scenes/web/runtime.js; do [ -e "$f" ] || continue; node --input-type=module --check < "$f" || { echo "syntax: $f"; exit 1; }; done; out=$1; shift; n=${N:-4}; for ((i = 0; i < n; i++)); do ts=(); k=0; for t in "$@"; do [ $((k % n)) -eq $i ] && ts+=("$t"); k=$((k+1)); done
[ ${#ts[@]} -gt 0 ] && (node tools/capture.js stills "${ts[@]}" 2>&1 | grep -v -E "renderer:|renders/stills") & done; wait
python3 - "$out" "$@" <<'PY'
import sys, os; from PIL import Image, ImageDraw
ts=[float(x) for x in sys.argv[2:]]; c=min(len(ts), int(os.environ.get('COLS', 6))); w=int(os.environ.get('TW', 330)); h=w*16//9; r=(len(ts)+c-1)//c; o=Image.new('RGB',(c*(w+4), r*(h+4)),'white')
for i,t in enumerate(ts):
    im=Image.open(f'renders/stills/t{t:06.2f}.png').convert('RGB').resize((w,h), Image.LANCZOS); d=ImageDraw.Draw(im); k=w/1080
    if os.environ.get('BAND','1')=='1': d.rectangle([90*k,1330*k,990*k,1470*k], outline='white')
    d.rectangle([0,0,62,14], fill='black'); d.text((3,2), f'{t:.2f}', fill='white'); o.paste(im, ((i%c)*(w+4), (i//c)*(h+4)))
o.save(sys.argv[1])
PY
