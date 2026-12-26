#!/bin/bash
# tools/st.sh -- a few stills side by side, quickly:  bash tools/st.sh out.png width t t t ...   (two processes; own prefix, so several can run at once)
cd "$(dirname "$0")/.."; out=$1; w=$2; shift 2; pf="s$$_"; export Q="${Q:-ss=1&samples=1}"; a=(); b=(); i=0; for t in "$@"; do if ((i++ % 2)); then b+=("$t"); else a+=("$t"); fi; done
PFX=$pf node tools/capture.js stills "${a[@]}" 2>&1 | grep -E "rror" & [ ${#b[@]} -gt 0 ] && PFX=$pf node tools/capture.js stills "${b[@]}" 2>&1 | grep -E "rror"; wait
python3 - "$out" "$w" "$pf" "$@" <<'PY'
import sys, os; from PIL import Image
o,w,pf,*ts=sys.argv[1:]; w=int(w); fs=[f"renders/stills/{pf}{float(t):06.2f}.png" for t in ts]; ims=[Image.open(f).convert("RGB") if os.path.exists(f) else Image.new("RGB",(1080,1920),(90,0,90)) for f in fs]; h=w*16//9; S=Image.new("RGB",((w+4)*len(ims),h))
for i,m in enumerate(ims): S.paste(m.resize((w,h),Image.LANCZOS),(i*(w+4),0))
S.save(o); [os.remove(f) for f in fs if os.path.exists(f)]
PY
