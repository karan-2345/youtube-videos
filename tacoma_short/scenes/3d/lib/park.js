// scenes/3d/lib/park.js -- the swing set of the Tesla Short (tesla_short/scenes/3d/lib/sets.js buildPark): a night square,
// an iron swing frame, chains and a wooden seat, bare trees, a gas lamp, railings, lit tenements behind.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

export function mergeGeo(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of arrs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// ==================================================================================================== the park
export function buildPark() {
  const group = new THREE.Group();
  const R = mulberry(3);
  const groundMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), {
    vHead: 'varying vec3 vWp;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vWp.xz; float g = fbm(p * 0.8);
      vec3 grass = mix(vec3(0.05, 0.07, 0.03), vec3(0.1, 0.11, 0.05), g) * (0.8 + 0.4 * vnoise(p * 30.));
      vec3 dirt = mix(vec3(0.16, 0.13, 0.1), vec3(0.24, 0.2, 0.15), vnoise(p * 6.)) * (0.8 + 0.3 * vnoise(p * 40.));
      float worn = smoothstep(3.2, 1.2, length((p - vec2(0., 0.)) * vec2(0.45, 1.)));
      float path = smoothstep(1.4, 1.0, abs(p.y - 5.5));
      diffuseColor.rgb = mix(grass, dirt, max(worn, path));` },
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), groundMat); ground.receiveShadow = true; group.add(ground);
  const iron = new THREE.MeshStandardMaterial({ color: '#1C1E22', metalness: 0.7, roughness: 0.45 });
  // the A-frames and the top bar (pivot at y = 2.7, along x)
  const PIV = 2.7, CH = 2.15;
  const F = [];
  for (const sx of [-1.4, 1.4]) for (const sz of [-1, 1]) { const l = new THREE.CylinderGeometry(0.035, 0.045, 2.95, 10); l.rotateX(-sz * 0.38); l.translate(sx, PIV / 2, sz * 0.55); F.push(l); }
  F.push(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 12).rotateZ(Math.PI / 2).translate(0, PIV, 0));
  for (const sx of [-1.4, 1.4]) F.push(new THREE.SphereGeometry(0.07, 12, 8).translate(sx, PIV, 0));
  const frame = new THREE.Mesh(mergeGeo(F), iron); frame.castShadow = true; group.add(frame);
  const swing = new THREE.Group(); swing.position.set(0, PIV, 0); group.add(swing);
  const chainMat = new THREE.MeshStandardMaterial({ color: '#8A8A8A', metalness: 0.9, roughness: 0.35 });
  const C = [];
  for (const sx of [-0.28, 0.28]) for (let k = 0; k < 26; k++) { const lk = new THREE.TorusGeometry(0.028, 0.007, 4, 8); lk.rotateY(k % 2 ? Math.PI / 2 : 0); lk.rotateX(Math.PI / 2); lk.rotateX(Math.PI / 2); lk.translate(sx, -0.05 - k * 0.08, 0); C.push(lk); }
  const chains = new THREE.Mesh(mergeGeo(C), chainMat); chains.castShadow = true; swing.add(chains);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.045, 0.24).translate(0, -CH, 0), new THREE.MeshStandardMaterial({ color: '#5A3A22', roughness: 0.7 })); seat.castShadow = true; swing.add(seat);
  // bare trees
  const bark = new THREE.MeshStandardMaterial({ color: '#1A1410', roughness: 0.95 });
  const T = [];
  const branch = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(r * 0.7, r, len, 6); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(p.x, p.y, p.z); T.push(g);
    if (depth <= 0) return;
    for (let k = 0; k < 3; k++) { const d2 = dir.clone().add(new THREE.Vector3(R() - 0.5, R() * 0.4, R() - 0.5).multiplyScalar(1.4)).normalize(); branch(end, d2, len * (0.6 + R() * 0.2), r * 0.6, depth - 1); }
  };
  for (const [x, z] of [[-5.5, -3], [5.2, -4.5], [-8, 3], [7.5, 2.5], [0.5, -8]]) branch(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), 2.6 + R(), 0.16, 4);
  const trees = new THREE.Mesh(mergeGeo(T), bark); trees.castShadow = true; group.add(trees);
  // railings
  const Rl = [];
  for (let x = -14; x <= 14; x += 0.22) Rl.push(new THREE.BoxGeometry(0.025, 1.1, 0.025).translate(x, 0.55, 9), new THREE.ConeGeometry(0.03, 0.08, 4).translate(x, 1.14, 9));
  Rl.push(new THREE.BoxGeometry(28, 0.04, 0.04).translate(0, 0.95, 9), new THREE.BoxGeometry(28, 0.04, 0.04).translate(0, 0.2, 9));
  group.add(new THREE.Mesh(mergeGeo(Rl), iron));
  // a gas lamp
  const post = new THREE.Mesh(mergeGeo([new THREE.CylinderGeometry(0.06, 0.1, 3.6, 10).translate(0, 1.8, 0), new THREE.ConeGeometry(0.3, 0.26, 4).rotateY(Math.PI / 4).translate(0, 4.32, 0)]), iron);
  post.position.set(3.0, 0, 2.0); post.castShadow = true; group.add(post);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.55, 4).rotateY(Math.PI / 4).translate(0, 3.92, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFB45A', emissiveIntensity: 6 }));
  glow.position.copy(post.position); group.add(glow);
  const lamp = new THREE.SpotLight('#FFC890', 55, 20, 1.1, 0.6, 1.6); lamp.position.set(3.0, 3.9, 2.0); lamp.target.position.set(-0.5, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0005;
  group.add(lamp, lamp.target);
  group.add(new THREE.HemisphereLight('#3A4670', '#140E0A', 0.5));
  const moon = new THREE.DirectionalLight('#7A90FF', 0.5); moon.position.set(-6, 8, -4); group.add(moon);
  // the tenements behind (a backdrop with lit windows)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 p = vUv * vec2(90., 30.); vec3 sky = mix(vec3(0.06, 0.08, 0.17), vec3(0.01, 0.015, 0.045), smoothstep(6., 26., p.y));
        float bx = floor(p.x / 9.); float bh = 14. + h(vec2(bx, 2.)) * 6.; vec3 col = sky;
        if (p.y < bh) { col = vec3(0.02, 0.018, 0.022); vec2 wi = floor(vec2(p.x / 1.6, p.y / 3.1)); vec2 wc = fract(vec2(p.x / 1.6, p.y / 3.1));
          float lit = step(0.7, h(wi)) * step(0.25, wc.x) * step(wc.x, 0.75) * step(0.25, wc.y) * step(wc.y, 0.8) * step(4., p.y);
          col += vec3(1.0, 0.6, 0.27) * lit * 1.6; }
        col += vec3(0.8, 0.85, 1.) * step(0.9975, h(floor(p * 6.))) * smoothstep(20., 26., p.y);
        gl_FragColor = vec4(col, 1.); }`,
  }));
  back.position.set(0, 13, -24); group.add(back);
  // push arrows (glowing chevrons) are overlay; the seat's world position for them:
  const seatWorld = new THREE.Vector3();
  function set(o) {
    swing.rotation.x = o.angle ?? 0;
    swing.updateMatrixWorld(true);
    seatWorld.set(0, -CH, 0).applyMatrix4(swing.matrixWorld);
  }
  return { group, set, seatWorld, PIV, CH, swing };
}

