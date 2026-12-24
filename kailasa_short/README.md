# Kailasa · Visual Curve

Run commands in this directory. In the configured Cloud environment first source `/workspace/shorts/activate.sh`. Else use Python 3.11+, Node 22, FFmpeg with libass and x264, Mesa EGL or another OpenGL 3.3 implementation, and point KOKORO_MODELS at a directory containing kokoro-v1.0.onnx and voices-v1.0.bin from [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0). The model and package dependencies are external.

```bash
python -m pip install -r requirements.txt
npm ci --prefix scenes/web
ln -sfn web/node_modules scenes/node_modules
python build.py facts
python build.py tts
python build.py export
python build.py proof
python build.py preview
python build.py render
python build.py final
python build.py check
```

`python build.py all` performs an uninterrupted production build. The renderer reuses completed shots. To replace a shot, run `python build.py redo bridge passage`, then `python build.py final`. After timing or scene-wide changes, start with an empty renders/frames directory. The whole production can take considerable time on a two-core CPU.

## Editing

* Edit the voice and line breaks in config/narration.py. A vertical bar advances the caption and a slash breaks the line. The voice cache keys include the pronunciation overrides. tools/export.py converts word boundaries to camera and sound cues. Revisit the percussion timings in tools/sfx.py and scenes/3d/Kailasa.js after changing the cut.
* scenes/3d/Kailasa.js builds the Three.js geometry and bakes the joint transforms. scenes/3d/lib/temple.js and land.js use metres. The western gateway is in positive Z. The origin is on the court floor under the hall.
* tools/camera.py contains camera moves and excavation fronts. The native EGL backend in tools/render_shots.py replaces browser capture for this scene. Shader sources are in scenes/gl. A linear depth buffer drives ambient occlusion, focus and camera blur. The two shadow maps separate fixed architecture from moving objects.
* tools/assemble.py writes SRT and ASS, levels the stems, ducks effects and music against the voice and masters the mix. Clean and captioned H.264 masters use quality-based encoding without a size ceiling. Video exports are delivered separately from Git.
* tools/cover.py renders both cover lenses. tools/review.py produces inspection sheets. tools/scan.py is the Seed Vault frame scanner.

## Editable download

The project ZIP also includes the aligned voice, phrase and shot timings, subtitle source, and 48 kHz music, effects, voice and master stems. For an edit using the existing performance, start with `python build.py export` after dependency installation. With all stems present, `python -m tools.assemble --reuse` uses the existing mastered audio. The two finished movies are separate downloads. The SRT and captions can be edited at the phrase level without changing the 3D model.

The temple is an interpretive reconstruction. See facts.md for observations, references and limitations.
