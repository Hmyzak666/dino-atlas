const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch21.json');

const pairs = [
  ['devonian', 'early-chordate', ['palmatolepis-linguiformis'], 'caudicriodus-woschmidti'],
  ['permian', 'early-chordate', ['khmeria-problematica'], 'clarkina-wangi'],
  ['permian', 'marine-reptile', ['mesosaurus-tenuidens'], 'tangasaurus-mennelli'],
  ['jurassic', 'early-chordate', ['didemnum-cassianum'], 'diplinthos-qatifensis'],
  ['neogene', 'early-chordate', ['bonetia-acuta'], 'bonetia-brevis'],
  ['quaternary', 'early-chordate', ['micrascidites-pauciradiatus'], 'rigaudia-multiradiata'],
  ['carboniferous', 'fish', ['edestus-heinrichi', 'falcatus-falcatus'], 'bandringa-rayi'],
  ['jurassic', 'mammal', ['fruitafossor-windscheffeli', 'rugosodon-eurasiaticus'], 'maiopatagium-furculiferum'],
  ['cretaceous', 'bird', ['confuciusornis-sanctus', 'hesperornis-regalis'], 'ichthyornis-dispar'],
  ['quaternary', 'bird', ['pinguinus-impennis', 'moa'], 'raphus-cucullatus']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 336);
assert.equal(batch.countAfter, 346);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '2e2c9ba3c2d4d45c41edf40b1b489603ff736f6742a1d785e331b0a31ed8a0db');
assert.deepEqual(ids(additions), pairs.map(row => row[3]));
assert.deepEqual(ids(batch.images), ids(additions));
assert.equal(new Set(batch.images.map(x => x.sourceSha256)).size, 10);
assert.equal(new Set(batch.images.map(x => x.sha256)).size, 10);

for (const [index, [period, category, originals, id]] of pairs.entries()) {
  const filter = {period, category, diet: 'all'};
  assert.deepEqual(ids(app.filteredDinosaurs(previous, filter)), originals, id);
  assert.deepEqual(new Set(ids(app.filteredDinosaurs(catalog, filter))), new Set([...originals, id]), id);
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

for (const category of new Set(catalog.map(app.categoryOf))) {
  for (const period of Object.values(app.ERA_PERIODS).flat()) {
    const rows = app.filteredDinosaurs(catalog, {category, period, diet: 'all'});
    assert.notEqual(rows.length, 1, category + ' / ' + period);
  }
}
const aquatic = additions.find(animal => animal.id === 'tangasaurus-mennelli');
assert.equal(aquatic.category, 'other-reptile');
assert.deepEqual(app.categoryAnimals([aquatic], 'other-reptile'), [aquatic]);
const glider = additions.find(animal => animal.id === 'maiopatagium-furculiferum');
assert.ok(glider.taxonomy.includes('Mammaliaformes') && !glider.taxonomy.includes('Mammalia'));
const colonies = additions.filter(animal => ['diplinthos-qatifensis', 'bonetia-brevis'].includes(animal.id));
assert.ok(colonies.every(animal => animal.quizLookalikeGroup === 'kolonialni-sumky'));
console.log('PASS: six period and group filters gain a second species and four gain a third. Search, favorites, artwork and quiz verified.');
