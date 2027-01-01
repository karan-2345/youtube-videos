"""Preview at the native scene's lighting and scale.

python3 tools/quickview.py 6
python3 tools/quickview.py sheet 34 41 16
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import plate

if __name__ == '__main__':
    if sys.argv[1:2] == ['sheet']:
        t0, t1 = map(float, sys.argv[2:4])
        count = int(sys.argv[4]) if len(sys.argv) > 4 else 24
        out = ROOT / 'renders/preview'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(t0), '-t', str(t1 - t0),
                        '-i', str(out / 'quick.mp4'), '-vf',
                        f'fps={count / (t1 - t0)},scale=200:-1,tile={(count + 1) // 2}x2',
                        '-frames:v', '1', str(out / 'sheet.png')], check=True)
    else:
        plate.main('preview', *(sys.argv[1:] or ['6']))
