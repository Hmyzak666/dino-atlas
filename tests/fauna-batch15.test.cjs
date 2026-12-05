const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const { dinosaurs } = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch15.json');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const previous = dinosaurs.slice(0, batch.previousCount);
const catalog = dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(batch.previousCount);
assert.equal(sha256(JSON.stringify(previous)), 'd7269cc3f9f8b7e2cf291e5fde82ee35bf4b570cc62c6cfde75875f15c47bb44');
assert.deepEqual(batch.images.map(image => image.id), additions.map(animal => animal.id));
assert.equal(new Set(batch.images.map(image => image.sha256)).size, additions.length);

for (const [i, animal] of additions.entries()) {
  const filter = {period: animal.period, category: animal.category, diet: 'all'};
  assert.deepEqual(app.filteredDinosaurs(previous, filter), [], animal.id);
  assert.ok(app.filteredDinosaurs(catalog, filter).includes(animal));
  for (const query of [animal.scientificName, animal.translations.cs.displayName, ...animal.aliases]) {
    assert.deepEqual(app.filteredDinosaurs(catalog, {...filter, diet: animal.diet, query}), [animal]);
  }
  assert.equal(animal.translations.cs.recognition.length, 3);
  assert.equal(animal.translations.cs.sections.length, 6);
  const image = fs.readFileSync(path.join(__dirname, '..', animal.image.src));
  assert.equal(sha256(image), batch.images[i].sha256);
}

const micro = additions.find(animal => animal.id === 'micrascidites-pauciradiatus');
assert.equal(micro.period, 'quaternary');
assert.equal(micro.category, 'early-chordate');
assert.equal(micro.comparison, undefined, 'A spicule is not a whole-animal measurement');
assert.ok(app.makeQuiz([micro, ...previous.slice(0, 2)], 3).some(q => q.answerId === micro.id));

const mesosaurus = previous.find(animal => animal.id === 'mesosaurus-tenuidens');
const permian = {period: 'permian', diet: 'all', favoritesOnly: true, favorites: new Set([mesosaurus.id])};
for (const category of ['other-reptile', 'marine-reptile', 'all']) {
  assert.deepEqual(app.filteredDinosaurs(catalog, {...permian, category}), [mesosaurus]);
}
const scutosaurus = previous.find(animal => animal.id === 'scutosaurus-karpinskii');
assert.ok(!app.categoryAnimals([scutosaurus], 'marine-reptile').length);
console.log('PASS: new cards, preserved earlier records, image hashes and a shared Mesosaurus across both filters.');
