"""tools/refs.py -- frames of a finished video at the film's reference times (one or two a shot):  python3 tools/refs.py <video> <dir>"""
import subprocess, sys
from pathlib import Path
T = [0.0, 1.5, 2.9, 5.2, 6.9, 9.3, 12.2, 14.4, 16.4, 18.2, 19.7, 21.3, 23.6, 26.3, 29.4, 31.7, 32.6, 33.6, 35.4, 37.4, 39.6, 42.0, 43.1, 44.4, 46.9, 49.2, 52.4, 54.4, 56.2, 58.2, 60.2, 61.9, 63.4, 65.2, 66.6, 67.8, 69.4, 71.6]
if __name__ == "__main__":
    out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    ps = [subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", sys.argv[1], "-frames:v", "1", str(out / f"t{t:06.2f}.png")]) for t in T]
    [p.wait() for p in ps]; print(len(T), "frames ->", out)
