# HANDOFF: "The Siberian blast with no crater" (the Tunguska Short)

## Status

Made 2026-12-17 from the user's idea and caption ("In 1908 something exploded over Siberia with 1,000x the power of
Hiroshima, but left no crater..."). The user asked for the strongest possible hook (first 2-3 s), storytelling that
follows it, and top-quality animation; mid-way they asked that the people look like real, textured people rather than
"stick and ball" figurines (done: `scenes/3d/lib/human.js`). Voice: Kokoro `af_heart`, speed 0.95. 201 words, 71.1 s.
Measurements of the final are at the end of this file.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Frame 0: dawn over the taiga, a white-hot fireball with a glowing plasma tail and a smoke trail already streaking down the sky ("SIBERIA · 30 JUNE 1908 · 7:17 AM"). On "exploded" a blinding flash, a boiling fireball that cools into a sunlit smoke cloud, the shock front and a wall of dust racing across the forest, trees falling in a wave; it hits the camera (shake, debris, dust) ("×1,000 HIROSHIMA BOMBS", "10–15 MEGATONS · ESTIMATES VARY"). Aerial: the flattened butterfly with radial streaks and smoke ("80,000,000 TREES FLATTENED · 2,150 km²"). A dive into the centre: standing, stripped trees ("NO CRATER"). |
| porch | The Vanavara trading post, 65 km away: log house, porch, the man hooping a barrel ("VANAVARA", "TRADING POST · 65 km FROM THE BLAST"); over his shoulder the northern sky splits and burns; close-up, orange heat on his face, hands at his shirt; the bang: a dust surge, flying fence rails, shutters, the man thrown off the porch. |
| glow | London rooftops at midnight under a bright silvery sky with a church spire; a man on a roof reading a newspaper by the sky's light. |
| kulik | Time-lapse over the fallen forest with snow coming and going, the year counting 1908 → 1927 ("NO SCIENTIST CAME FOR 19 YEARS"); Kulik on a fallen trunk ("LEONID KULIK · FIRST EXPEDITION · 1927"); rising over radial arrows on the logs ("ALL POINTING AWAY FROM ONE SPOT"); eye level in the "telegraph-pole forest" ("NO CRATER", "STILL STANDING"). |
| theories | Looking up from the dead poles: a comet, a tiny black hole, an alien ship ("DECADES OF GUESSES", "A COMET?", "A BLACK HOLE?", "AN ALIEN SHIP?"). |
| answer | The asteroid as a glowing wire "computer model" turning into a cratered stony rock ("COMPUTER MODEL", "STONY ASTEROID", "~60 m WIDE · ABOUT A 20-STOREY BUILDING"); its front melts, the air piles up in a glowing cap, it flattens and cracks ("~15 km/s · ABOUT 54,000 km/h", "AIR PILES UP LIKE A WALL"); it bursts into a fireball high above the taiga ("8 km UP · IT BURST IN THE AIR"). |
| down | A cut-away slab of earth with the forest on top (trees drawn far larger than scale, labelled): the shock sphere comes down with arrows on it; the trees underneath stay standing and lose their branches, the ones further out go flat ("THE BLAST CAME DOWN", "STANDING", "FLATTENED", "NO CRATER"). |
| finale | Near-Earth rocks drifting over Earth's limb; then the taiga at dawn again, the fireball appears and the shot runs into frame 0 (loop). |

## Decisions

- **Units and sets:** 1 unit = 10 m; the burst is at (0, 800, 0). The trading post sits on the real terrain 65 km south
  (300, h, 6500). London and space are separate groups at the origin (the taiga is hidden for them); the cut-away has its
  own slab. Lights live on the scene (not in a set group), because a light inside a hidden group lights nothing.
- **Terrain:** a warped grid (dense in the middle) displaced in the vertex shader by a sum of sines that JS also
  evaluates (`heightAt`), so trees sit on the ground. The grid is placed per shot at a fixed point (no swimming); for
  eye-level shots it is centred between the shot's first and last camera positions (a coarse grid under the camera put
  the ground above the analytic height and buried Kulik).
- **Forest:** instanced conifers (skirt cones with a star rim + alpha-tested branch cards with a canvas needle texture,
  branch stubs that show when the crown is torn off). The shader works out when the blast front reaches each tree from
  the front law R = K·t^0.55 and bends, strips, snaps or lays it flat pointing away from the centre. LOD: full trees
  only within ~32 units of the hook camera; low trees (4 skirts, no cards) beyond and for the whole centre patch.
  The first full render ran at ~0.05 frames/s in the hook because ~10 M triangles were drawn twice (with shadows):
  sectors were narrowed to the view, the patch behind the camera removed and far cones made shadowless.
- **Matte ground:** three's F90 = 1 turned the canopy into a mirror of the bright sky at grazing angles (beige
  forest); `MATTE` in `world.js` lowers specularF90 and `specularColorBlended` (water keeps its reflection).
- **Sky brightness:** the dawn sky at full value hid the fireball (it sits at ~0.85 after ACES); the sky and fog are
  scaled ~0.5 so the fireball and the flash are the only things near white.
- **People:** `human.js` keeps the figures' rig (`set(i, pose)`) but replaces every part: lathe-sculpted torso, sleeves and
  trousers with folds, a sculpted head (jaw, brow, cheekbones, eye sockets), nose, ears, eyes with iris and pupil (own
  part, white), lips, eyebrows, hair cap, an optional beard made from the head shape pushed out, hands with four
  fingers, a thumb and nails, tall boots with soles; cloth weave/crease, skin, hair-strand and leather shading.
  LatheGeometry faces point outward only if the profile goes bottom-up (the limbs first came out inside-out).
- **Loop:** the hook camera, the fireball, the wind sway and the sky clouds all run on `tau(t)` (t, or t - D after the
  midpoint); seam measured 2.57 levels against 2.57 for an ordinary frame step.
- **Set pieces are merged** (`freeze()` in `common.js`): the London terraces were ~2,600 meshes.

## Sound

All synthesized (`tools/sfx.py`): a morning forest bed (breeze, synth birds), the meteor's tearing roar (it starts in
the last seconds of the film so frame 0 already roars), the burst (crack, huge boom, rolling rumble), the shock wave and
the trees going down, the heat roar and the bang on the porch, a London night with a distant bell, newspaper rustles,
a time-lapse whoosh, footsteps, sci-fi stings for the three guesses, computer ticks, the rock's entry roar and
cracking, a second burst, drones for space and the cut-away. Music (`tools/music.py`): D minor (Dm - Bb - Gm - A),
~81 bpm, pad, bell arpeggio, piano motif; the low pulse plays from Kulik to the answer; London is hushed.

## Rebuild

```
cd tunguska_short
python3 build.py facts && python3 build.py tts && python3 build.py export
python3 -m tools.landmap                                   # assets/land.png (Earth texture) if missing
Q="ss=1&blur=1" node tools/capture.js stills 0 5 10.3 16 25 31.5 37.5 43 50 55.7 60 65
Q="ss=1&blur=1" node tools/capture.js preview 4 renders/preview/preview.mp4 4      # ~11 min
# full render in balanced ranges (the hook is the heaviest part), then concatenate:
for r in "0 600 0" "600 1350 1" "1350 2850 2" "2850 4264 3"; do set -- $r; Q="ss=1.5&blur=2" nohup node tools/capture.js range $1 $2 renders/frames2/seg0$3.mp4 > renders/render_$3.log 2>&1 & done
python3 -m tools.assemble && python3 -m tools.cover
```

## Measurements (final, 2026-12-17)

`renders/final/tunguska_short.mp4`: 1080x1920, 60 fps, 4264 frames, 71.07 s, 74.3 MB; -13.9 LUFS integrated, true peak
-3.2 dBTP (linear loudnorm); SRT text equals `narration.py` (201 words); loop seam (last frame -> first) mean difference
2.07 levels against 1.33 for an ordinary frame step (`python3 -m tools.check`, contact sheet `renders/check/sheet.png`).
Full render at ss=1.5 with 2-sample motion blur on the fast shots: about 47 min on 4 hand-balanced `range` workers
(the hook ran at ~0.25 frames/s per worker, the rest 0.4-0.85). Cover: the boiling fireball at 3.6 s, "NO / CRATER?".
