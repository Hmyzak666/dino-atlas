const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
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
  const ctx=await browser.newContext({viewport:{width:360,height:780},isMobile:true,hasTouch:true});
  const page=await ctx.newPage(), errors=[];
  page.setDefaultTimeout(13000);
  const base='http://127.0.0.1:'+server.address().port+'/';
  page.on('pageerror', e=>errors.push(e.message));
  page.on('request', r=>{if(!r.url().startsWith(base))errors.push(r.url());});
  await page.addInitScript(()=>{
    window.DinoSpeech={read(text){window.narration=text;},stop(){}};
    window.DinoExport={savePng(data,name){window.saved={data,name};}};
  });
  const $=selector=>page.locator(selector);
  const click=selector=>$(selector).click();
  const shot=name=>page.screenshot({path:path.join(qa,name+'.png')});
  async function checkWidth() {
    const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')]
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.id||'page',el.scrollWidth,el.clientWidth]));
    assert.deepEqual(overflow,[]);
  }
  await page.goto(base+'#atlas');
  await $('.card-link').first().waitFor();
  await $('#search').fill('pexeso');
  await click('[data-nav="vyvoj"]');
  await $('#origin-date').waitFor();
  assert.equal(await $('.origin-card').count(),4);
  for(const [width,height] of [[320,690],[412,915],[900,750]]) {
    await page.setViewportSize({width,height});
    await checkWidth();
    await shot('origins-time-'+width);
    await click('[data-origin-mode="path"]');
    assert.equal(await $('.origin-path li').count(),7);
    assert.equal(await $('.origin-path a').count(),6);
    await checkWidth();
    await shot('origins-path-'+width);
    await click('#path-density');
    await checkWidth();
    await shot('origins-compact-'+width);
    await click('.origin-path [data-origin="homo-erectus"]');
    await click('[data-card-step="1"]');
    await page.waitForURL(/vyvoj\/homo-sapiens$/);
    await click('#origin-back');
    await $('.origin-path.compact').waitFor();
    await click('#path-density');
    await click('[data-show-tree]');
    assert.equal(await $('.origin-leaf.living').count(),3);
    await $('.origin-dna').scrollIntoViewIfNeeded();
    await checkWidth();
    await shot('origins-tree-'+width);
    await click('[data-ka="7000"]');
    assert.equal(await $('.origin-leaf.living').count(),0);
    assert.equal(await $('.origin-buds .living').count(),1);
    await click('[data-ka="90"]');
    await click('[data-origin-mode="time"]');
    if(width===320)await click('#theme-toggle');
  }
  await page.setViewportSize({width:412,height:915});
  await click('[data-ka="0"]');
  assert.equal(await $('.origin-card').count(),1);
  assert.equal(await $('.origin-card').getAttribute('data-origin'),'homo-sapiens');
  await $('#origin-slider').evaluate(input=>{input.value=38;input.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await $('.origin-story').innerText(),/Věstonicích/);
  await click('[data-ka="3200"]');
  await click('.origin-card[data-origin="australopithecus-afarensis"]');
  await $('.origin-hero img').evaluate(img=>img.decode());
  await shot('origins-lucy');
  await click('[data-read="origins"]');
  await page.waitForFunction(()=>window.narration?.includes('Lucy'));
  await click('[data-origin-cm="110"]');
  assert.equal(await $('.origin-gauge b').last().textContent(),'110 cm');
  await click('[data-card-step="1"]');
  await page.waitForURL(/vyvoj\/kenyanthropus-platyops$/);
  await page.goBack();
  await $('#origin-slider').waitFor();
  assert.equal(await $('[data-ka="3200"]').getAttribute('aria-pressed'),'true');
  await click('[data-origin-mode="list"]');
  assert.equal(await $('.origin-card').count(),24);
  for (const [term,id] of [['clovek rozumny','homo-sapiens'],['clovek moudry','homo-sapiens'],['neandertalec','homo-neanderthalensis'],['clovek denisovsky','denisovane'],['denisovci','denisovane'],['clovek naledi','homo-naledi'],['clovek hvezdny','homo-naledi']]) {
    await $('#origin-search').fill(term);
    assert.equal(await $('.origin-card[data-origin="'+id+'"]').count(),1);
  }
  await $('#origin-search').fill('vestonice');
  await click('.origin-card[data-origin="homo-sapiens"]');
  await click('#origin-back');
  assert.equal(await $('#origin-search').inputValue(),'vestonice');
  await click('[data-nav="atlas"]');
  await $('#atlas-view').waitFor();
  assert.equal(await $('#search').inputValue(),'pexeso');
  await page.evaluate(()=>{location.hash='dinosaurus/tyrannosaurus-rex';});
  await click('#compare-open');
  await $('#scale-only').check();
  assert.equal(await $('[data-pair]').count(),343);
  await $('#compare-search').fill('triceratops');
  await click('[data-pair="triceratops-horridus"]');
  await $('#scene-canvas').waitFor();
  const scale=()=>$('#scene-fit').getAttribute('data-pixels-per-metre');
  const original=await scale();
  const canvasHash=()=>$('#scene-canvas').evaluate(el=>el.toDataURL().length);
  const originalBytes=await canvasHash();
  assert.ok(originalBytes>150000);
  for(const [width,height] of [[320,690],[412,915],[844,390]]) {
    await page.setViewportSize({width,height});
    await $('#scene-fit').scrollIntoViewIfNeeded();
    await checkWidth();
    await shot('scene-'+width);
  }
  await page.setViewportSize({width:412,height:915});
  await click('#scene-plus');
  const position=()=>$('#scene-fit').evaluate(el=>[el.scrollLeft,el.scrollTop]);
  const xy=await position();
  assert.ok(xy.every(n=>n>0));
  await click('[data-scene-kind="shade"]');
  assert.equal(await scale(),original);
  assert.deepEqual(await position(),xy);
  assert.notEqual(await canvasHash(),originalBytes);
  assert.equal(await $('#scene-reset').innerText(),'150 %');
  await click('[data-scene-cm="110"]');
  assert.equal(await $('[data-pair-human="1.1"]').getAttribute('aria-pressed'),'true');
  await click('#scene-wide');
  await checkWidth();
  await shot('scene-shade');
  await click('#scene-save');
  const saved=await page.evaluate(()=>window.saved);
  assert.equal(saved.name,'Dino-Atlas-tyrannosaurus-rex-triceratops-horridus.png');
  const buf=Buffer.from(saved.data,'base64');
  assert.equal(buf.toString('hex',0,8),'89504e470d0a1a0a');
  assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],[1800,1040]);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('dinoatlas-export',{detail:'Uloženo'})));
  assert.equal(await $('#scene-status').innerText(),'Uloženo');
  await click('[data-scene-cm="0"]');
  await click('#compare-change');
  await $('#compare-search').fill('stupendemys');
  await click('[data-pair="stupendemys-geographica"]');
  await $('#scene-canvas').waitFor();
  assert.match(await $('.scene-key').innerText(),/Délka krunýře/);
  await shot('scene-carapace');
  await click('#compare-change');
  await $('#compare-search').fill('austrolimulus');
  await click('[data-pair="austrolimulus-fletcheri"]');
  assert.equal(await $('#scene-canvas').count(),0);
  assert.match(await $('#pair-scene').innerText(),/chybí/);
  assert.equal(await $('.pair-head img').count(),2);
  await click('#compare-change');
  await $('#compare-search').fill('paradoryphoribius');
  await click('[data-pair="paradoryphoribius-chronocaribbeus"]');
  await $('#scene-small').waitFor();
  await click('#compare-dialog [data-close-dialog]');
  await $('#scene-canvas').waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  await ctx.close();
}

(async () => {
  await fs.mkdir(qa, {recursive:true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({executablePath:process.env.DINO_BROWSER_PATH || undefined, args:['--no-sandbox']});
  try {
    await test(browser);
    console.log('PASS: timeline, family, cards, speech, preservation of searches, scaling, zoom, switching silhouettes, PNG and unknown sizes.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
