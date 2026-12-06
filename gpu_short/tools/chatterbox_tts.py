"""
tools/chatterbox_tts.py -- the expressive male voice for the GPU Short (Chatterbox, MIT licence, its built-in voice).

Runs in its own Python (torch lives there, not in the pipeline's Python): tools/tts.py writes a job file and calls

    $TTS_PYTHON tools/chatterbox_tts.py job.json

job.json: {"exaggeration": 0.7, "cfg_weight": 0.3, "items": [{"text": ..., "path": ..., "seed": ...}, ...]}
Each item is synthesized at 24 kHz and written to its path. The same seed gives the same take, so the cache in
audio/tts/cache stays valid.

Set up once (any machine): python -m venv <dir> && <dir>/bin/pip install chatterbox-tts "setuptools<81", then
TTS_PYTHON=<dir>/bin/python. The model (about 3 GB) downloads from Hugging Face on first use.
"""

from __future__ import annotations

import json
import sys
import time


def main(job_path: str) -> None:
    import torch
    import torchaudio as ta
    from chatterbox.tts import ChatterboxTTS

    job = json.load(open(job_path, encoding="utf-8"))
    torch.set_num_threads(4)
    t0 = time.time()
    model = ChatterboxTTS.from_pretrained(device="cpu")
    print(f"    chatterbox loaded in {time.time() - t0:.0f} s", flush=True)
    for it in job["items"]:
        t0 = time.time()
        torch.manual_seed(int(it["seed"]))
        wav = model.generate(it["text"], exaggeration=job["exaggeration"], cfg_weight=job["cfg_weight"])
        ta.save(it["path"], wav, model.sr)
        print(f"    {wav.shape[-1] / model.sr:5.1f} s in {time.time() - t0:4.0f} s  {it['text'][:60]}", flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
