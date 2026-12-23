# Seed Vault Short: handoff

**Hook (given by the user, word for word):** "Deep inside an Arctic mountain, humanity is storing the future of food."
Length 71.0 s, 1080 x 1920, 60 fps, loops: the last line ("the seeds that are waiting") has no full stop and runs into
the first ("deep inside an Arctic mountain..."), while the camera that flies up to the entrance is already the dive of
frame 0.

## Story and shots
hook (dive: entrance, tunnel, cold hall; spill: seeds pour) -> vault (wide: DOOMSDAY VAULT; hall: 1.4 MILLION PACKETS;
wither: an ear of wheat turns to dust) -> lost (banks: OVER 1,000 OTHER SEED BANKS; shell, drown, burn: WAR, FLOODS,
FIRE) -> where (globe: 2008, A BACKUP FOR THE WHOLE WORLD, HALFWAY TO THE POLE) -> seal (pouch: DRIED, SEALED IN FOIL,
-18 °C; grain: a cut grain through 1,000 years) -> power (cutaway: POWER FAILURE, FROZEN ROCK) -> syria (once, aleppo,
fetch, regrow, backin) -> water (thaw, leak: 2016, IT NEVER REACHED THE SEEDS; lining) -> end (storm, harvest1,
home).

## How to rebuild the baked data (all committed in `assets/`)
- `tools/relief.py`: the real Platafjellet and Adventfjorden from AWS Terrain Tiles, with sun and sky baked per texel.
- `tools/arctic.py`: the polar globe's maps. `tools/layout.py`: one plan of tunnel and hall for scene and light baker.
- `tools/gi.py` (numba): bounced light for tunnel, hall and genebank room, read by `scenes/3d/lib/gi.js`.
- `tools/seedsim.py` (numba): the falling seeds as rigid bodies.
- `tools/render_shots.py`: the full render shot by shot; `redo <shot>` re-renders one.

## Decisions
- Colours are ivory, brown, snow and ember only, and all type is Gelasio Bold (Georgia's metrics), at the user's request:
  no Inter, no indigo, cyan or yellow. Fire is ember orange, ripe wheat is brown-gold, seawater is slate.
- The worker's face is covered (balaclava, goggles, fur hood): it's -18 °C, and no face is invented for a real place.
- Ambient occlusion is off outdoors (its depth is too coarse there and draws bands).

## Simplified or exaggerated (also in upload.md)
Tunnel shortened from about 100 m (said on screen); relief stretched 1.35 times; "crop" means one variety and "packet"
one sample; survival times are untested estimates (said on screen); arcs on the globe show the idea, not single
shipments; sea ice, the box labels and the Aleppo buildings are drawn, not copied; the rock is frozen all year but is
slowly warming. Every source was read through search summaries, since the pages couldn't be opened from the session.

## Measurements
- 4260 frames, 71.0 s, 1080 x 1920, 60 fps. Render: 47 pieces, about 1 h 45 min on 4 workers with a few shots redone
  (2 x supersampling; 1.5 x for the opening flight, the falling seeds and the closing flight, which have up to 8 blur samples).
- The captioned file measures -14.0 LUFS integrated, true peak -3.4 dBTP. SRT text = the script (210 words).
- Loop seam (last frame vs frame 0) 5.95 levels vs 5.89 for the frame step 0 -> 1: the camera is moving, so it is invisible.
- `tools/scan.py`: no frozen frames, no pops, nearly black only at 14.43-14.65 s (the last embers).
- Finals in two passes at about 10 Mbit/s: 94 MB each (crf 18 gave 200 MB). Sound was checked by measurement only.
