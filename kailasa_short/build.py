"""Kailasa build entry point. Run from the directory containing this file."""
import argparse,subprocess,os,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
def main():
    os.chdir(ROOT)
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices='facts tts export stills proof preview render redo final check all'.split())
    parser.add_argument('extra',nargs='*')
    args=parser.parse_args()
    cmd=args.stage
    def module(*a):subprocess.run([sys.executable,'-m',*a],check=True)
    if cmd in ['facts','all']:
        from config import facts
        text,ok=facts.report()
        Path('facts.md').write_text(text)
        print('facts.md:', 'ALL PASS' if ok else 'FAIL')
        if not ok:raise SystemExit(1)
    if cmd in ['tts','all']:
        from tools.tts import build
        build()
    if cmd in ['export','all','stills','proof','preview','render','redo']:
        from config import style
        from tools.export import export
        style.export_web()
        export()
        module("tools.script")
        subprocess.run(['node','scenes/3d/Kailasa.js'],check=True)
    if cmd in ['stills','proof','preview','render','redo','all']:
        if cmd in ['preview','all']:module('tools.master')
        module('tools.render_shots','render' if cmd=='all' else cmd,*args.extra)
        if cmd=='preview':module('tools.review','preview')
        if cmd=='proof':module('tools.review','proof')
    if cmd in ['final','all']:
        module('tools.assemble',*(['--reuse'] if cmd=='all' else []))
        module('tools.cover')
    if cmd in ['check','all']:
        module('tools.scan','renders/final/kailasa_short.mp4')
        module('tools.review','final')
        module('tools.verify')
if __name__=='__main__':main()
