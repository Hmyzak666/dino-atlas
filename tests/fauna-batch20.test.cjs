const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch20.json');

const pairs = [
  ['ordovician', 'early-chordate', 'promissum-pulchrum', 'archeognathus-primus'],
  ['silurian', 'early-chordate', 'panderodus-unicostatus', 'wurmiella-excavata'],
  ['carboniferous', 'early-chordate', 'lochriea-commutata', 'clydagnathus-windsorensis'],
  ['triassic', 'early-chordate', 'toscanisoma-multipartitum', 'hindeodus-parvus'],
  ['cretaceous', 'early-chordate', 'didemnoides-moreti', 'paleodidemnum-galbulus'],
  ['paleogene', 'early-chordate', 'cystodytes', 'micrascidites-vulgaris'],
  ['neogene', 'marine-reptile', 'pacifichelys-urbinai', 'psephophorus-polygonus'],
  ['quaternary', 'marine-reptile', 'dermochelys-coriacea', 'chelonia-mydas'],
  ['quaternary', 'fish', 'esox-nogaicus', 'oncorhynchus-keta'],
  ['quaternary', 'early-tetrapod', 'leiopelma-waitomoensis', 'palaeobatrachus-eurydices']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 326);
assert.equal(batch.countAfter, 336);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '0f9d23f6669744d874a5f836ab9fa6e57bdab084e2b825e07943c3fd5f42fc22');
assert.deepEqual(ids(additions), pairs.map(row => row[3]));
assert.deepEqual(ids(batch.images), ids(additions));
assert.equal(new Set(batch.images.map(x => x.sourceSha256)).size, 10);
assert.equal(new Set(batch.images.map(x => x.sha256)).size, 10);

for (const [index, [period, category, original, id]] of pairs.entries()) {
  const filter = {period, category, diet: 'all'};
  assert.deepEqual(ids(app.filteredDinosaurs(previous, filter)), [original], id);
  assert.deepEqual(new Set(ids(app.filteredDinosaurs(catalog, filter))), new Set([original, id]), id);
  const animal = additions[index];
  const copy = animal.translations.cs;
  assert.equal(copy.recognition.length, 3);
  assert.equal(copy.sections.length, 6);
  const search = query => ids(app.filteredDinosaurs(catalog, {...filter, diet: animal.diet, query}));
  for (const query of [animal.scientificName, ...animal.aliases]) {
    assert.deepEqual(search(query), [id]);
  }
  assert.deepEqual(search(copy.displayName), [id]);
  assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, favoritesOnly: true, favorites: new Set([id])})), [id]);
  assert.equal(animal.image.src, 'images/' + id + '.webp');
  const bytes = fs.readFileSync(path.join(__dirname, '..', animal.image.src));
  assert.equal(digest(bytes), batch.images[index].sha256, id);
}
const questions = app.makeQuiz(additions, additions.length);
assert.deepEqual(new Set(questions.map(item => item.answerId)), new Set(ids(additions)));
assert.ok(questions.every(q => q.optionIds.includes(q.answerId) && new Set(q.optionIds).size === 3));
console.log('PASS: ten period and group filters gain a second species, with sources, search, favorites, artwork and quiz coverage.');
