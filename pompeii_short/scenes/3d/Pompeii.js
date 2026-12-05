// scenes/3d/Pompeii.js -- the empty people of Pompeii, as three sets cut on the words:
//   studio   the look tests' "glass" world: a dark ash studio, a block of clear ash (a labelled cut-away) with a
//            person-shaped hollow in it; plaster rising inside (hook, pour, close), the body rotting away (rot), a
//            trowel clearing the ash and the hollow crumbling (dig).
//   room     a Pompeian red room with flaking plaster and an ash floor: ash falls on a crouching person (79), and
//            later the ash is cleared off the finished cast (uncovered), the cast turns clear on its bones, DNA rises
//            from the skull, and the "mother and child" cast with the gold bracelet.
//   cave     inside the hollow, a cave shaped like a person.
// Everything is a pure function of t. The close shot runs the hook's own camera path into frame 0, and the plaster
// level goes back to where frame 0 starts.
import * as THREE from 'three';
import { ramp, track, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { procMat, setU, studioEnv, loadMesh, NOISE } from '/scenes/3d/lib/mats.js';
import { buildSkeleton } from '/scenes/3d/lib/bones.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.02, 200);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const envCool = studioEnv(renderer), envWarm = studioEnv(renderer, { warm: true });

  // ------------------------------------------------------------------ shots
  const CUTS = [
    ['hook', 0], ['room', A.erupt - 0.2], ['rotb', A.rot - 0.12], ['cave', A.holes - 0.05], ['dig', A.dig - 0.15],
    ['pour', A.pour - 0.15], ['reveal', A.cleared - 0.05], ['bonesS', A.bones - 0.15], ['helix', A.dna - 0.12],
    ['pair', A.figure - 0.2], ['close', A.close - 0.15],
  ];
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];

  // ------------------------------------------------------------------ meshes
  const castM = await loadMesh('cast'), bodyM = await loadMesh('body'), pairM = await loadMesh('pair');
  const META = castM.meta;

  // ------------------------------------------------------------------ materials
  const plasterOpts = { colA: '#b5ab9a', colB: '#e4ddcf', scale: 58, bump: 0.5, rough: 0.9, dustCol: '#a29c93', darkLow: 0.45, transparent: true };
  const ashFloorMat = procMat({ colA: '#3a3836', colB: '#7a7671', scale: 7, bump: 0.6, rough: 0.98, key: 'ashf' });
  const stoneMat = procMat({ colA: '#8e877d', colB: '#d2cbc0', scale: 30, bump: 0.8, rough: 0.9, key: 'stone' });
  const lapilliMat = procMat({ colA: '#2a2827', colB: '#5d5955', scale: 40, bump: 0.9, rough: 0.85, key: 'lap' });
  const boneMat = procMat({ colA: '#b9a27c', colB: '#efe3c8', scale: 70, bump: 0.25, rough: 0.55, darkLow: 0.25, key: 'bone' });
  const flesh = { skinA: '#7a4a36', skinB: '#9a6248', clothA: '#8f7650', clothB: '#b59c70' };

  // ================================================================== STUDIO (origin)
  const studio = new THREE.Group(); scene.add(studio);
  {
    const bg = new THREE.Mesh(new THREE.SphereGeometry(14, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `${NOISE} varying vec3 vP; void main(){ vec3 d = normalize(vP); float n = fbm(d * 7.0) * 0.7 + fbm(d * 26.0) * 0.3;
        vec3 c = mix(vec3(0.012), vec3(0.075, 0.074, 0.072), smoothstep(0.3, 0.8, n)); c *= 0.6 + 0.6 * smoothstep(-0.1, 0.35, d.y) * (1.0 - smoothstep(0.5, 1.0, d.y));
        gl_FragColor = vec4(c, 1.0); }`,
    }));
    bg.position.y = 2; studio.add(bg);
  }
  const sFloor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), ashFloorMat); sFloor.rotation.x = -Math.PI / 2; sFloor.receiveShadow = true; studio.add(sFloor);
  // scattered pumice pebbles
  function pebbles(n, mat, seed, rMin, rMax, area, avoid) {
    const r = mulberry(seed), geo = new THREE.IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const v = V3(pos.getX(i), pos.getY(i), pos.getZ(i)); v.multiplyScalar(0.75 + 0.35 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.2)); pos.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    const im = new THREE.InstancedMesh(geo, mat, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let k = 0;
    while (k < n) {
      const x = (r() - 0.5) * area[0], z = (r() - 0.5) * area[1] + area[2];
      if (avoid && avoid(x, z)) continue;
      const s = rMin + (rMax - rMin) * Math.pow(r(), 2.5);
      e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
      m4.compose(V3(x, s * 0.35, z), q, V3(s, s * (0.5 + 0.4 * r()), s * (0.8 + 0.4 * r()))); im.setMatrixAt(k++, m4);
    }
    im.castShadow = true; im.receiveShadow = true; return im;
  }
  studio.add(pebbles(260, stoneMat, 5, 0.01, 0.04, [7, 7, 0.5], (x, z) => Math.abs(x) < 0.62 && z > -0.5 && z < 0.8));
  // lights
  const sKey = new THREE.SpotLight('#fff4e8', 42, 14, 0.42, 0.7, 1.6); sKey.position.set(-1.6, 4.2, 2.6); sKey.target.position.set(0, 0.4, 0.15);
  sKey.castShadow = true; sKey.shadow.mapSize.set(2048, 2048); sKey.shadow.bias = -0.0003; sKey.shadow.normalBias = 0.01; studio.add(sKey, sKey.target);
  const sRim = new THREE.SpotLight('#cfe0ff', 40, 12, 0.5, 0.8, 1.6); sRim.position.set(2.2, 2.6, -2.4); sRim.target.position.set(0, 0.5, 0.1); studio.add(sRim, sRim.target);
  const sFill = new THREE.HemisphereLight('#9aa4b0', '#2a2622', 0.55); studio.add(sFill);

  // the clear-ash block (a cut-away device) and its edges
  const BLK = { w: 1.12, d: 1.2, cz: 0.14, h: 1.06 };
  const block = new THREE.Group(); studio.add(block);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07,
    envMap: envCool, envMapIntensity: 1.6, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const blockBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glassMat); block.add(blockBox);
  const edgeMat = new THREE.MeshBasicMaterial({ color: '#e8eef2', transparent: true, opacity: 0.5, depthWrite: false });
  const edges = [];
  for (const [sx, sy, sz, ax] of [
    [-1, 0, -1, 'y'], [1, 0, -1, 'y'], [-1, 0, 1, 'y'], [1, 0, 1, 'y'],
    [0, 1, -1, 'x'], [0, 1, 1, 'x'], [0, -1, -1, 'x'], [0, -1, 1, 'x'],
    [-1, 1, 0, 'z'], [1, 1, 0, 'z'], [-1, -1, 0, 'z'], [1, -1, 0, 'z']]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(ax === 'x' ? 1 : 0.004, ax === 'y' ? 1 : 0.004, ax === 'z' ? 1 : 0.004), edgeMat);
    e.userData.s = [sx, sy, sz, ax]; block.add(e); edges.push(e);
  }
  function setBlock(h, op = 1) {
    blockBox.scale.set(BLK.w, h, BLK.d); blockBox.position.set(0, h / 2, BLK.cz);
    for (const e of edges) {
      const [sx, sy, sz, ax] = e.userData.s;
      e.position.set(sx * BLK.w / 2, ax === 'y' ? h / 2 : (sy + 1) / 2 * h, BLK.cz + sz * BLK.d / 2);
      e.scale.set(ax === 'x' ? BLK.w : 1, ax === 'y' ? h : 1, ax === 'z' ? BLK.d : 1);
    }
    glassMat.opacity = 0.07 * op; edgeMat.opacity = 0.5 * op; block.visible = op > 0.002;
  }
  // clipping planes: plaster below the fill line, hollow above it and below the block's top
  const clipFill = new THREE.Plane(V3(0, -1, 0), 0);        // keeps y < fill
  const clipAbove = new THREE.Plane(V3(0, 1, 0), 0);        // keeps y > fill
  const clipTop = new THREE.Plane(V3(0, -1, 0), 2);         // keeps y < top
  const clipBelowTop = new THREE.Plane(V3(0, 1, 0), -2);    // keeps y > top (studio body under dig: unused)
  const plasterS = procMat({ ...plasterOpts, side: THREE.DoubleSide, cap: '#efe8dc', key: 'plS' });
  plasterS.clippingPlanes = [clipFill];
  const castS = new THREE.Mesh(castM.geo, plasterS); castS.renderOrder = 1; castS.castShadow = true; castS.receiveShadow = true; studio.add(castS);
  // the hollow: inner far wall (opaque, dark mirror) + near face (thin glass)
  const hollowBack = new THREE.MeshStandardMaterial({ color: '#8d949a', metalness: 1, roughness: 0.12, envMap: envCool, envMapIntensity: 1.1, side: THREE.BackSide,
    clippingPlanes: [clipAbove, clipTop], transparent: true, opacity: 1 });
  const hollowFront = new THREE.MeshPhysicalMaterial({ color: '#e9eef2', metalness: 0.9, roughness: 0.05, envMap: envCool, envMapIntensity: 2.0,
    transparent: true, opacity: 0.4, depthWrite: false, clippingPlanes: [clipAbove, clipTop], side: THREE.FrontSide });
  for (const m of [hollowBack, hollowFront]) {
    m.userData.u = { uDis: { value: -1 }, uShrink: { value: 0 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uShrink; varying vec3 vWP;\n${NOISE}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 w0 = (modelMatrix*vec4(transformed,1.)).xyz; transformed -= objectNormal * uShrink * (0.3 + vnoise(w0*18.0)); vWP = (modelMatrix*vec4(transformed,1.)).xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uDis; varying vec3 vWP;\n${NOISE}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (uDis > -0.5 && fbm2(vWP*9.0) < uDis) discard;`);
    };
    m.customProgramCacheKey = () => 'hollow' + m.side;
  }
  const hollowB = new THREE.Mesh(castM.geo, hollowBack), hollowF = new THREE.Mesh(castM.geo, hollowFront);
  hollowF.renderOrder = 5; studio.add(hollowB, hollowF);
  // the living person inside the block (rot): skin and wool, dusted with ash, then rotting away
  const bodyS = procMat({ colA: '#777', colB: '#999', scale: 30, bump: 0.25, rough: 0.8, cloth: flesh, dissolveCol: '#2a1d16', dustCol: '#6d6964', key: 'bodyS' });
  const bodyStudio = new THREE.Mesh(bodyM.geo, bodyS); bodyStudio.castShadow = true; studio.add(bodyStudio);
  // skeleton inside the studio cast (close)
  const boneMatS = boneMat;
  const skelS = buildSkeleton(boneMatS); studio.add(skelS);
  // trowel (dig) and a pick (pour: the workmen break in), the bucket and the plaster stream
  const steel = new THREE.MeshStandardMaterial({ color: '#b8bcbf', metalness: 1, roughness: 0.28, envMap: envCool });
  const wood = procMat({ colA: '#4a2e1a', colB: '#7a5232', scale: 40, bump: 0.2, rough: 0.7, key: 'wood' });
  const trowel = new THREE.Group();
  {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.06, 0.02); sh.lineTo(0.0, 0.16); sh.lineTo(-0.06, 0.02); sh.lineTo(0, 0);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: false }), steel); blade.rotation.x = Math.PI; blade.position.y = 0.16; trowel.add(blade);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6), steel); neck.position.set(0, 0.19, 0.02); neck.rotation.x = 0.6; trowel.add(neck);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.11, 12), wood); handle.position.set(0, 0.25, 0.05); handle.rotation.x = 0.3; trowel.add(handle);
    trowel.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  studio.add(trowel);
  const bucket = new THREE.Group();
  {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.18, 28, 1, true), wood); b.material.side = THREE.DoubleSide; bucket.add(b);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), wood); bot.rotation.x = -Math.PI / 2; bot.position.y = -0.09; bucket.add(bot);
    for (const y of [-0.06, 0.06]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.1 + y * 0.12, 0.004, 6, 28), new THREE.MeshStandardMaterial({ color: '#3c3c3c', metalness: 0.8, roughness: 0.5 })); r.rotation.x = Math.PI / 2; r.position.y = y; bucket.add(r); }
    const milk = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.25 })); milk.rotation.x = -Math.PI / 2; milk.position.y = 0.05; bucket.add(milk);
  }
  studio.add(bucket);
  const streamMat = procMat({ colA: '#d9d0c0', colB: '#f6f1e8', scale: 60, bump: 0.3, rough: 0.25, key: 'stream' });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 1, 12, 8), streamMat); studio.add(stream);
  // the light that breaks in from above
  const shaftMat = new THREE.MeshBasicMaterial({ color: '#fff3dc', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.11, 1, 24, 1, true), shaftMat); studio.add(shaft);
  const holeMat = new THREE.MeshBasicMaterial({ color: '#1a1714', transparent: true, opacity: 0, depthWrite: false });
  const holeDisk = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), holeMat); holeDisk.rotation.x = -Math.PI / 2; studio.add(holeDisk);
  const holeLight = new THREE.PointLight('#fff1d8', 0, 1.6, 1.5); studio.add(holeLight);
  // crumbling chunks (dig)
  const chunkN = 160, chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), procMat({ colA: '#6d6964', colB: '#a8a39c', scale: 50, bump: 0.6, key: 'chunk' }), chunkN);
  const chunkSeed = []; { const r = mulberry(31); for (let i = 0; i < chunkN; i++) chunkSeed.push([r(), r(), r(), r(), r()]); }
  chunks.castShadow = true; studio.add(chunks);

  // ================================================================== ROOM (x = 40)
  const room = new THREE.Group(); room.position.set(40, 0, 0); scene.add(room);
  const wallMat = procMat({ colA: '#6e1d16', colB: '#9a3123', scale: 4, bump: 0.25, rough: 0.85, key: 'wall' });
  // flaking: lighter plaster patches where the paint has fallen, via a second layer with alpha holes
  const flakeMat = procMat({ colA: '#b7ab98', colB: '#ddd3c2', scale: 9, bump: 0.7, rough: 0.95, key: 'flake' });
  flakeMat.onBeforeCompile = ((orig) => (sh) => {
    orig(sh);
    sh.fragmentShader = sh.fragmentShader.replace('if (uDissolve > -0.5 && dn < uDissolve) discard;',
      'float fl = 0.55 * fbm(vWPos * 5.0) + 0.45 * fbm(vWPos * 19.0); if (fl < 0.6) discard;');
  })(flakeMat.onBeforeCompile);
  flakeMat.customProgramCacheKey = () => 'flake';
  const wallG = new THREE.Group(); room.add(wallG);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), wallMat); backWall.position.set(0, 1.7, -1.3); backWall.receiveShadow = true; wallG.add(backWall);
  const backFlake = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), flakeMat); backFlake.position.set(0, 1.7, -1.295); wallG.add(backFlake);
  const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), wallMat); sideWall.position.set(-2.2, 1.7, 1.0); sideWall.rotation.y = Math.PI / 2; sideWall.receiveShadow = true; wallG.add(sideWall);
  const sideFlake = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), flakeMat); sideFlake.position.set(-2.195, 1.7, 1.0); sideFlake.rotation.y = Math.PI / 2; wallG.add(sideFlake);
  const dado = new THREE.Mesh(new THREE.BoxGeometry(7, 0.42, 0.02), procMat({ colA: '#141110', colB: '#2a2421', scale: 6, bump: 0.2, rough: 0.8, key: 'dado' })); dado.position.set(0, 0.21, -1.285); wallG.add(dado);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(7, 0.035, 0.03), procMat({ colA: '#b9a982', colB: '#d8c9a4', scale: 20, bump: 0.3, rough: 0.7, key: 'rail' })); rail.position.set(0, 0.44, -1.28); wallG.add(rail);
  const rFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), procMat({ colA: '#6f6b67', colB: '#b8b3ac', scale: 6, bump: 0.6, rough: 0.98, key: 'ashf' }));
  rFloor.rotation.x = -Math.PI / 2; rFloor.receiveShadow = true; room.add(rFloor);
  room.add(pebbles(170, lapilliMat, 9, 0.012, 0.07, [4.2, 3.6, 0.4], (x, z) => (Math.abs(x) < 0.55 && z > -0.55 && z < 0.75) || z < -1.2));
  // the rising / falling ash surface (covers everything below it)
  const ashLevelMat = procMat({ colA: '#5f5b57', colB: '#a9a49d', scale: 9, bump: 0.7, rough: 0.98, key: 'ashf' });
  ashLevelMat.side = THREE.DoubleSide;
  const ashLevel = new THREE.Mesh(new THREE.PlaneGeometry(7, 5, 1, 1), ashLevelMat); ashLevel.rotation.x = -Math.PI / 2; ashLevel.receiveShadow = true; room.add(ashLevel);
  // falling lapilli and ash
  const FALL_N = 700, fallR = mulberry(77), FALL = [];
  for (let i = 0; i < FALL_N; i++) FALL.push([(fallR() - 0.5) * 3.2, (fallR() - 0.5) * 2.4 + 0.2, fallR(), 0.002 + 0.008 * Math.pow(fallR(), 3), fallR()]);
  const falling = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lapilliMat, FALL_N); room.add(falling);
  // lights
  const rKey = new THREE.DirectionalLight('#ffe2c0', 3.2); rKey.position.set(-1.8, 3.4, 2.4); rKey.target.position.set(0, 0.3, 0);
  rKey.castShadow = true; rKey.shadow.mapSize.set(2048, 2048); rKey.shadow.camera.left = -2; rKey.shadow.camera.right = 2; rKey.shadow.camera.top = 2; rKey.shadow.camera.bottom = -2;
  rKey.shadow.bias = -0.0004; rKey.shadow.normalBias = 0.01; room.add(rKey, rKey.target);
  room.add(new THREE.HemisphereLight('#d9c6b0', '#5a3a30', 0.75));
  const rRim = new THREE.SpotLight('#ffd7b0', 18, 8, 0.6, 0.8, 1.5); rRim.position.set(1.8, 2.2, -0.8); rRim.target.position.set(0, 0.4, 0); room.add(rRim, rRim.target);
  // figures in the room
  const bodyR = procMat({ colA: '#777', colB: '#999', scale: 30, bump: 0.25, rough: 0.8, cloth: flesh, dustCol: '#77726c', key: 'bodyR' });
  const bodyRoom = new THREE.Mesh(bodyM.geo, bodyR); bodyRoom.castShadow = true; bodyRoom.receiveShadow = true; room.add(bodyRoom);
  const plasterR = procMat({ ...plasterOpts, transparent: true, key: 'plR' });
  const castRoom = new THREE.Mesh(castM.geo, plasterR); castRoom.castShadow = true; castRoom.receiveShadow = true; room.add(castRoom);
  const skelR = buildSkeleton(boneMat); room.add(skelR);
  const pairMat = procMat({ ...plasterOpts, key: 'pair' });
  const pairMesh = new THREE.Mesh(pairM.geo, pairMat); pairMesh.castShadow = true; pairMesh.receiveShadow = true; room.add(pairMesh);
  const gold = new THREE.MeshStandardMaterial({ color: '#e3b04b', metalness: 1, roughness: 0.22, envMap: envWarm, envMapIntensity: 1.6, emissive: '#5a3a08', emissiveIntensity: 0 });
  const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 12, 40), gold);
  {
    const w = V3(...META.pairWrist), e = V3(...META.pairElbow), dir = w.clone().sub(e).normalize();
    bracelet.position.copy(w).addScaledVector(dir, -0.015);
    bracelet.quaternion.setFromUnitVectors(V3(0, 0, 1), dir);
  }
  room.add(bracelet);
  // the DNA helix rising out of the skull
  const helix = new THREE.Group(); room.add(helix);
  const dnaMat = new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.35, emissive: '#e8c77a', emissiveIntensity: 0.6, envMap: envWarm });
  const rungMat = new THREE.MeshStandardMaterial({ color: '#e0533a', roughness: 0.4, emissive: '#e0533a', emissiveIntensity: 0.5 });
  const HN = 42, helixParts = [];
  for (let i = 0; i < HN; i++) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), dnaMat), b = a.clone();
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 1, 6), i % 3 === 0 ? rungMat : dnaMat);
    helix.add(a, b, r); helixParts.push([a, b, r]);
  }
  const hStrand = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), dnaMat); helix.add(m); return m; });

  // ================================================================== CAVE (y = -60): the hollow underground, cut in half
  const cave = new THREE.Group(); cave.position.set(0, -60, 0); scene.add(cave);
  const cutX = new THREE.Plane(V3(-1, 0, 0), 0);             // keeps x < 0 (the camera looks from +x)
  const strataMat = procMat({ colA: '#575049', colB: '#857c71', scale: 14, bump: 0.5, rough: 0.97, side: THREE.DoubleSide, cap: '#777', strata: true, key: 'strata' });
  setU(strataMat, 'uCapN', V3(1, 0, 0));
  strataMat.clippingPlanes = [cutX];
  const ground = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 3), strataMat); cave.add(ground);
  const moldMat = procMat({ colA: '#4c4743', colB: '#6f6961', scale: 70, bump: 0.9, rough: 0.95, side: THREE.DoubleSide, darkLow: 0.0, key: 'mold' });
  moldMat.clippingPlanes = [cutX];
  const caveMesh = new THREE.Mesh(castM.geo, moldMat); caveMesh.receiveShadow = true; cave.add(caveMesh);
  const gKey = new THREE.DirectionalLight('#fff0dc', 2.4); gKey.position.set(2.5, 2.2, 1.6); gKey.target.position.set(0, 0.4, 0); cave.add(gKey, gKey.target);
  gKey.castShadow = true; gKey.shadow.mapSize.set(2048, 2048); gKey.shadow.camera.left = -1.5; gKey.shadow.camera.right = 1.5; gKey.shadow.camera.top = 1.5; gKey.shadow.camera.bottom = -1.5; gKey.shadow.bias = -0.0004;
  cave.add(new THREE.HemisphereLight('#bfb8ae', '#3a332c', 0.45));
  const caveFill = new THREE.PointLight('#ffe6c4', 0.0, 1.2, 1.5); cave.add(caveFill);
  const gSky = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ color: '#2b2622' })); gSky.position.set(-1.6, 2.4, 0); gSky.rotation.y = Math.PI / 2; cave.add(gSky);

  // ================================================================== timelines
  const SETS = { studio, room, cave };
  const SET_OF = { hook: 'studio', room: 'room', rotb: 'studio', cave: 'cave', dig: 'studio', pour: 'studio', reveal: 'room', bonesS: 'room', helix: 'room', pair: 'room', close: 'studio' };

  // plaster level in the studio, 0..1 of the figure's height (0.95 m)
  const FIG_H = 0.95;
  const hookFill = (t) => 0.04 + 0.012 * t + 0.33 * ramp(t, A.fill - 0.3, A.hook_end + 0.4, ease.inOut);
  function fillAt(t, shot) {
    if (shot === 'hook') return hookFill(t);
    if (shot === 'pour') return ramp(t, A.liquid + 0.2, A.hardened2 + 0.4, ease.inOut);
    if (shot === 'close') return lerp(1.0, hookFill(t - D), ramp(t, A.inside2 - 0.3, D - 0.25, ease.inOut));
    return 0;
  }
  // the hook camera (also the close camera, so the loop is seamless)
  function hookCam(t) {
    const a = -0.42 + 0.016 * t, r = 2.35 - 0.01 * t, y = 1.0 - 0.003 * t;
    return { pos: V3(Math.sin(a) * r, y, BLK.cz + Math.cos(a) * r), tgt: V3(0, 0.5, BLK.cz), fov: 36 };
  }
  function cameraFor(s, t) {
    const u = (a, b) => ramp(t, a, b, ease.inOut);
    switch (s) {
      case 'hook': return hookCam(t);
      case 'close': return hookCam(t - D);
      case 'room': { const k = u(startOf('room'), A.rot), h = u(A.hotash - 0.8, A.sethard + 0.6); return { pos: V3(lerp(1.35, 0.9, k), lerp(0.6, 0.85, k) + 1.1 * h, lerp(2.7, 2.35, k)), tgt: V3(0, lerp(0.4, 0.45, k) + 0.45 * h, 0), fov: 36 }; }
      case 'rotb': { const k = u(startOf('rotb'), A.holes); return { pos: V3(lerp(-0.9, -0.35, k), lerp(0.85, 0.78, k), lerp(1.75, 1.15, k)), tgt: V3(0, lerp(0.48, 0.58, k), 0.1), fov: 34 }; }
      case 'cave': { const k = u(startOf('cave'), A.rot_end + 0.6); return { pos: V3(lerp(2.9, 2.2, k), lerp(0.75, 0.6, k), lerp(0.45, 0.2, k)), tgt: V3(0, lerp(0.55, 0.45, k), lerp(0.1, 0.05, k)), fov: 36 }; }
      case 'dig': { const k = u(startOf('dig'), A.dig_end); return { pos: V3(lerp(1.55, 1.25, k), lerp(1.75, 1.45, k), lerp(1.9, 1.75, k)), tgt: V3(0, lerp(0.7, 0.55, k), BLK.cz), fov: 36 }; }
      case 'pour': { const k = u(startOf('pour'), A.cleared); return { pos: V3(lerp(-0.55, 0.45, k), lerp(0.75, 1.25, k), BLK.cz + lerp(2.3, 2.15, k)), tgt: V3(0, lerp(0.55, 0.62, k), BLK.cz), fov: 36 }; }
      case 'reveal': { const k = u(startOf('reveal'), A.bones); return { pos: V3(lerp(-0.2, 0.3, k), lerp(1.25, 0.75, k), lerp(2.9, 2.35, k)), tgt: V3(0, lerp(0.5, 0.42, k), 0), fov: 36 }; }
      case 'bonesS': { const k = u(startOf('bonesS'), A.dna); const a = lerp(0.75, 0.4, k), r = lerp(2.3, 1.95, k); return { pos: V3(Math.sin(a) * r, lerp(0.95, 0.8, k), Math.cos(a) * r), tgt: V3(0, 0.44, 0.02), fov: 36 }; }
      case 'helix': { const k = u(startOf('helix'), A.figure); return { pos: V3(lerp(0.75, 0.5, k), lerp(0.95, 1.1, k), lerp(1.25, 1.0, k)), tgt: V3(0, lerp(0.82, 1.0, k), 0.12), fov: 34 }; }
      case 'pair': { const k = u(startOf('pair'), A.close); return { pos: V3(lerp(-1.1, -0.6, k), lerp(1.0, 0.85, k), lerp(2.7, 2.15, k)), tgt: V3(lerp(0.0, -0.05, k), lerp(0.46, 0.44, k), 0.1), fov: 36 }; }
    }
    return hookCam(t);
  }

  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  let lastShot = null;
  function update(t, { frameT } = {}) {
    const ft = frameT ?? t;
    const shot = shotAt(ft), set = SET_OF[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === set;
    renderer.setClearColor(new THREE.Color(set === 'cave' ? '#050505' : P.bg), 1);
    scene.environment = set === 'room' ? envWarm : envCool;

    if (set === 'studio') studioUpdate(t, shot);
    if (set === 'room') roomUpdate(t, shot);
    if (set === 'cave') caveUpdate(t);

    const c = cameraFor(shot, t);
    const off = SETS[set].position;
    camera.position.copy(c.pos).add(off); camera.up.set(0, 1, 0); camera.lookAt(c.tgt.clone().add(off));
    if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
    overlays(ft, shot);
    lastShot = shot;
  }

  function studioUpdate(t, shot) {
    const fill = fillAt(t, shot), fy = fill * FIG_H;
    clipFill.constant = fy; clipAbove.constant = -fy;
    // defaults
    let blockH = BLK.h, blockOp = 1, top = 5, hollowOp = 1, body = false, plasterVis = true, plOp = 1, skel = false, wet = 0;
    setU(plasterS, 'uWet', 0); setU(plasterS, 'uOpacity', 1); setU(plasterS, 'uFres', 0);
    plasterS.depthWrite = true;
    trowel.visible = false; bucket.visible = false; stream.visible = false; chunks.visible = false; shaftMat.opacity = 0; holeMat.opacity = 0; holeLight.intensity = 0;
    hollowBack.userData.u.uDis.value = -1; hollowFront.userData.u.uDis.value = -1; hollowBack.userData.u.uShrink.value = 0; hollowFront.userData.u.uShrink.value = 0;
    if (shot === 'hook') {
      wet = 0.6;
    } else if (shot === 'rotb') {
      body = true;
      const k = ramp(t, A.rotted - 0.4, A.held + 0.2, ease.inOut);
      setU(bodyS, 'uDissolve', k > 0 ? lerp(-0.05, 1.02, k) : -1);
      setU(bodyS, 'uShrink', 0.012 * k);
      setU(bodyS, 'uDust', 0.35);
      hollowOp = ramp(t, A.rotted, A.held + 0.3);
      plasterVis = false;
    } else if (shot === 'dig') {
      plasterVis = false;
      // trowel: comes down on "dig up", scrapes the ash away while the block's top goes down
      const k1 = ramp(t, A.dighole - 0.6, A.dighole + 0.3, ease.out), k2 = ramp(t, A.clearing - 0.2, A.destroys + 0.6, ease.inOut);
      blockH = lerp(BLK.h, 0.58, k2); top = blockH;
      trowel.visible = t < A.onlything + 0.8;
      const sw = Math.sin(t * 7.5) * 0.09 * k2 * (1 - ramp(t, A.destroys + 0.5, A.onlything + 0.6));
      trowel.position.set(lerp(0.35, 0.05, k1) + sw, lerp(1.5, blockH - 0.005, k1) + 0.02 * Math.abs(Math.sin(t * 7.5)) * k2, BLK.cz + lerp(0.2, 0.12, k1));
      trowel.rotation.set(-0.35 + 0.25 * Math.sin(t * 7.5) * k2, 0.4, 0.25);
      trowel.position.y += ramp(t, A.destroys + 0.5, A.onlything + 0.8, ease.in) * 1.2;
      // the hollow loses its shape: walls sag and crumble from the top down
      const c = ramp(t, A.destroys - 0.15, A.dig_end - 0.2, ease.inOut);
      hollowBack.userData.u.uShrink.value = hollowFront.userData.u.uShrink.value = 0.035 * c;
      hollowBack.userData.u.uDis.value = hollowFront.userData.u.uDis.value = c > 0 ? lerp(-0.05, 0.85, c) : -1;
      chunks.visible = c > 0 || k2 > 0.4;
      for (let i = 0; i < chunkN; i++) {
        const [a, b, cc, d, e] = chunkSeed[i];
        const t0 = A.clearing + a * (A.dig_end - A.clearing), age = Math.max(0, t - t0);
        const x = (b - 0.5) * 0.5, z = BLK.cz + (cc - 0.5) * 0.45, y0 = blockH - 0.02 - d * 0.1;
        const y = Math.max(0.01 + e * 0.04, y0 - 2.5 * age * age);
        const s = age > 0 ? 0.006 + 0.016 * e : 0;
        tmpE.set(a * 9 + age * 3, b * 9, cc * 9); tmpQ.setFromEuler(tmpE);
        tmpM.compose(V3(x, y, z), tmpQ, V3(s, s * 0.7, s)); chunks.setMatrixAt(i, tmpM);
      }
      chunks.instanceMatrix.needsUpdate = true;
    } else if (shot === 'pour') {
      // workmen break in: a pick through the top, light falls in, then plaster pours from a bucket
      const kb = ramp(t, A.broke - 0.1, A.broke + 0.5, ease.out);
      holeDisk.position.set(0, BLK.h + 0.002, 0.0); holeMat.opacity = 0.9 * kb;
      shaft.position.set(0, (BLK.h + 0.62) / 2, 0.0); shaft.scale.set(1, BLK.h - 0.62 + 0.01, 1);
      shaftMat.opacity = 0.16 * kb * (1 - 0.6 * ramp(t, A.liquid, A.hardened2));
      holeLight.position.set(0, 0.8, 0.05); holeLight.intensity = 2.5 * kb;
      trowel.visible = t > A.workmen - 0.8 && t < A.broke + 0.9;
      const kt = ramp(t, A.workmen - 0.8, A.broke, ease.in);
      trowel.position.set(0.05, lerp(1.6, BLK.h - 0.01, kt) + ramp(t, A.broke + 0.1, A.broke + 0.9, ease.in) * 0.9, 0.04);
      trowel.rotation.set(0.1, 0.3, 0);
      const kB = ramp(t, A.fiorelli + 0.6, A.liquid - 0.1, ease.inOut), tilt = ramp(t, A.liquid - 0.5, A.liquid + 0.1, ease.inOut);
      const out = ramp(t, A.hardened2 + 0.3, A.cleared - 0.1, ease.in);
      bucket.visible = kB > 0 && out < 1;
      bucket.position.set(0.16, lerp(1.7, 1.24, kB) + out * 0.8, 0.0); bucket.rotation.set(0, 0, 0.0 + 1.25 * tilt * (1 - out));
      const sOn = t > A.liquid - 0.05 && t < A.hardened2 + 0.45;
      stream.visible = sOn;
      if (sOn) {
        const y0 = 1.2, y1 = Math.max(fy, 0.02), L = y0 - y1;
        stream.position.set(0.02, (y0 + y1) / 2, 0.0); stream.scale.set(1 - 0.6 * ramp(t, A.hardened2, A.hardened2 + 0.45), L, 1);
      }
      wet = 1 - ramp(t, A.hardened2 + 0.2, A.cleared - 0.2);
      blockOp = 1 - ramp(t, A.cleared - 0.6, A.cleared - 0.05);
    } else if (shot === 'close') {
      wet = 0;
      // the full cast turns clear on its bones on "their own bones", then goes back to the hollow of frame 0
      const k = ramp(t, A.tookbones - 0.2, A.tookbones + 0.4) * (1 - ramp(t, A.inside2 - 0.5, A.inside2));
      if (k > 0) { plasterS.depthWrite = false; setU(plasterS, 'uOpacity', lerp(1, 0.2, k)); setU(plasterS, 'uFres', k); }
      skel = k > 0.01;
    }
    setU(plasterS, 'uWet', wet);
    setBlock(blockH, blockOp);
    clipTop.constant = top;
    castS.visible = plasterVis && fy > 0.002;
    hollowBack.opacity = hollowOp; hollowFront.opacity = 0.4 * hollowOp * blockOp; hollowBack.opacity = hollowOp * blockOp;
    hollowB.visible = hollowF.visible = hollowOp * blockOp > 0.01;
    bodyStudio.visible = body;
    skelS.visible = skel;
    sFloor.visible = true;
  }

  function roomUpdate(t, shot) {
    bodyRoom.visible = shot === 'room';
    castRoom.visible = shot === 'reveal' || shot === 'bonesS' || shot === 'helix';
    pairMesh.visible = bracelet.visible = shot === 'pair';
    skelR.visible = false; helix.visible = false; falling.visible = false;
    plasterR.depthWrite = true; setU(plasterR, 'uOpacity', 1); setU(plasterR, 'uFres', 0); setU(plasterR, 'uGlow', 0);
    let level = -0.01;
    if (shot === 'room') {
      // ash falls and buries the person (79): the surface rises, dust settles on every upward face
      const k = ramp(t, A.hotash - 0.6, A.sethard + 0.4, ease.inOut);
      level = lerp(-0.01, 1.0, k);
      setU(bodyR, 'uDust', 0.15 + 1.1 * ramp(t, startOf('room'), A.sethard));
      falling.visible = true;
      const rate = 0.25 + 0.75 * ramp(t, A.vesuvius, A.hotash);
      for (let i = 0; i < FALL_N; i++) {
        const [x, z, ph, s, sp] = FALL[i];
        const H = 3.0, v = 0.9 + 1.3 * sp, y = H - ((t * v + ph * H) % H);
        const vis = (i / FALL_N) < rate ? 1 : 0;
        tmpE.set(t * 3 + i, i, t * 2); tmpQ.setFromEuler(tmpE);
        tmpM.compose(V3(x, Math.max(y, level), z), tmpQ, V3(s * vis, s * vis, s * vis)); falling.setMatrixAt(i, tmpM);
      }
      falling.instanceMatrix.needsUpdate = true;
    } else if (shot === 'reveal') {
      // the ash is cleared off the cast
      level = lerp(1.0, -0.01, ramp(t, startOf('reveal'), A.person1 + 0.2, ease.inOut));
      setU(plasterR, 'uDust', lerp(1.2, 0.12, ramp(t, A.uncovered - 0.4, A.person1 + 0.6)));
    } else if (shot === 'bonesS' || shot === 'helix') {
      setU(plasterR, 'uDust', 0.12);
      const k = shot === 'helix' ? 1 : ramp(t, A.bonesin - 0.2, A.bonesin + 0.6);
      if (k > 0) { plasterR.depthWrite = false; setU(plasterR, 'uOpacity', lerp(1, 0.16, k)); setU(plasterR, 'uFres', k); }
      skelR.visible = k > 0.01;
      setU(boneMat, 'uGlow', shot === 'bonesS' ? 0.25 * ramp(t, A.setaround, A.left) : 0.0);
      if (shot === 'helix') {
        helix.visible = true;
        const grow = ramp(t, A.dnaw - 0.5, A.figure - 0.3, ease.out);
        const base = V3(0, 0.79, 0.12);
        const turns = 3.2, Hh = 0.45 * grow, R = 0.03, rot = t * 1.4;
        const s0 = [], s1 = [];
        for (let i = 0; i < HN; i++) {
          const f = i / (HN - 1), a = rot + f * turns * Math.PI * 2, y = base.y + f * Hh;
          const p0 = V3(Math.cos(a) * R, y, base.z + Math.sin(a) * R), p1 = V3(Math.cos(a + Math.PI) * R, y, base.z + Math.sin(a + Math.PI) * R);
          const [ma, mb, mr] = helixParts[i];
          ma.position.copy(p0); mb.position.copy(p1);
          const d = p1.clone().sub(p0);
          mr.position.copy(p0).addScaledVector(d, 0.5); mr.scale.set(1, d.length(), 1); mr.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
          const on = grow > 0.02 ? 1 : 0; ma.visible = mb.visible = mr.visible = on > 0;
          s0.push(p0); s1.push(p1);
        }
        if (grow > 0.02) for (const [m, pts] of [[hStrand[0], s0], [hStrand[1], s1]]) { m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.004, 6); }
        setU(boneMat, 'uGlow', 0.3);
      }
    } else if (shot === 'pair') {
      setU(pairMat, 'uDust', 0.15);
      gold.emissiveIntensity = 0.9 * Math.max(0, Math.sin(Math.PI * clamp01((t - A.figure + 0.1) / 1.6)));
    }
    ashLevel.position.y = level; ashLevel.visible = level > 0;
    setU(ashLevelMat, 'uDust', 0);
  }

  function caveUpdate(t) {
    // the ground grows over the hollow as the centuries pass
    const k = ramp(t, startOf('cave'), A.rot_end + 0.3, ease.inOut);
    const top = lerp(1.25, 1.75, k);
    ground.scale.set(1, (top + 1.1) / 2.4, 1); ground.position.set(-1.5 + 1.5, (top - 1.1) / 2, 0);
    setU(strataMat, 'uTopY', top - 60);
    caveFill.position.set(-0.05, 0.45, 0.0); caveFill.intensity = 0.0;
  }

  // ================================================================== overlays
  const el = {};
  el.plate = ov.el('', 'plate');
  el.empty = ov.el('EMPTY', 't huge');
  el.cut = ov.el('CLEAR ASH: A CUT-AWAY VIEW', 't label');
  el.y79 = ov.el('79 AD', 't big');
  el.vesu = ov.el('VESUVIUS ERUPTS', 't label');
  el.y1800 = ov.el('1,800 YEARS', 't mid');
  el.under = ov.el('A HOLLOW UNDERGROUND', 't label');
  el.y1863 = ov.el('1863', 't big');
  el.fio = ov.el('GIUSEPPE FIORELLI', 't small');
  el.fioL = ov.el('ARCHAEOLOGIST', 't label');
  el.still = ov.el('STILL INSIDE', 't mid');
  el.y2024 = ov.el('2024', 't big');
  el.dnaL = ov.el('DNA FROM THE BONES', 't label');
  el.mother = ov.el('<span class="strike">MOTHER?</span>', 't mid');
  el.man = ov.el('A MAN', 't mid acc');
  el.notrel = ov.el('NOT RELATED', 't small');
  const fadeWin = (t, a, b, f = 0.25) => ramp(t, a, a + f, ease.out) * (1 - ramp(t, b - f, b, ease.in));
  const pop = (t, a) => 1 + 0.12 * (1 - ramp(t, a, a + 0.35, ease.out));
  function place(e, x, y, op, sc = 1) { ov.place(e, x, y, { anchor: 'c', opacity: op }); if (sc !== 1) e.style.transform += ` scale(${sc.toFixed(3)})`; }
  function overlays(t, s) {
    if (Q.has('cover')) { for (const e of Object.values(el)) e.style.opacity = 0; return; }
    const top = Math.max(fadeWin(t, A.flesh - 0.2, A.until1), fadeWin(t, A.y79 - 0.1, A.sethard + 0.4), fadeWin(t, A.y1800 - 0.1, A.rot_end + 0.3),
      fadeWin(t, A.y1863 - 0.1, A.cleared - 0.1), fadeWin(t, A.bonesin - 0.1, A.bones_end + 0.3), fadeWin(t, A.y2024 - 0.1, A.figure - 0.25),
      fadeWin(t, A.mother - 0.1, A.close - 0.2));
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.8 * top });
    place(el.empty, 540, 420, fadeWin(t, A.flesh - 0.2, A.until1), pop(t, A.flesh - 0.2));
    const cutOn = Math.max(fadeWin(t, 0.0001 + A.statues, A.until1, 0.3), s === 'rotb' ? fadeWin(t, startOf('rotb') + 0.3, A.holes - 0.1) : 0,
      s === 'pour' ? fadeWin(t, startOf('pour') + 0.3, A.liquid) : 0);
    place(el.cut, 540, 1600, 0.85 * cutOn);
    place(el.y79, 540, 380, fadeWin(t, A.y79 - 0.1, A.sethard + 0.4), pop(t, A.y79 - 0.1));
    place(el.vesu, 540, 490, fadeWin(t, A.y79 + 0.1, A.sethard + 0.4));
    place(el.y1800, 540, 400, fadeWin(t, A.y1800 - 0.1, A.rot_end + 0.3), pop(t, A.y1800 - 0.1));
    place(el.under, 540, 490, fadeWin(t, A.y1800 + 0.1, A.rot_end + 0.3));
    place(el.y1863, 540, 360, fadeWin(t, A.y1863 - 0.1, A.cleared - 0.1), pop(t, A.y1863 - 0.1));
    place(el.fio, 540, 480, fadeWin(t, A.fiorelli - 0.1, A.cleared - 0.1));
    place(el.fioL, 540, 555, fadeWin(t, A.fiorelli, A.cleared - 0.1));
    place(el.still, 540, 400, fadeWin(t, A.bonesin - 0.1, A.bones_end + 0.3), pop(t, A.bonesin - 0.1));
    place(el.y2024, 540, 360, fadeWin(t, A.y2024 - 0.1, A.figure - 0.25), pop(t, A.y2024 - 0.1));
    place(el.dnaL, 540, 470, fadeWin(t, A.dnaw - 0.1, A.figure - 0.25));
    place(el.mother, 540, 330, fadeWin(t, A.mother - 0.1, A.close - 0.2), pop(t, A.mother - 0.1));
    const st = ramp(t, A.aman - 0.05, A.aman + 0.35, ease.out);
    const sp = el.mother.querySelector('.strike'); sp.style.setProperty('--sw', `${(st * sp.offsetWidth).toFixed(1)}px`);
    place(el.man, 540, 440, fadeWin(t, A.aman - 0.05, A.close - 0.2), pop(t, A.aman - 0.05));
    place(el.notrel, 540, 535, fadeWin(t, A.related - 0.05, A.close - 0.2));
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = { cam: (t) => { const s = shotAt(t); const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray(), tgt: c.tgt.toArray() }; } };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.024, vignette: 0.32, exposure: 1.0, bloom: 0.12, bloomThreshold: 1.2, bg: P.bg },
    blurSamples(t) {
      const s = shotAt(t);
      if (s === 'room' || s === 'dig' || (s === 'pour' && t > A.liquid - 0.6 && t < A.hardened2 + 0.5)) return Math.max(1, Number(Q.get('blur') ?? 2));
      return 1;
    },
    look() { return {}; },
  };
}
