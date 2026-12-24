// tools/bake_rock.js -- node tools/bake_rock.js  -> assets/rock_albedo.webp, assets/rock_normal.webp (about 20 s)
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const r = spawnSync('node', ['tools/capture.js', 'eval', '0', 'window.bakeRock()'], { cwd: ROOT, env: { ...process.env, Q: 'scene=BakeRock' }, maxBuffer: 1 << 28, encoding: 'utf8' });
const urls = [...r.stdout.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)].map((m) => m[1]);
if (urls.length !== 2) { console.error(r.stdout.slice(0, 2000), r.stderr.slice(0, 2000)); process.exit(1); }
['rock_albedo', 'rock_normal'].forEach((n, i) => { const b = Buffer.from(urls[i], 'base64'); fs.writeFileSync(path.join(ROOT, 'assets', n + '.webp'), b); console.log(`  assets/${n}.webp ${(b.length / 1e6).toFixed(1)} MB`); });
