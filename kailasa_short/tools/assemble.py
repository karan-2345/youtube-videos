"""
tools/assemble.py -- the final Short: rendered picture + voice + SFX + music + captions, mastered.

Writes renders/final/
  kailasa_short.mp4          captions burned in (editorial phrases)
  kailasa_short_clean.mp4    no captions
  kailasa_short_silent.mp4   no audio
  captions/kailasa_short.srt sentence cards for the upload
  stems/voice.wav, sfx.wav, music.wav, master.wav (48 kHz 24-bit, sample-aligned with the video)
"""

from __future__ import annotations

import json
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
NAME = "kailasa_short"
SR = style.AUDIO["sample_rate"]


# ---------------------------------------------------------------- captions
def _ts(t, sep=","):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def _ass_ts(t):
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360_000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _ass_color(hex_rgb, alpha=1.0):
    h = hex_rgb.lstrip("#")
    return f"&H{round((1 - alpha) * 255):02X}{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def write_captions(timing):
    from tools.subs import events
    caps=FINAL/'captions'
    caps.mkdir(exist_ok=True,parents=True)
    ink=_ass_color(style.PALETTE['ink'])
    y=1372
    ev=[];srt=[]
    for i,(a,b,lines,size) in enumerate(events(timing),1):
        text=r"\N".join(lines)
        srt.append(f"{i}\n{_ts(a)} --> {_ts(b)}\n"+"\n".join(lines)+"\n")
        for layer in (0,1,2):
            # Two diffused charcoal shadows and clean warm-white type.
            st=[r"\1c&H181A1C&\1a&H27&\bord9\3a&H46&\blur16",r"\1c&H181A1C&\blur4\bord2",r"\bord0\blur0.36"][layer]
            top=y+[6,3,0][layer]
            tag=fr"{{\an5\move(508,{top+6},508,{top},0,128)\fs{int(size*(1.42 if len(lines)==1 else 1.31))}\fad(65,50){st}}}"
            ev.append(f"Dialogue: {layer},{_ass_ts(a)},{_ass_ts(b)},Cap,,0,0,0,,{tag}{text}")
    srt_path=caps/f"{NAME}.srt"
    srt_path.write_text("\n".join(srt))
    ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {style.WIDTH}
PlayResY: {style.HEIGHT}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{style.FONT_CAPTIONS},{style.CAPTION['font_px']},{ink},&H00FFFFFF,{_ass_color(style.PALETTE['bg'])},&H80000000,0,0,0,0,100,100,0.15,0,1,0,0,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n"
    ass_path = FINAL / f"{NAME}.ass"
    ass_path.write_text(ass, encoding="utf-8")
    return srt_path, ass_path


# ---------------------------------------------------------------- audio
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
    for i, v in enumerate(on):                     # one-pole follower, faster up than down
        s = a * s + (1 - a) * v if v > s else r * s + (1 - r) * v
        g[i] = s
    gain = 10 ** (-depth_db * g / 20)
    return music_st * gain[:, None]


def mix(timing: dict) -> tuple[Path, dict]:
    stems = FINAL / "stems"
    stems.mkdir(parents=True, exist_ok=True)
    total = timing["frames"] / style.FPS
    n = int(round(total * SR))
    v24, sr0 = sf.read(ROOT / "audio" / "voice.wav", dtype="float32")
    from scipy.signal import resample_poly
    voice = resample_poly(v24, SR // 8000, sr0 // 8000).astype(np.float32)
    voice = np.pad(voice, (0, max(0, n - len(voice))))[:n]
    A = json.loads((ROOT / "renders/cache/scene.json").read_text())["anchors"]
    fx = sfx.render_track(total)[:n]
    fx = np.pad(fx, (0, n - len(fx)))
    D = json.loads((ROOT / "renders/cache/scene.json").read_text())
    drums = [(A["time"], A["risk"]), (A["hall"], A["ground"])]
    hush = [(A["under"],A["hall"]), (A["hook"],A["undo"])]
    mus = music.bed(total, drums_on=drums, hush=hush)[:n]
    mus = np.pad(mus, ((0, n - len(mus)), (0, 0)))
    tmp = FINAL / "_lufs.wav"
    lv, ls, lm = lufs(voice, tmp), lufs(fx, tmp), lufs(mus, tmp)
    gs = 10 ** ((lv - 8.0 - ls) / 20)              # SFX 8 LU under the voice
    gm = 10 ** ((lv - 12.0 - lm) / 20)             # music 12 LU under the voice, then ducked
    fx *= gs
    fx = duck(np.stack([fx, fx], 1), voice, depth_db=5.0)[:, 0]   # effects step back under speech too
    mus = duck(mus * gm, voice)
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
                        "-c:a", "pcm_s24le", str(out)], capture_output=True, text=True, check=True)
    m2 = json.loads(re.findall(r"{[^{}]*}", r.stderr)[-1])
    if src != pre:
        src.unlink()
    return {"input_i": float(m["input_i"]), "output_i": float(m2["output_i"]), "output_tp": float(m2["output_tp"]),
            "type": m2.get("normalization_type", "?")}


def mix_master(timing):
    FINAL.mkdir(parents=True,exist_ok=True)
    pre, levels = mix(timing)
    mst_path = FINAL / "stems" / "master.wav"
    mst = master(pre, mst_path)
    pre.unlink()
    print(f"    master: {mst['input_i']:.2f} -> {mst['output_i']:.2f} LUFS, TP {mst['output_tp']:.2f} dBTP ({mst['type']})")
    return mst_path,mst,levels

def assemble(reuse=False) -> dict:
    timing = json.loads((ROOT / "renders/cache/timings.json").read_text())
    video = ROOT / "renders" / "scene.mp4"
    FINAL.mkdir(parents=True, exist_ok=True)
    srt, ass = write_captions(timing)
    mst_path,mst,levels=(FINAL/'stems/master.wav',{},{}) if reuse else mix_master(timing)
    total = timing["frames"] / style.FPS
    def enc(crf):
        return ["-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p", "-colorspace", "bt709",
                "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-ar", str(SR),
                "-movflags", "+faststart"]
    tag = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    outs = {}
    for suffix in ('_clean',''):
        out=FINAL/f"{NAME}{suffix}.mp4"
        video_args=(["-c:v","copy","-c:a","aac","-b:a","256k","-movflags","+faststart"] if suffix else
            ["-vf",f"subtitles={ass.relative_to(ROOT).as_posix()}:fontsdir=assets/fonts,{tag}",*enc(15)])
        subprocess.run(["ffmpeg","-y","-loglevel","error","-i",str(video),"-i",str(mst_path),
                        "-map","0:v","-map","1:a",*video_args,"-t",f"{total:.5f}",str(out)],check=True,cwd=ROOT)
        outs[suffix or "captioned"]=out
    silent = FINAL / f"{NAME}_silent.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(outs["_clean"]), "-map", "0:v", "-c", "copy", "-an",
                    "-movflags", "+faststart", str(silent)], check=True)
    outs["silent"] = silent
    for k, v in outs.items():
        print(f"    {k:10s} {v.relative_to(ROOT)}")
    print(f"    srt        {srt.relative_to(ROOT)}")
    return {"master": mst, "levels": levels, **outs}


if __name__ == "__main__":
    assemble("--reuse" in sys.argv)
