"""
tools/assemble.py -- the final Short: rendered picture + lettering + voice + SFX + music, mastered.

Writes renders/final/
  harmonic_drive_short.mp4          captions and titles laid over the picture (renders/type, made by tools/typelayer.py)
  harmonic_drive_short_clean.mp4    titles, no captions
  harmonic_drive_short_silent.mp4   no captions, no audio
  captions/harmonic_drive_short.srt sentence cards for the upload
  stems/voice.wav, sfx.wav, music.wav, master.wav (48 kHz 24-bit, sample-aligned with the video)
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import textwrap
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from config import style  # noqa: E402
from tools import music, sfx  # noqa: E402
from tools.export import spoken  # noqa: E402

FINAL = ROOT / "renders" / "final"
NAME = "harmonic_drive_short"
STEMS = FINAL / "stems"
TYPE = ROOT / "renders" / "type"
SR = style.AUDIO["sample_rate"]


# ---------------------------------------------------------------- captions
def _ts(t, sep=","):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def write_captions(timing: dict) -> Path:
    caps = FINAL / "captions"
    caps.mkdir(parents=True, exist_ok=True)
    # SRT: sentence cards of up to 2 x 42 characters, timed by spoken share
    srt, i = [], 1
    for beat in timing["beats"].values():
        for sen in beat["sentences"]:
            chunks, cur = [], ""
            for clause in re.split(r"(?<=,)\s+", sen["text"]):
                trial = f"{cur} {clause}".strip()
                if len(textwrap.wrap(trial, 42)) <= 2:
                    cur = trial
                else:
                    if cur:
                        chunks.append(cur)
                    cur = clause
            chunks.append(cur)
            k, W = 0, sen["words"]                                       # the exact times of each card's first and last word
            for c in chunks:
                m = len(c.split())
                srt.append(f"{i}\n{_ts(W[k][1])} --> {_ts(W[min(k + m, len(W)) - 1][2] + 0.05)}\n" + "\n".join(textwrap.wrap(c, 42)) + "\n")
                i += 1
                k += m
            assert k == len(W), (k, len(W), sen["text"])
    srt_path = caps / f"{NAME}.srt"
    srt_path.write_text("\n".join(srt), encoding="utf-8")

    return srt_path


def lufs(x: np.ndarray, path: Path) -> float:
    sf.write(path, x, SR, subtype="FLOAT")
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
                         capture_output=True, text=True)
    path.unlink()
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", out.stderr)[-1])


def duck(music_st: np.ndarray, voice: np.ndarray, depth_db=6.0, attack=0.04, release=0.7) -> np.ndarray:
    """Sidechain: the music dips by up to depth_db while the voice speaks (smoothed envelope)."""
    win = int(0.02 * SR)
    env = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, mode="same"))
    on = (env > 0.01).astype(np.float64)
    g = np.empty_like(on)
    a, r = np.exp(-1 / (attack * SR)), np.exp(-1 / (release * SR))
    s = 0.0
    for v in on[-4 * SR:]:                         # start where the end leaves off: the film loops, so its ducking has to as well
        s = a * s + (1 - a) * v if v > s else r * s + (1 - r) * v
    for i, v in enumerate(on):                     # one-pole follower, faster up than down
        s = a * s + (1 - a) * v if v > s else r * s + (1 - r) * v
        g[i] = s
    gain = 10 ** (-depth_db * g / 20)
    return music_st * gain[:, None]


def narration_level(x, timing):
    """Tame hard sentence attacks and bright consonants, without raising gaps."""
    from scipy.ndimage import uniform_filter1d
    from scipy.signal import butter, sosfiltfilt

    def smooth(y, seconds):
        return uniform_filter1d(y, size=round(SR*seconds), mode="nearest")

    def envelope(y, seconds):
        return 10*np.log10(np.maximum(smooth(y**2, seconds), 1e-10))

    x = sosfiltfilt(butter(2, 65, fs=SR, btype="highpass", output="sos"), x)
    # Only loud sibilants cross the threshold. Preserve quiet consonants.
    top = sosfiltfilt(butter(2, 4900, fs=SR, btype="highpass", output="sos"), x)
    ess = smooth(np.clip((envelope(top, .023)+31)*.48, 0, 3.6), .018)
    x -= top * (1 - 10**(-ess/20))
    # Turn down the start only if the first syllables are louder than the body.
    words = [w for b in timing["beats"].values() for s in b["sentences"] for w in s["words"]]
    trim = np.zeros(len(x))
    for j,(_,a,_) in enumerate(words):
        if j and not words[j-1][0].endswith((".", "!", "?")):
            continue
        i = round(SR*a)
        db = 10*np.log10(1e-10 + np.mean(x[i:i+round(.22*SR)]**2))
        start = max(0, i-round(.055*SR))
        end = min(len(x), i+round(.46*SR))
        t = (np.arange(start,end)-i)/SR
        fall = .5+.5*np.cos(np.pi*np.clip((t-.14)/.32,0,1))
        rise = .5-.5*np.cos(np.pi*np.clip((t+.055)/.065,0,1))
        trim[start:end] = np.clip((db+21.7)*.89,0,3.6)*rise*fall
    peaks = smooth(np.clip((envelope(x,.055)+18)*.45,0,2.25),.055)
    return (x * 10**(-(trim+peaks)/20)).astype(np.float32)


def mix(timing: dict) -> tuple[Path, dict]:
    stems = STEMS
    stems.mkdir(parents=True, exist_ok=True)
    total = timing["frames"] / style.FPS
    n = int(round(total * SR))
    v24, sr0 = sf.read(ROOT / "audio" / "voice.wav", dtype="float32")
    from scipy.signal import resample_poly
    voice = resample_poly(v24, SR // 8000, sr0 // 8000).astype(np.float32)
    voice = np.pad(voice, (0, max(0, n - len(voice))))[:n]
    voice = narration_level(voice, timing)
    fx = sfx.render_track(total)[:n]
    fx = np.pad(fx, (0, n - len(fx)))
    A = json.loads((ROOT / "renders/cache/scene.json").read_text())["anchors"]
    mus = music.bed(total, drums_on=[(A["open"], A["count"]), (A["step"], A["hundred"])],
                    hush=[(A["dot"], A["open"]), (A["count"], A["step"]), (A["joint"], total)],
                    shift=A["bend"])[:n]
    mus = np.pad(mus, ((0, n - len(mus)), (0, 0)))
    tmp = FINAL / "_lufs.wav"
    lv, ls, lm = lufs(voice, tmp), lufs(fx, tmp), lufs(mus, tmp)
    # With only brief touches, a loudness target alone can turn them into sharp pops.
    gs = min(10**((lv-17-ls)/20), .12*np.max(abs(voice))/max(1e-8, np.max(abs(fx))))
    gm = 10 ** ((lv - 12.0 - lm) / 20)             # music 12 LU under the voice, then ducked 6 dB
    fx *= gs
    fx = duck(np.stack([fx, fx], 1), voice, depth_db=5.0)[:, 0]   # effects step back under speech too
    mus = duck(mus * gm, voice, depth_db=6.0)
    vst = np.stack([voice, voice], 1)
    fxst = np.stack([fx, fx], 1)
    for name, x in (("voice", vst), ("sfx", fxst), ("music", mus)):
        sf.write(stems / f"{name}.wav", x, SR, subtype="PCM_24")
    premix = vst + fxst + mus
    pre = FINAL / "_premix.wav"
    sf.write(pre, premix, SR, subtype="FLOAT")
    print(f"    stems: voice {lv:.1f} LUFS, sfx {ls:.1f} -> x{gs:.3f}, music {lm:.1f} -> x{gm:.3f}")
    return pre, {"voice": lv, "sfx": ls, "music": lm}


def _loudnorm(wav: Path) -> tuple[str, dict]:
    A = style.AUDIO
    target = f"I={A['target_lufs']}:TP={A['true_peak_db']}:LRA=11"
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav), "-af", f"loudnorm={target}:print_format=json",
                          "-f", "null", "-"], capture_output=True, text=True)
    m = json.loads(re.findall(r"{[^{}]*}", out.stderr)[-1])
    return (f"loudnorm={target}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
            f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"), m


def master(pre: Path, out: Path) -> dict:
    """Two-pass loudnorm in linear mode; if the gain would push peaks past the ceiling, a look-ahead limiter trims just
    those peaks first, so the normalisation stays one linear gain."""
    A = style.AUDIO
    # the film loops, so the sound goes through the limiter with its own end in front of it and its own start behind it; what
    # the filters delay (the limiter: 5 ms) is measured and cut off, or the loop would click
    x, _ = sf.read(pre, dtype="float32"); pre = pre.with_name("_wrap.wav"); raw = out.with_name("_raw.wav")
    sf.write(pre, np.concatenate([x[-SR:], x, x[:SR]]), SR, subtype="FLOAT")
    _, m0 = _loudnorm(pre)
    gain = A["target_lufs"] - float(m0["input_i"])
    ceiling = A["true_peak_db"] - gain - 4.2     # clicks and splashes: intersample peaks, and AAC adds ~2 dB more
    src = pre
    if float(m0["input_tp"]) > ceiling:
        src = pre.with_name("_lim.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(pre), "-af",
                        f"alimiter=limit={10 ** (ceiling / 20):.5f}:attack=5:release=60:level=0", "-c:a", "pcm_f32le", str(src)],
                       check=True)
    norm, m = _loudnorm(src)
    r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-nostats", "-i", str(src), "-af", f"{norm}:print_format=json,aresample={SR}",
                        "-c:a", "pcm_s24le", str(raw)], capture_output=True, text=True, check=True)
    z, _ = sf.read(raw, dtype="float32"); a, b = x[:4 * SR].mean(1), z[SR:SR + 4 * SR + 4800].mean(1)
    lag = int(np.argmax(np.correlate(b[:SR + 4800], a[:SR], mode="valid")))
    sf.write(out, z[SR + lag:SR + lag + len(x)], SR, subtype="PCM_24"); raw.unlink()
    m2 = json.loads(re.findall(r"{[^{}]*}", r.stderr)[-1])
    if src != pre:
        src.unlink()
    pre.unlink()
    return {"lag": lag, "input_i": float(m["input_i"]), "output_i": float(m2["output_i"]), "output_tp": float(m2["output_tp"]),
            "type": m2.get("normalization_type", "?")}


def assemble() -> dict:
    timing = json.loads((ROOT / "renders/cache/timings.json").read_text())
    video = ROOT / "renders" / "scene.mp4"
    FINAL.mkdir(parents=True, exist_ok=True)
    srt = write_captions(timing)
    pre, levels = mix(timing)
    mst_path = STEMS / "master.wav"
    mst = master(pre, mst_path)
    pre.unlink()
    print(f"    master: {mst['input_i']:.2f} -> {mst['output_i']:.2f} LUFS, TP {mst['output_tp']:.2f} dBTP ({mst['type']})")
    total = timing["frames"] / style.FPS
    def enc(*rate):
        return ["-c:v", "libx264", "-preset", "slow", *rate, "-pix_fmt", "yuv420p", "-colorspace", "bt709",
                "-color_primaries", "bt709", "-color_trc", "bt709"]
    aud = ["-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-movflags", "+faststart"]
    tag = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    outs = {}
    # finals are committed, and GitHub refuses files over 100 MB: crf 18 if that fits in 95 MB, else two passes at the
    # bitrate that gives 92 MB (snow and grain: this Short is 200 MB at crf 18). TWO_PASS=1 skips the crf try.
    # the lettering is straight (not premultiplied) RGB with alpha: taken to BT.709 by name, blended at full colour resolution, then subsampled once
    letters = lambda k: f"[{k}:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva444p"
    base, end = "[0:v]scale=in_range=tv:out_range=tv,format=yuv444p", f"format=yuv420p,{tag}[v]"
    both = f"{base}[p];{letters(2)}[t];{letters(3)}[c];[p][t]overlay=format=yuv444[q];[q][c]overlay=format=yuv444,{end}"
    one = f"{base}[p];{letters(2)}[t];[p][t]overlay=format=yuv444,{end}"
    for suffix, vf, extra in (("", both, ["titles", "caps"]), ("_clean", one, ["titles"])):
        out = FINAL / f"{NAME}{suffix}.mp4"
        tmp = ROOT / "renders" / f"_enc{suffix}.mp4"          # finished files only ever appear in renders/final
        ff = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(mst_path), *[a for x in extra for a in ("-i", str(TYPE / f"{x}.mov"))], "-filter_complex", vf, "-t", f"{total:.4f}"]
        maps, mb, how = ["-map", "[v]", "-map", "1:a"], 1e9, "crf 18"
        if not os.environ.get("TWO_PASS"):
            subprocess.run([*ff, *maps, *enc("-crf", "18"), *aud, "-fs", "95M", str(tmp)], check=True, cwd=ROOT)
            mb = tmp.stat().st_size / 1e6
        if mb > 94:                                           # -fs stopped it: too big
            log, how = str(ROOT / "renders" / f"_2pass{suffix}"), "two passes"
            rate = enc("-b:v", f"{int(92e6 * 8 / total - 262_000)}", "-passlogfile", log)
            subprocess.run([*ff, "-map", "[v]", *rate, "-pass", "1", "-an", "-f", "null", "-"], check=True, cwd=ROOT)
            subprocess.run([*ff, *maps, *rate, "-pass", "2", *aud, str(tmp)], check=True, cwd=ROOT)
            for f in (ROOT / "renders").glob(f"_2pass{suffix}-*"):
                f.unlink()
        tmp.replace(out)
        print(f"    {out.name}: {how}, {out.stat().st_size / 1e6:.1f} MB", flush=True)
        outs[suffix or "captioned"] = out
    silent = FINAL / f"{NAME}_silent.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(outs["_clean"]), "-map", "0:v", "-c", "copy", "-an",
                    "-movflags", "+faststart", str(silent)], check=True)
    outs["silent"] = silent
    for k, v in outs.items():
        print(f"    {k:10s} {v.relative_to(ROOT)}")
    print(f"    srt        {srt.relative_to(ROOT)}")
    return {"master": mst, "levels": levels, **outs}


if __name__ == "__main__":
    assemble()
