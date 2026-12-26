"""
tools/director.py -- Kokoro with its prosody opened up, so af_heart can be directed word by word.

Kokoro first predicts how long every sound lasts, a pitch curve (F0) and an energy curve (N), then turns them into sound.
This loads the same model with those three as handles: `plan()` reads what the voice would do by itself, and `speak()`
renders it with the curves changed. The voice stays af_heart: nothing is pitch-shifted or stretched afterwards.
It also gives the exact time of every sound, so word times need no guessing.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

SR, HOP = 24_000, 600                       # one duration unit is 600 samples (25 ms); F0 and N have two values in it
DUR_RAW, DUR_OUT = "/encoder/Div_output_0", "/encoder/Clip_output_0"
F0, N = "/encoder/Reshape_output_0", "/encoder/Reshape_1_output_0"


def _sessions(path: Path):
    """two models cut from the original: the encoder alone (plan), and the whole thing with pitch and energy as inputs (speak)"""
    import onnx
    import onnxruntime as ort
    from onnx import TensorProto, helper
    f = TensorProto.FLOAT
    plan, speak = path.with_name(path.stem + "-plan.onnx"), path.with_name(path.stem + "-speak.onnx")
    if not (plan.exists() and speak.exists()):
        for out in (plan, speak):
            m = onnx.load(str(path))
            g = m.graph
            nodes = list(g.node)
            if out == plan:                                                    # keep only what the three curves need
                prod = {o: n for n in nodes for o in n.output}
                need, todo = set(), [DUR_OUT, F0, N]
                while todo:
                    n = prod.get(todo.pop())
                    if n is not None and n.name not in need:
                        need.add(n.name)
                        todo += list(n.input)
                nodes = [n for n in nodes if n.name in need]
            keep = []
            for n in nodes:
                if n.name == "/encoder/Round":                                 # durations: raw * dur_mul, before they are rounded
                    keep.append(helper.make_node("Mul", [DUR_RAW, "dur_mul"], ["dur_directed"], name="directed_dur"))
                    n.input[0] = "dur_directed"
                if n.name.startswith("/decoder"):                              # the sound maker reads the curves it is given
                    for i, x in enumerate(n.input):
                        n.input[i] = {F0: "f0_in", N: "n_in"}.get(x, x)
                keep.append(n)
            del g.node[:]
            g.node.extend(keep)
            g.input.append(helper.make_tensor_value_info("dur_mul", f, [1, "sequence_length"]))
            if out == plan:
                del g.output[:]
                g.output.extend([helper.make_tensor_value_info(x, f, None) for x in (DUR_OUT, F0, N)])
                used = {i for n in g.node for i in n.input}
                left = [i for i in g.initializer if i.name in used]
                del g.initializer[:]
                g.initializer.extend(left)
            else:
                g.input.extend([helper.make_tensor_value_info(x, f, [1, "t2"]) for x in ("f0_in", "n_in")])
            onnx.save(m, str(out))
    return [ort.InferenceSession(str(p), providers=["CPUExecutionProvider"]) for p in (plan, speak)]


class Director:
    def __init__(self, models: Path, voice: str):
        from kokoro_onnx import Kokoro
        self.k = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
        self.tok = self.k.tokenizer
        self.style = self.k.get_voice_style(voice)
        self.p, self.s = _sessions(models / "kokoro-v1.0.onnx")

    def tokens(self, ph: str) -> tuple[str, list[int]]:
        keep = "".join(c for c in ph if c in self.tok.vocab)
        return keep, [0] + [self.tok.vocab[c] for c in keep] + [0]

    def _feed(self, ids, speed, dur_mul, take=0, **curves):
        st = self.style[min(max(len(ids) - 2 + take, 0), len(self.style) - 1)]
        return {"tokens": np.array([ids], np.int64), "style": np.asarray(st, np.float32).reshape(1, 256), "speed": np.array([speed], np.float32),
                "dur_mul": np.asarray(dur_mul, np.float32).reshape(1, -1), **{k: np.asarray(v, np.float32).reshape(1, -1) for k, v in curves.items()}}

    def plan(self, ids, speed=0.95, dur_mul=None, take=0):
        d = np.ones(len(ids), np.float32) if dur_mul is None else dur_mul
        dur, f0, n = self.p.run([DUR_OUT, F0, N], self._feed(ids, speed, d, take))
        return dur.reshape(-1).astype(int), f0.reshape(-1), n.reshape(-1)

    def speak(self, ids, speed, dur_mul, f0, n, take=0):
        return self.s.run(["audio"], self._feed(ids, speed, dur_mul, take, f0_in=f0, n_in=n))[0].reshape(-1)
