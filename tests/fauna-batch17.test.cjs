const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch17.json');

const pairs = [
  ['jurassic', 'early-tetrapod', 'karaurus-sharovi', 'notobatrachus-degiustoi'],
  ['cretaceous', 'fish', 'xiphactinus-audax', 'enchodus-petrosus'],
  ['devonian', 'arthropod', 'jaekelopterus-rhenaniae', 'eldredgeops-rana'],
  ['permian', 'early-tetrapod', 'diplocaulus-magnicornis', 'eryops-megacephalus'],
  ['triassic', 'other-reptile', 'proganochelys-quenstedtii', 'hyperodapedon-gordoni'],
  ['jurassic', 'mammal', 'rugosodon-eurasiaticus', 'fruitafossor-windscheffeli'],
  ['paleogene', 'arthropod', 'eophyllium-messelensis', 'prodryas-persephone'],
  ['paleogene', 'fish', 'knightia-eocaena', 'diplomystus-dentatus'],
  ['neogene', 'fish', 'megalodon', 'oncorhynchus-rastrosus'],
  ['quaternary', 'bird', 'moa', 'pinguinus-impennis']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 296);
assert.equal(batch.countAfter, 306);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '34a426c7a66f499fd5c90fa8f6246d0ca5bb18784392ae49374010fcc1ecedab');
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
  for (const query of [animal.scientificName, copy.displayName, ...animal.aliases]) {
    assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, diet: animal.diet, query})), [id]);
  }
  assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, favoritesOnly: true, favorites: new Set([id])})), [id]);
  assert.equal(animal.image.src, 'images/' + id + '.webp');
  const bytes = fs.readFileSync(path.join(__dirname, '..', animal.image.src));
  assert.equal(digest(bytes), batch.images[index].sha256, id);
}
const questions = app.makeQuiz(additions, additions.length);
assert.deepEqual(new Set(questions.map(item => item.answerId)), new Set(ids(additions)));
assert.ok(questions.every(q => q.optionIds.includes(q.answerId) && new Set(q.optionIds).size === 3));
console.log('PASS: ten period and group filters gain a second species, with sources, search, favorites, artwork and quiz coverage.');
