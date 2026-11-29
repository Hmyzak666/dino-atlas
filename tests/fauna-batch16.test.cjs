const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch16.json');

const pairs = [
  ['cambrian', 'arthropod', 'marrella-splendens', 'sidneyia-inexpectans'],
  ['ordovician', 'fish', 'arandaspis-prionotolepis', 'sacabambaspis-janvieri'],
  ['carboniferous', 'fish', 'edestus-heinrichi', 'falcatus-falcatus'],
  ['triassic', 'synapsid', 'lystrosaurus-murrayi', 'placerias-hesternus'],
  ['jurassic', 'fish', 'dapedium-politum', 'leedsichthys-problematicus'],
  ['jurassic', 'bird', 'archaeopteryx-lithographica', 'baminornis-zhenghensis'],
  ['cretaceous', 'mammal', 'repenomamus-robustus', 'didelphodon-vorax'],
  ['paleogene', 'bird', 'gastornis', 'waimanu-manneringi'],
  ['neogene', 'other-reptile', 'purussaurus-brasiliensis', 'stupendemys-geographica']
];
const sha256 = data => createHash('sha256').update(data).digest('hex');
const ids = records => records.map(record => record.id);
assert.equal(batch.previousCount, 287);
assert.equal(batch.countAfter, 296);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(sha256(JSON.stringify(previous)), '44b6b3a5eda85bb5efd34f2e0d51846c0b011a3ee4df46af6dae3db01a1062a3');
assert.deepEqual(ids(additions), pairs.map(row => row[3]));
assert.deepEqual(ids(batch.images), ids(additions));
assert.equal(new Set(batch.images.map(row => row.sourceSha256)).size, pairs.length);
assert.equal(new Set(batch.images.map(row => row.sha256)).size, pairs.length);

for (const [i, [period, category, original, id]] of pairs.entries()) {
  const filter = {period, category, diet: 'all'};
  assert.deepEqual(ids(app.filteredDinosaurs(previous, filter)), [original], id);
  assert.deepEqual(new Set(ids(app.filteredDinosaurs(catalog, filter))), new Set([original, id]), id);
  const animal = additions[i];
  const copy = animal.translations.cs;
  assert.equal(copy.recognition.length, 3);
  assert.equal(copy.sections.length, 6);
  for (const query of [animal.scientificName, copy.displayName, ...animal.aliases]) {
    assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, diet: animal.diet, query})), [id]);
  }
  assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, favoritesOnly: true, favorites: new Set([id])})), [id]);
  assert.equal(animal.image.src, 'images/' + id + '.webp');
  const bytes = fs.readFileSync(path.join(__dirname, '..', animal.image.src));
  assert.equal(sha256(bytes), batch.images[i].sha256, id);
}
const questions = app.makeQuiz(additions, additions.length);
assert.deepEqual(new Set(questions.map(item => item.answerId)), new Set(ids(additions)));
assert.ok(questions.every(item => item.optionIds.includes(item.answerId) && new Set(item.optionIds).size === 3));

const baminornis = additions.find(item => item.id === 'baminornis-zhenghensis');
assert.ok(baminornis.taxonomy.includes('Avialae'));
const misclassified = {...baminornis, taxonomy: ['Chordata', 'Vertebrata', 'Theropoda']};
assert.throws(() => app.validateDatabase({...db, dinosaurs: [misclassified]}), /Pták má nesprávné zařazení/);
console.log('PASS: nine single-species filters gain a second card, with search, favorites, quiz and image hashes verified.');
