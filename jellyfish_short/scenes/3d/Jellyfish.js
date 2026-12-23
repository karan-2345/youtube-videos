// scenes/3d/Jellyfish.js -- the Short's one continuous scene. setup(ctx) -> { scene, camera, update(t), post, look }
import * as THREE from 'three';
import { ease, ramp, track, rng } from '/scenes/web/runtime.js';

export async function setup(ctx) {
  const { renderer, data, overlay: O } = ctx;
  const P = data.palette, A = data.anchors, D = data.duration;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.01, 300);
  // TODO: build the world; everything is a pure function of t (deterministic capture)
  function update(t) {
    camera.position.set(0, 1.5, 4); camera.lookAt(0, 1, 0);
  }
  return { scene, camera, update, post: { ss: 1.5, msaa: 0, grain: 0.02, vignette: 0.3, bloom: 0.15, samples: 1 },
           look: (t) => ({}) };
}
