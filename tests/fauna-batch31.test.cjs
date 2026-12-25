const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch31.json');

const digest = value => createHash('sha256').update(value).digest('hex');
const ids = items => items.map(item => item.id);
assert.equal(batch.previousCount, 436);
assert.equal(batch.countAfter, 445);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
assert.equal(digest(JSON.stringify(catalog.slice(0, 436))), '16be3af22e62156ff1703b6ac1116c4fda7187cd04e5685de1280572d205b948');
assert.equal(batch.previousCatalogSha256, digest(JSON.stringify(catalog.slice(0, 436))));
const additions = catalog.slice(436);
assert.deepEqual(ids(additions), [
  'anteosaurus-magnificus', 'cryptoclidus-eurymerus', 'eocarcharia-dinops',
  'postosuchus-kirkpatricki', 'rhabdodon-priscus', 'sarcosuchus-imperator',
  'sauropelta-edwardsorum', 'plateosaurus-gracilis', 'shastasaurus-sikanniensis'
]);
assert.deepEqual(ids(batch.images), ids(additions));
assert.equal(new Set(batch.images.map(im => im.sourceSha256)).size, 9);
assert.equal(new Set(batch.images.map(im => im.sha256)).size, 9);
app.validateDatabase(db);
const find = (query, filter = {}) => app.filteredDinosaurs(catalog, {
  category: 'all', period: 'all', diet: 'all', query, searchCollections: db.searchCollections, ...filter
});
for (const set of db.searchCollections) {
  assert.equal(new Set(set.ids).size, set.ids.length);
  for (const term of set.terms) {
    assert.equal(app.normalize(term), term);
    assert.deepEqual(new Set(ids(find(term))), new Set(set.ids));
  }
}
const pexeso = find('  PEXESO  ');
assert.equal(pexeso.length, 32);
assert.equal(pexeso.filter(a => additions.includes(a)).length, 9);
assert.equal(find('pexeso', {period:'permian'}).length, 4);
assert.deepEqual(ids(find('pexeso', {favoritesOnly:true, favorites:new Set(['shonisaurus-popularis','shastasaurus-sikanniensis'])})), ['shastasaurus-sikanniensis']);
for (const [query, id] of Object.entries({
  Anatotitan: 'edmontosaurus-annectens', Gorgonopsid: 'inostrancevia-alexandri',
  Pterodaktyl: 'pterodactylus-antiquus', Sellosaurus: 'plateosaurus-gracilis',
  'Shonisaurus sikanniensis': 'shastasaurus-sikanniensis'
})) {
  assert.deepEqual(ids(find(query)), [id]);
  assert.ok(ids(pexeso).includes(id));
}
assert.deepEqual(ids(find('Shonisaurus popularis')), ['shonisaurus-popularis']);
assert.deepEqual(ids(find('Plateosaurus trossingensis')), ['plateosaurus-trossingensis']);
for (const [index, a] of additions.entries()) {
  const img = batch.images[index];
  const bytes = fs.readFileSync(path.join(__dirname, '..', a.image.src));
  assert.equal(img.sha256, digest(bytes));
  assert.equal(img.src, a.image.src);
  assert.equal(bytes.toString('ascii', 12, 16), 'VP8 ');
  assert.deepEqual([bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383], [1536, 1024]);
  assert.equal(a.image.facing, a.diet === 'herbivore' ? 'right' : 'left');
  assert.equal(a.image.status, 'working-reconstruction');
  const t = a.translations.cs;
  assert.equal(a.facts.length, 5);
  assert.equal(t.recognition.length, 3);
  assert.equal(t.sections.length, 6);
  assert.ok(app.narrationText(a, 'facts').includes('Potrava'));
  assert.deepEqual(ids(find(a.scientificName)), [a.id]);
  assert.ok(ids(find('pexeso', {category:a.category, period:a.period, diet:a.diet})).includes(a.id));
  for (const c of [a.image, ...a.facts, ...t.recognition, t.quizExplanation, ...t.sections.flatMap(s=>s.claims)]) {
    assert.ok(c.sourceIds.length && c.sourceIds.every(k=>db.sources[k]?.url.startsWith('https://')), a.id);
  }
  if (a.quizLookalikeGroup) {
    const other = catalog.find(d => d.id === a.quizLookalikeGroup);
    assert.ok(other);
    const pool = [a, other, catalog[0], catalog[1]];
    const questions = app.makeQuiz(pool, 4);
    assert.equal(questions.length, 4);
    for (const q of questions.filter(q => [a.id, other.id].includes(q.answerId))) {
      assert.equal(q.optionIds.filter(id=>[a.id,other.id].includes(id)).length,1);
    }
  }
}
assert.deepEqual(new Set(app.makeQuiz(pexeso,32).map(q=>q.answerId)), new Set(ids(pexeso)));
console.log('PASS: MFP Dino, 32 matches, 9 illustrated cards, aliases, quiz and 436 original entries.');

