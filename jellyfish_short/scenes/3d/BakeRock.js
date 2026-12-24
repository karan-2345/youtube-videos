// scenes/3d/BakeRock.js -- paints the reef's rock textures once (tools/bake_rock.js opens it with ?scene=BakeRock)
import * as THREE from 'three';
import { bakeRock } from './lib/reef.js';
export async function setup({ renderer }) { window.bakeRock = () => bakeRock(renderer); const camera = new THREE.PerspectiveCamera(); return { scene: new THREE.Scene(), camera, update() {} }; }
