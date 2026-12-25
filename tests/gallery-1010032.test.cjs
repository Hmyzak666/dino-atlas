const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const db = require('../dinosaurs.json');
const app = require('../app.js');
const root = path.resolve(__dirname, '..');
const qa = process.env.DINO_QA_DIR || path.join(root, '.qa');
const types = { '.js':'application/javascript', '.html':'text/html', '.css':'text/css', '.webp':'image/webp', '.json':'application/json' };
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  try {
    const bytes = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] }).end(bytes);
  } catch { res.writeHead(404).end(); }
});

async function test(browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const errors = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    window.spoken = [];
    window.DinoSpeech = { read(text) { window.spoken.push(text); }, stop() {} };
  });
  const $ = selector => page.locator(selector);
  const click = selector => $(selector).click();
  const shot = name => page.screenshot({path: path.join(qa, name + '.png')});
  const cdp = await ctx.newCDPSession(page);
  async function swipe() {
    for (const x of [295,180,60]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: x === 295 ? 'touchStart' : 'touchMove', touchPoints: [{x, y:390, id:1}]
      });
    }
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  }

  await page.goto('http://127.0.0.1:' + server.address().port + '/#atlas');
  await $('.card-link').first().waitFor();
  const query = '  PeXeSo  ';
  await $('#search').fill(query);
  await click('[data-atlas-era="paleozoic"]');
  await click('[data-period="permian"]');
  assert.equal(await $('.card-link').count(), 4);
  await click('#open-gallery');
  assert.equal(await $('#image-position').textContent(), '1 / 4');
  await click('#image-viewer-close');
  await $('#image-viewer').waitFor({state:'hidden'});
  await click('#clear-filters');
  assert.equal(await $('#search').inputValue(), query);
  assert.equal(await $('#quick-search').inputValue(), query);
  assert.equal(await $('.card-link').count(), 32);
  await click('[data-category="dinosaur"]');
  await page.evaluate(() => window.scrollTo(0, 400));
  await click('#quick-search-open');
  await click('#quick-clear');
  assert.equal(await $('#search').inputValue(), '');
  assert.equal(await $('[data-category="dinosaur"]').getAttribute('aria-pressed'), 'true');
  await $('#quick-search').fill(query);
  assert.ok(await $('#quick-results a').count() < 32);
  await click('#quick-reset');
  assert.equal(await $('#quick-results a').count(), 32);
  assert.equal(await $('#quick-search').inputValue(), query);
  assert.equal(await $('#search').inputValue(), query);
  await click('#quick-search-panel [data-close-dialog]');

  const names = await $('.card-link').allTextContents();
  await click('#open-gallery');
  await $('#image-viewer-image').evaluate(img => img.decode());
  assert.equal(await $('#image-prev').isDisabled(), true);
  await click('#image-speech');
  await click('#image-next');
  await swipe();
  assert.equal(await $('#image-position').textContent(), '3 / 32');
  assert.equal(await $('#image-viewer-title').textContent(), names[2]);
  const answers = app.filteredDinosaurs(db.dinosaurs, {query, period:'all', diet:'all', searchCollections:db.searchCollections});
  assert.deepEqual(await page.evaluate(() => window.spoken), answers.slice(0, 3).map(a => app.narrationText(a, 'name')));
  await page.touchscreen.tap(155, 380);
  await $('#image-viewer-close').waitFor({state:'hidden'});
  await shot('gallery-clean');
  await page.touchscreen.tap(155, 380);
  await $('#image-viewer-close').waitFor({state:'visible'});
  await click('#image-zoom-in');
  await swipe();
  assert.equal(await $('#image-position').textContent(), '3 / 32');
  assert.ok(Number(await $('#image-viewer-stage').getAttribute('data-pan-x')) < 0);
  await click('#image-play');
  await page.waitForFunction(() => document.getElementById('image-position').textContent === '4 / 32');
  await click('#image-play');
  for (const [width, height] of [[320,640],[740,320],[412,915]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(w => document.getElementById('image-viewer-stage').clientWidth === w, width);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#image-viewer button')].every(el => {
      const r = el.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    })), 'Viewer controls fit ' + width);
    await shot('gallery-' + width);
  }
  // The Android back bridge calls close() without firing "cancel".
  await $('#image-viewer').evaluate(dialog => dialog.close());
  await page.waitForFunction(() => !document.body.classList.contains('image-viewing') && !history.state?.dinoAtlasImage);
  assert.equal(await $('#search').inputValue(), query);
  await click('#card-brachiosaurus-altithorax');
  await click('.detail-image .image-zoom-open');
  await page.keyboard.press('ArrowRight');
  const next = names[names.indexOf('Brachiosaurus') + 1];
  assert.equal(await $('#image-viewer-title').textContent(), next);
  await click('#image-detail');
  await page.waitForFunction(name => document.getElementById('detail-title').textContent === name, next);
  await click('#compare-open');
  await $('#compare-search').fill('tyrannosaurus rex');
  await click('[data-pair="tyrannosaurus-rex"]');
  await shot('compare-two');
  await click('[data-pair-human="1.1"]');
  assert.equal(await $('#pair-scale .size-bar').count(), 3);
  assert.match(await $('#pair-scale').textContent(), /1,1 m/);
  await click('#compare-change');
  await $('#compare-search').fill('anteosaurus');
  await click('[data-pair="anteosaurus-magnificus"]');
  assert.equal(await $('#pair-scale .size-bar').count(), 2, 'No invented full-body size');
  await click('#compare-dialog [data-close-dialog]');
  await page.goBack();
  await $('#atlas-view').waitFor();
  assert.equal(await $('#search').inputValue(), query);
  assert.equal(await $('.card-link').count(), 32);
  await click('#open-recent');
  const recent = await $('[data-recent]').evaluateAll(items => items.map(item => item.dataset.recent));
  assert.equal(new Set(recent).size, recent.length);
  assert.equal(recent[0], 'brontosaurus-excelsus');
  await click('#recent-clear');
  assert.equal(await $('[data-recent]').count(), 0);
  await click('#recent-dialog [data-close-dialog]');

  await click('[data-nav="kviz"]');
  await $('#quiz-list').selectOption('results');
  await $('#quiz-length').selectOption('10');
  assert.match(await $('.quiz-progress-label').textContent(), /1 z 10 /);
  await $('#quiz-list').selectOption('pexeso');
  await $('#quiz-length').selectOption('all');
  assert.match(await $('.quiz-progress-label').textContent(), /1 z 32 /);
  const valid = new Set(answers.map(a => a.id));
  assert.ok((await $('[data-answer]').evaluateAll(items => items.map(item => item.dataset.answer))).every(id => valid.has(id)));
  await click('.quiz-picture .image-zoom-open');
  assert.equal(await $('#image-viewer-title').textContent(), 'Obrázek v kvízu');
  assert.equal(await $('#image-browse').isVisible(), false);
  assert.equal(await $('#image-detail').isVisible(), false);
  await click('#image-viewer-close');
  await $('#image-viewer').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => localStorage.getItem('dinoatlas-recent')), '[]');
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  await fs.mkdir(qa, {recursive:true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({executablePath:process.env.DINO_BROWSER_PATH || undefined, args:['--no-sandbox']});
  try {
    await test(browser);
    console.log('PASS: exact query reset, filtered gallery, gestures, narration, slideshow, Android Back, pair scale, recent history and quiz privacy.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
