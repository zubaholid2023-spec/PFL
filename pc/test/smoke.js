// CORS sarlavhasiz serverdan pleylist, HLS va TS oqimlarini ochib ko'radi
const { _electron } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const media = path.join(__dirname, 'media');
(async () => {
  const srv = http.createServer((q, r) => {
    const name = path.basename(q.url.split('?')[0]), port = srv.address().port;
    if (name === 'p.m3u') return r.end(`#EXTM3U\n#EXTINF:-1 group-title="Sinov",HLS kanal\nhttp://127.0.0.1:${port}/h.m3u8\n#EXTINF:-1 group-title="Sinov",TS kanal\nhttp://127.0.0.1:${port}/live.ts\n#EXTINF:-1 group-title="Sinov",Kengaytmasiz\nhttp://127.0.0.1:${port}/live\n`);
    const f = path.join(media, name === 'live' ? 'live.ts' : name);
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const args = [path.join(__dirname, '..'), '--user-data-dir=' + fs.mkdtempSync(path.join(require('os').tmpdir(), 'uz-'))];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await _electron.launch({ args }), p = await app.firstWindow(), errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.waitForSelector('#bset'); await p.click('#bset'); await p.fill('#url', `http://127.0.0.1:${srv.address().port}/p.m3u`); await p.click('#save');
  await p.waitForSelector('.c');
  for (let i = 0; i < 3; i++) {
    await p.click(`.c >> nth=${i}`);
    await p.waitForFunction(() => document.getElementById('v').currentTime > 1, null, { timeout: 30000 });
    console.log('ok', await p.innerText('#in'), await p.evaluate(() => document.getElementById('v').videoWidth));
  }
  await p.screenshot({ path: path.join(__dirname, 'shot1.png') });
  await p.click('.c.now'); await p.keyboard.press('m'); console.log('mute', await p.evaluate(() => document.getElementById('v').muted));
  await p.keyboard.press('m'); await p.keyboard.press('-'); console.log('vol', await p.evaluate(() => document.getElementById('v').volume));
  await p.waitForTimeout(1500); await p.screenshot({ path: path.join(__dirname, 'shot2.png') });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300); console.log('drawer', (await p.evaluate(() => document.getElementById('app').className)).trim());
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
  console.log('focus', await p.locator('.f').count(), 'errors', errors.length, errors.join());
  await app.close(); srv.close(); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
