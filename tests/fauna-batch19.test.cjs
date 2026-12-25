const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch19.json');

const pairs = [
  ['cambrian', 'early-chordate', 'pikaia-gracilens', 'shankouclava-anningense'],
  ['permian', 'arthropod', 'meganeuropsis-permiana', 'paleolimulus-kunguricus'],
  ['triassic', 'fish', 'saurichthys-curionii', 'potanichthys-xingyiensis'],
  ['jurassic', 'other-reptile', 'opisthiamimus-gregori', 'sphenofontis-velserae'],
  ['cretaceous', 'synapsid', 'fossiomanus-sinensis', 'montirictus-kuwajimaensis'],
  ['paleogene', 'marine-reptile', 'palaeophis-colossaeus', 'puppigerus-camperi'],
  ['paleogene', 'other-invertebrate', 'campanile-giganteum', 'venericor-planicosta'],
  ['paleogene', 'early-tetrapod', 'thaumastosaurus-servatus', 'phosphotriton-sigei'],
  ['neogene', 'early-tetrapod', 'andrias-scheuchzeri', 'latonia-gigantea'],
  ['quaternary', 'arthropod', 'copris-pristinus', 'labidura-herculeana']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 316);
assert.equal(batch.countAfter, 326);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), 'f00a5fc3e7fb2125b532e14da2a87f4db3a5a7fd5515bdb001142ac3036a5e58');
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
