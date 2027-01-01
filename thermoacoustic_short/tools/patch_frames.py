"""Refresh flawed frames using the same camera and materials as the full capture.

python3 -m tools.patch_frames absorb:12,35-43 net:92

Frames are zero-based within a shot. Render the affected shots from source to
keep each part at the original encoding quality. No unrelated shots change.
"""
import sys
from tools import plate


def main(*requests):
    if not requests:
        raise SystemExit(__doc__)
    sizes = {s: b-a for s,a,b in plate.framecuts}
    selected = set()
    for request in requests:
        name, ranges = request.split(':')
        if name.endswith('_0'):
            name = name[:-2]
        if name not in sizes:
            raise SystemExit(f'Unknown shot {name}')
        for interval in ranges.split(','):
            start, _, end = interval.partition('-')
            if not 0 <= int(start) <= int(end or start) < sizes[name]:
                raise SystemExit(f'Invalid frame range {request}')
        selected.add(name)
    plate.main('render', *selected)


if __name__ == '__main__':
    main(*sys.argv[1:])
