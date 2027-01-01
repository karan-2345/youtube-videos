"""Render this Short with the native Three.js capture path.

python3 -m tools.render_shots 4                # resume the queue
python3 -m tools.render_shots redo release     # refresh one shot
python3 -m tools.render_shots only rig return  # render just these
python3 -m tools.render_shots skip dive        # resume except for the dive

Each shot is one atomic file. The rasterizer already uses both available cores.
"""
import sys
from pathlib import Path

from tools import plate

FR = Path('renders/frames')


def main(*argv):
    args = list(argv)
    if args and args[0].isdigit():
        args.pop(0)
    if not args:
        return plate.main('render')
    how, *names = args
    known = [s for s, _, _ in plate.framecuts]
    if how not in {'only', 'redo', 'skip'} or not names or set(names) - set(known):
        raise SystemExit(__doc__ + '\nShot names: ' + ', '.join(known))
    if how == 'skip':
        names = [s for s in known if s not in names and not (FR / f'{s}.mp4').exists()]
    if names:
        plate.main('render', *names)


if __name__ == '__main__':
    main(*sys.argv[1:])
