"""Build the Visual Curve thermoacoustic refrigerator Short.

From this folder run python3 build.py all for a fresh build. 'facts', 'tts',
'export', 'stills [seconds ...]', 'preview', 'render [shot names]', 'titles',
'sound', 'final' and 'verify' also work independently. Render without names
resumes missing shots. After any change of timing rerun 'all'.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT=Path(__file__).resolve().parent
os.chdir(ROOT)

def main(cmd='help',*args):
    if cmd=='help':
        print(__doc__);return
    if cmd in ('facts','all'):
        from config import facts
        text,ok=facts.report()
        Path('facts.md').write_text(text)
        print('facts.md:', 'ALL PASS' if ok else 'FAIL',flush=True)
        if not ok:raise SystemExit(1)
    if cmd in ('tts','all'):
        from tools import tts
        tts.build()
    if cmd in ('export','all','stills','preview','render'):
        from config import style
        from tools import export
        style.export_web()
        export.export()
        parent=Path('scenes/node_modules')
        if not parent.exists() and not parent.is_symlink():parent.symlink_to('web/node_modules',target_is_directory=True)
    if cmd in ('all','export','verify'):
        subprocess.run(['node','tools/cyclecheck.mjs'],check=True)
    if cmd in ('stills','preview','render','all'):
        from tools import plate
        if cmd=='all':
            plate.main('preview','6')
            plate.main('render',*[s[0] for s in plate.framecuts])
        else:
            plate.main(cmd,*args)
    if cmd in ('titles','all'):
        from tools import typelayer
        typelayer.build(('titles',),1)
    if cmd=='sound':
        from tools import assemble
        assemble.sound()
    if cmd in ('final','all'):
        from tools import assemble,cover
        assemble.assemble()
        cover.build()
    if cmd in ('verify','all'):
        subprocess.run([sys.executable,'tools/verify.py'],check=True)
        subprocess.run([sys.executable,'-m','tools.scan'],check=True)
        subprocess.run([sys.executable,'tools/colours.py','renders/scene.mp4'],check=True)
        subprocess.run([sys.executable,'tools/flash.py','renders/final/thermoacoustic_short.mp4'],check=True)
        subprocess.run([sys.executable,'tools/pops.py'],check=True)
        subprocess.run([sys.executable,'tools/glint.py','renders/scene.mp4'],check=True)
    if cmd not in ('facts','tts','export','stills','preview','render','titles','sound','final','all','verify'):
        raise SystemExit(__doc__)

if __name__=='__main__':main(*sys.argv[1:])
