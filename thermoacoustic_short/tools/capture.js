// tools/capture.js -- render the scene frame-exactly with headless Chromium (Linux port of the chess Short's capture).
//
//   node tools/capture.js stills 0 3.5 20          PNG stills -> renders/stills/
//   node tools/capture.js render --workers 3        full render -> renders/scene.mp4
//   node tools/capture.js range f0 f1 out.mp4       (one worker)
//   node tools/capture.js type f0 f1 out.mov        the lettering alone, with its transparency (Q=type=only&layer=caps|titles)
//   node tools/capture.js cost [t ...]              seconds a frame in every shot, four browsers at once, and the whole render's time
//
// Each frame: window.setTime(frame / fps) -> CDP screenshot (PNG) -> ffmpeg stdin (x264 CRF 12, BT.709).
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SCENE = JSON.parse(fs.readFileSync(path.join(ROOT, 'renders/cache/scene.json'), 'utf8'));
const FPS = SCENE.fps, FRAMES = SCENE.frames;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.exr': 'application/octet-stream' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, resp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      fs.readFile(p, (err, buf) => {
        if (err) { resp.writeHead(404); resp.end(); return; }
        resp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        resp.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

async function open() {
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|program not valid|too many errors/.test(m.text())) console.log(`    [page ${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => console.log(`    [page exception] ${e}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/scenes/web/player.html?${process.env.Q || ''}`);
  await page.waitForFunction('window.ready === true || window.bootError !== undefined', null, { timeout: 300000 });
  const err = await page.evaluate('window.bootError');
  if (err) throw new Error(`scene failed to boot:\n${err}`);
  const cdp = await page.context().newCDPSession(page);
  return { srv, browser, page, cdp };
}

async function shot(cdp) {
  const r = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
  return Buffer.from(r.data, 'base64');
}

function encoder(out) {
  return spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-f', 'image2pipe', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium',
    '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), out],
  { stdio: ['pipe', 'inherit', 'inherit'] });
}

async function stills(times) {
  const { srv, browser, page, cdp } = await open();
  if ((process.env.Q||'').includes('type=only')) await cdp.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const dir = path.join(ROOT, process.env.STILLS || 'renders/stills');
  fs.mkdirSync(dir, { recursive: true });
  console.log(`  renderer: ${await page.evaluate('window.glInfo')}`);
  for (const t of times) {
    const t0 = Date.now();
    await page.evaluate(`window.setTime(${t})`);
    const png = await shot(cdp);
    const f = path.join(dir, `${process.env.PFX || 't'}${t.toFixed(2).padStart(6, '0')}.png`);
    fs.writeFileSync(f, png);
    console.log(`  ${path.relative(ROOT, f)}  (${Date.now() - t0} ms)`);
  }
  const bad = await page.evaluate('window.shaderErrors ? window.shaderErrors() : []'); if (bad.length) console.log('  SHADER ERRORS\n' + bad.join('\n'));
  await browser.close(); srv.close();
}

async function range(f0, f1, out) {
  const { srv, browser, page, cdp } = await open();
  const ff = encoder(out);
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    await page.evaluate(`window.setTime(${f / FPS})`);
    const png = await shot(cdp);
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((f - f0) % 100 === 99) {
      const rate = (f - f0 + 1) / ((Date.now() - t0) / 1000);
      console.log(`    worker ${f0}-${f1}: ${f - f0 + 1}/${f1 - f0} (${rate.toFixed(2)} fps)`);
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close(); srv.close();
}

async function type(f0, f1, out) {
  const { srv, browser, page, cdp } = await open(); await page.evaluate('document.fonts.ready');
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-f', 'image2pipe', '-i', '-', '-c:v', 'qtrle', '-pix_fmt', 'argb', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  // A still title need only be rasterized again when its DOM actually changes.
  let last=null, png;
  for(let f=f0;f<f1;++f){
    const key=await page.evaluate(async t=>{
      await window.setTime(t);
      const svg=document.getElementById('leaders');
      return Array.from(document.querySelectorAll('.t')).filter(o=>+o.style.opacity>0)
        .map(o=>[o.innerHTML,o.style.cssText].join('|')).join('')+
        Array.from(svg.children).filter(o=>+o.getAttribute('opacity')>0).map(o=>o.outerHTML).join('');
    }, f/FPS);
    if(last!==key){ png=await shot(cdp);last=key; }
    if (!ff.stdin.write(png)) await new Promise(r=>ff.stdin.once('drain',r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await browser.close(); srv.close();
}

async function render(workers, f0 = 0, f1 = FRAMES) {
  const segDir = path.join(ROOT, 'renders/frames');
  fs.mkdirSync(segDir, { recursive: true });
  const n = f1 - f0;
  const bounds = Array.from({ length: workers + 1 }, (_, i) => f0 + Math.round(i * n / workers));
  const segs = [];
  const t0 = Date.now();
  console.log(`  ${n} frames on ${workers} workers`);
  await Promise.all(Array.from({ length: workers }, (_, i) => new Promise((res, rej) => {
    const seg = path.join(segDir, `seg${String(i).padStart(2, '0')}.mp4`);
    segs.push(seg);
    const p = spawn(process.execPath, [__filename, 'range', String(bounds[i]), String(bounds[i + 1]), seg], { stdio: 'inherit' });
    p.on('close', (c) => (c ? rej(new Error(`worker ${i} failed`)) : res()));
  })));
  segs.sort();
  const list = path.join(segDir, 'segments.txt');
  fs.writeFileSync(list, segs.map((s) => `file '${s}'\n`).join(''));
  const out = path.join(ROOT, process.env.OUT || 'renders/scene.mp4');
  await new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out],
    { stdio: 'inherit' }).on('close', (c) => (c ? rej(new Error('concat failed')) : res())));
  const dt = (Date.now() - t0) / 1000;
  console.log(`  -> ${path.relative(ROOT, out)}  (${dt.toFixed(0)} s wall, ${(n / dt).toFixed(2)} frames/s)`);
}

(async () => {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'stills') await stills(a.map(Number));
  else if (cmd === 'bench') {
    const { srv, browser, page, cdp } = await open();
    for (const t of a.map(Number)) {
      let t0 = Date.now();
      await page.evaluate(`window.setTime(${t})`);
      const t1 = Date.now();
      await page.evaluate(`new Promise(r => requestAnimationFrame(() => r()))`);
      const t2 = Date.now();
      const png = await shot(cdp);
      const t3 = Date.now();
      const r2 = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 100, optimizeForSpeed: true });
      const t4 = Date.now();
      console.log(`  t=${t}: setTime ${t1 - t0} ms, raf ${t2 - t1} ms, png ${t3 - t2} ms (${png.length >> 10} KB), jpeg ${t4 - t3} ms`);
    }
    await browser.close(); srv.close();
  }
  else if (cmd === 'cost') {                       // run it with the Q of the real render, before the real render
    const cuts = SCENE.shots.cuts.map(([name, t], i, L) => [name, t, i + 1 < L.length ? L[i + 1][1] : FRAMES / FPS]);
    const jobs = (a.length ? a.map(Number) : cuts.map(([, p, q]) => (p + q) / 2)).map((t) => [t, cuts.findLast((c) => c[1] <= t + 1e-6)]);
    const next = [...jobs], sum = {}, W = 4;
    await Promise.all(Array.from({ length: W }, async () => {
      const { srv, browser, page, cdp } = await open();
      for (let j; (j = next.shift());) {
        const [t, [name]] = j; await page.evaluate(`window.setTime(${t})`); await shot(cdp);      // the first one builds the set and its shaders
        const t0 = Date.now(); await page.evaluate(`window.setTime(${t + 1 / FPS})`); await shot(cdp);
        (sum[name] ??= []).push((Date.now() - t0) / 1000); console.log(`  ${name.padEnd(12)} t=${t.toFixed(2)}  ${sum[name].at(-1).toFixed(1)} s a frame`);
      }
      await browser.close(); srv.close();
    }));
    let all = 0; for (const [name, p, q] of cuts) if (sum[name]) all += sum[name].reduce((x, y) => x + y) / sum[name].length * (q - p) * FPS / W;
    console.log(`  these ${Object.keys(sum).length} of ${cuts.length} shots: about ${(all / 60).toFixed(0)} min with ${W} workers`);
  }
  else if (cmd === 'eval') {                       // node tools/capture.js eval <t> "<js expression>"
    const { srv, browser, page } = await open();
    await page.evaluate(`window.setTime(${Number(a[0])})`);
    console.log(JSON.stringify(await page.evaluate(a[1]), null, 1));
    await browser.close(); srv.close();
  }
  else if (cmd === 'type') await type(Number(a[0]), Number(a[1]), a[2]);
  else if (cmd === 'range') await range(Number(a[0]), Number(a[1]), a[2]);
  else if (cmd === 'render') {
    const w = a.includes('--workers') ? Number(a[a.indexOf('--workers') + 1]) : 3;
    await render(w);
  }
  else if (cmd === 'preview') {                    // node tools/capture.js preview <step> <out.mp4> [workers]: every step-th frame
    const step = Number(a[0]), out = a[1], w = Number(a[2] || 3);
    const frames = []; for (let f = 0; f < FRAMES; f += step) frames.push(f);
    const dir = path.join(ROOT, 'renders/preview/frames'); fs.mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    await Promise.all(Array.from({ length: w }, async (_, k) => {
      const { srv, browser, page, cdp } = await open();
      for (let i = k; i < frames.length; i += w) {
        await page.evaluate(`window.setTime(${frames[i] / FPS})`);
        fs.writeFileSync(path.join(dir, `p${String(i).padStart(5, '0')}.png`), await shot(cdp));
        if (i % 60 === k) console.log(`    preview ${i}/${frames.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      }
      await browser.close(); srv.close();
    }));
    await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS / step), '-i', path.join(dir, 'p%05d.png'),
      '-i', path.join(ROOT, 'audio/voice.wav'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out], { stdio: 'inherit' }).on('close', r));
    console.log(`  ${out}`);
  }
  else throw new Error('usage: stills | render | range | cost | eval | preview');
})().catch((e) => { console.error(e); process.exit(1); });
