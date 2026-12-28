"""
tools/tts.py -- perform the narration with Kokoro (af_heart), directed phrase by phrase (config/direction.py, tools/director.py),
and measure the timeline the scene syncs to.

    python -m tools.tts            -> audio/voice.wav, renders/cache/timings.json
    python -m tools.tts --phonemes print what the voice will say (IPA), for checking names
    python -m tools.tts --flat     the same words without direction -> audio/voice_flat.wav (to compare)

Beats that belong to one sentence are spoken in one breath, and the last beat is spoken together with the first line and cut
there, so the loop has a real sentence's melody across it. Word times come from the model itself (exact, not estimated).
"""

from __future__ import annotations

import json
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from config import style  # noqa: E402
from config.direction import DIRECTION  # noqa: E402
from config.narration import BEATS  # noqa: E402

OUT = ROOT / "audio"
TIMINGS = ROOT / "renders" / "cache" / "timings.json"
SR, HOP = 24_000, 600

# Names the phonemizer gets wrong: spoken from IPA (captions keep the spelling).
IPA_FIXES: dict[str, str] = {}
# How numbers are said (captions keep the digits).
SAY: dict[str, str] = {"202": "two hundred and two", "200": "two hundred", "100": "a hundred"}
_IPA_RE = re.compile(r"\b(" + "|".join(IPA_FIXES) + r")('s)?\b") if IPA_FIXES else None
MARK = {"*": "strong", "_": "light", "~": "dark", "^": "open"}
VOWEL = set("aeiouæɑɐəɚɛɜɝɪɔʊʌᵻ")


def speech_text(text: str) -> str:
    for k, v in SAY.items():
        text = text.replace(k, v)
    return text


class Voice:
    def __init__(self):
        from tools.director import Director
        self.d = Director(style.MODELS, style.VOICE)

    def phonemes(self, text: str) -> str:
        out, pos = [], 0
        for m in (_IPA_RE.finditer(text) if _IPA_RE else ()):
            if text[pos:m.start()].strip():
                out.append(self.d.tok.phonemize(text[pos:m.start()].strip(), style.VOICE_LANG))
            out.append(IPA_FIXES[m.group(1)] + ("z" if m.group(2) else ""))
            pos = m.end()
        if text[pos:].strip():
            tail = self.d.tok.phonemize(text[pos:].strip(), style.VOICE_LANG)
            out.append(tail)
        return re.sub(r" ([,.])", r"\1", " ".join(x.strip() for x in out if x.strip()))

    def line(self, words: list[dict], flat: bool = False) -> tuple[np.ndarray, list[tuple[float, float]]]:
        """words: [{w, mark, phrase options}] of one breath -> audio and (start, end) of every word"""
        ph = self.phonemes(speech_text(" ".join(w["w"] for w in words)))
        ph, ids = self.d.tokens(ph)
        nt = len(ids)
        # which sounds belong to which word: match every word's own phonemes along the sentence's
        strip = lambda s: re.sub(r"[ˈˌ\s,.]", "", s)
        whole = [(i, c) for i, c in enumerate(ph) if strip(c)]
        parts = [strip(self.phonemes(speech_text(re.sub(r"[^\w'.,-]", "", w["w"]).strip(".,")))) if w["w"] != "a" else "ɐ" for w in words]        # a lone "a" would be spelled out
        sm = SequenceMatcher(None, "".join(parts), "".join(c for _, c in whole), autojunk=False)
        to = {}
        for a, b, n in sm.get_matching_blocks():
            for k in range(n):
                to[a + k] = b + k
        starts, c = [], 0
        for p in parts:
            hit = next((to[k] - (k - c) for k in range(c, c + len(p)) if k in to), None)
            starts.append(None if hit is None else max(0, hit))
            c += len(p)
        for k in range(len(starts) - 2, 0, -1):                                   # a slurred word ("that a" -> ðæɾə) sits right before the next one
            if starts[k] is None and starts[k + 1] is not None:
                starts[k] = starts[k + 1] - len(parts[k])
        if any(s is None for s in starts) or any(b <= a for a, b in zip(starts, starts[1:])):
            raise ValueError(f"words and sounds do not line up: {ph} {list(zip([w['w'] for w in words], starts))}")
        first = [whole[s][0] for s in starts]
        for k, f in enumerate(first):                                            # a stress mark belongs to the word it opens
            while f > 0 and ph[f - 1] in "ˈˌ":
                f -= 1
            first[k] = f
        span = [(first[k] + 1, (first[k + 1] if k + 1 < len(first) else len(ph)) + 1) for k in range(len(first))]     # token indices ([0] is the pad)
        # durations
        mul = np.ones(nt, np.float32)
        stress = []
        for (a, b), w in zip(span, words):
            o, m = w["o"], w["mark"]
            mul[a:b] = 1 / o.get("rate", 1.0)
            v = [i for i in range(a, b) if ph[i - 1] in VOWEL or ph[i - 1] == "ː"]
            prim = [i for i in range(a, b) if ph[i - 1] == "ˈ"]
            s0 = prim[-1] + 1 if prim else (v[0] if v else a)
            vs = [i for i in v if i >= s0 and i - s0 < 4]
            stress.append((s0, (vs[-1] if vs else s0) + 1))
            k = {"strong": 1.30, "dark": 1.42, "light": 1.10, "open": 1.22}.get(m, 1.0)
            for i in range(max(a, s0 - 1), stress[-1][1]):
                mul[i] *= k
            if m in ("strong", "dark"):
                mul[a:s0] *= 1.12
        if flat:
            mul[:] = 1
        dur, f0, n = self.d.plan(ids, style.VOICE_SPEED, mul)
        t = np.concatenate([[0], np.cumsum(dur)])                                 # token start, in hops
        x = np.arange(len(f0)) / 2.0                                              # curve position, in hops
        voiced = f0 > 55
        if not flat:
            lf = np.log2(np.maximum(f0, 55))
            mean = np.median(lf[voiced])
            shift, rng, loud, acc = (np.zeros(len(f0)) for _ in range(4))
            rng += 1
            for (a, b), w, (s0, s1) in zip(span, words, stress):
                o, m = w["o"], w["mark"]
                i = (x >= t[a]) & (x < t[b])
                shift[i], rng[i], loud[i] = o.get("pitch", 0), o.get("range", 1), o.get("loud", 0)
                mid, wid = (t[s0] + t[s1]) / 2, max(2.6, (t[s1] - t[s0]) * 0.62)
                bump = np.exp(-(((x - mid) / wid) ** 2))
                # Keep the full timing of a stressed vowel, with a conversational lift.
                hi, e = {"strong": (.68, .046), "light": (.31, .018),
                         "dark": (-.48, .018), "open": (.42, .012)}.get(m, (0, 0))
                acc += hi * bump
                loud += e * bump
                if m == "open":                                                    # it rises and stays up: the sentence goes on
                    acc += .48 * np.clip((x - mid) / wid, 0, 1) * (x < t[b])
            soft = lambda y: np.convolve(np.pad(y, 8, "edge"), np.hanning(17) / np.hanning(17).sum(), "same")[8:-8]
            lf2 = mean + (lf - mean) * soft(rng) + (soft(shift) + acc) / 12
            top = mean + 12.5 / 12                                                 # a soft ceiling, so stressed words never squeal
            lf2 = np.where(lf2 > top - 0.25, top - 0.25 + 0.25 * np.tanh((lf2 - top + 0.25) / 0.25), lf2)
            f0 = np.where(voiced, np.clip(2 ** lf2, 105, 460), f0)
            n = n + np.where(n > 0, soft(loud), 0)
        audio = self.d.speak(ids, style.VOICE_SPEED, mul, f0, n)
        self.curves = getattr(self, "curves", []) + [f0[voiced]]
        times = []
        for k, (a, b) in enumerate(span):
            e = b
            while e - 1 > a and ph[e - 2] in " ,.":
                e -= 1
            times.append([t[a] * HOP / SR, t[e] * HOP / SR])
        # the last sound of a phrase holds the silence before a comma: end the word where the voice does
        for k in range(len(times)):
            i0, i1 = int(times[k][0] * SR), int(times[k][1] * SR)
            env = np.sqrt(np.convolve(audio[i0:i1] ** 2, np.ones(480) / 480, "same") + 1e-12)
            on = np.flatnonzero(env > 0.02 * np.abs(audio).max())
            if on.size:
                times[k][1] = min(times[k][1], times[k][0] + (on[-1] + 240) / SR)
        # a comma's silence is capped (Kokoro's own run to half a second), and taken out of the middle of the gap
        if not flat:
            for k in range(len(times) - 1, 0, -1):
                g0, g1 = times[k - 1][1], times[k][0]
                over = g1 - g0 - getattr(style, "COMMA_GAP_S", 0.24)
                if over > 0.03:
                    i0 = int((g0 + g1 - over) / 2 * SR)
                    i1 = i0 + int(over * SR)
                    w = 240
                    l, r = audio[:i0].copy(), audio[i1:].copy()
                    l[-w:] *= np.linspace(1, 0, w)
                    r[:w] *= np.linspace(0, 1, w)
                    audio = np.concatenate([l, r])
                    for q in range(k, len(times)):
                        times[q] = [times[q][0] - over, times[q][1] - over]
        # breaths of silence after a phrase, put into the quietest moment between two words
        cuts = [(k, w["pause"]) for k, w in enumerate(words) if w.get("pause") and not flat]
        for k, p in reversed(cuts):
            t0 = times[k][1]
            t1 = times[k + 1][0] if k + 1 < len(times) else len(audio) / SR
            i0, i1 = int(t0 * SR), max(int(t0 * SR) + 240, int((t1 + 0.02) * SR))
            seg = np.convolve(np.pad(audio[i0:i1] ** 2, 240, "edge"), np.ones(480) / 480, "same")[240:-240]
            c = i0 + int(np.argmin(seg))
            w = min(180, c, len(audio) - c)
            l, r = audio[:c].copy(), audio[c:].copy()
            if w:
                l[-w:] *= np.linspace(1, 0, w)
                r[:w] *= np.linspace(0, 1, w)
            audio = np.concatenate([l, np.zeros(int(p * SR), audio.dtype), r])
            for q in range(k + 1, len(times)):
                times[q] = [times[q][0] + p, times[q][1] + p]
        return audio, times


def performed(bid: str, text: str) -> list[dict]:
    words = []
    for phrase, o in DIRECTION.get(bid) or [(text, {})]:           # not directed: as Kokoro reads it
        ws = phrase.split()
        for i, w in enumerate(ws):
            mark = MARK.get(w[0])
            words.append({"w": re.sub(r"[*_~^]", "", w), "mark": mark, "o": o, "beat": bid, "pause": o.get("pause", 0) if i == len(ws) - 1 else 0})
    got = " ".join(w["w"] for w in words)
    if got != text:
        raise ValueError(f"direction of '{bid}' does not match the script:\n  {got}\n  {text}")
    return words


def build(flat: bool = False) -> dict:
    OUT.mkdir(parents=True, exist_ok=True)
    TIMINGS.parent.mkdir(parents=True, exist_ok=True)
    v = Voice()
    # whole sentences: beats run on until one ends with a full stop
    lines, cur = [], []
    for bid, text in BEATS:
        cur += performed(bid, text)
        if text[-1] in ".!?":
            lines.append(cur)
            cur = []
    tail = cur                                                                    # the last line runs into the first
    chunks, t = [np.zeros(int(style.SCENE_HEAD_S * SR), np.float32)], style.SCENE_HEAD_S
    beats: dict = {}

    def put(ws, times, off):
        for w, (a, b) in zip(ws, times):
            beats.setdefault(w["beat"], []).append([w["w"], round(off + a, 3), round(off + b, 3)])

    for i, ws in enumerate(lines + ([tail] if tail else [])):                     # a script may also end with a full stop
        if ws is tail:
            hook = performed(*BEATS[0])
            a, times = v.line(ws + hook, flat)
            stop = times[len(ws)][0]                                              # cut in the gap before "This"
            end = min(stop, times[len(ws) - 1][1] + 0.03)
            a, times = a[: int(end * SR)].copy(), times[: len(ws)]
            a[-240:] *= np.linspace(1, 0, 240)
        else:
            a, times = v.line(ws, flat)
        lead = max(0.0, times[0][0] - 0.04)                                       # the model's own silence at the ends
        on = np.flatnonzero(np.abs(a) > 0.012 * np.abs(a).max())
        lead = min(lead, on[0] / SR)
        last = min(len(a), on[-1] + int(0.05 * SR))
        if ws is not tail:
            last = max(last, int((times[-1][1] + ws[-1].get("pause", 0)) * SR))
            if last > len(a):
                a = np.pad(a, (0, last - len(a)))
        a = a[int(lead * SR): last]
        put(ws, times, t - lead)
        chunks.append(a.astype(np.float32))
        t += len(a) / SR
        if ws is not tail:
            chunks.append(np.zeros(int(style.SENTENCE_GAP_S * SR), np.float32))
            t += int(style.SENTENCE_GAP_S * SR) / SR
    chunks.append(np.zeros(int(style.SCENE_TAIL_S * SR), np.float32))
    audio = np.concatenate(chunks)
    n_frames = int(np.ceil(len(audio) / SR * style.FPS))                          # the video is a whole number of frames
    audio = np.pad(audio, (0, int(round(n_frames / style.FPS * SR)) - len(audio)))
    f0 = np.concatenate(v.curves)
    st = 12 * np.log2(f0 / np.median(f0))
    print(f"  melody: median {np.median(f0):.0f} Hz, spread {st.std():.2f} semitones, 5-95 % {np.percentile(f0, 5):.0f} to {np.percentile(f0, 95):.0f} Hz")
    if flat:
        sf.write(OUT / "voice_flat.wav", audio, SR)
        print(f"  flat: {len(audio) / SR:.2f} s")
        return {}
    sf.write(OUT / "voice.wav", audio, SR)
    timing = {"duration": round(len(audio) / SR, 4), "frames": n_frames,
              "beats": {b: {"start": w[0][1], "end": w[-1][2], "sentences": [{"text": dict(BEATS)[b], "start": w[0][1], "end": w[-1][2], "words": w}]} for b, w in beats.items()}}
    TIMINGS.write_text(json.dumps(timing, indent=1))
    print(f"  voice: {timing['duration']:.2f} s, {n_frames} frames, {sum(len(x[1].split()) for x in BEATS)} words")
    for bid, b in timing["beats"].items():
        print(f"    {bid:8s} {b['start']:6.2f} - {b['end']:6.2f}  ({b['end'] - b['start']:.2f} s)")
    return timing


if __name__ == "__main__":
    if "--phonemes" in sys.argv:
        v = Voice()
        for bid, text in BEATS:
            print(bid, "|", v.phonemes(speech_text(text)))
    else:
        build("--flat" in sys.argv)
