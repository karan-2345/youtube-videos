"""Export the recorded text and the checked source ledger to one readable document."""
from config.narration import BEATS
from config.facts import report
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'renders/cache/timings.json').read_text())
doc=['# The Deeper They Dug, the Taller This Temple Got','Visual Curve  ·  Kailasa Temple  ·  Ellora, India','## Narration']
for k,text in BEATS:
    t=data['beats'][k]['start']
    doc.append(f'**00∶{t:05.2f}**  {text}')
doc.extend(['---',report()[0].replace('# Kailasa at Ellora','## Source review')])
(root/'renders/final/script-and-sources.md').write_text('\n\n'.join(doc))
