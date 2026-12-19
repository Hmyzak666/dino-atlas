const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch25.json');

const pairs = [
  ['cambrian','fish',['haikouichthys-ercaicunensis','metaspriggina-walcotti'],'nuucichthys-rhynchocephalus'],
  ['devonian','arthropod',['eldredgeops-rana','jaekelopterus-rhenaniae'],'walliserops-trifurcatus'],
  ['carboniferous','synapsid',['archaeothyris-florensis','ianthasaurus-hardestiorum'],'haptodus-garnettensis'],
  ['permian','arthropod',['meganeuropsis-permiana','paleolimulus-kunguricus'],'dunbaria-fasciipennis'],
  ['triassic','fish',['potanichthys-xingyiensis','saurichthys-curionii'],'ticinolepis-longaeva'],
  ['jurassic','early-tetrapod',['karaurus-sharovi','notobatrachus-degiustoi'],'chunerpeton-tianyiense'],
  ['cretaceous','other-invertebrate',['nipponites-mirabilis','ventriculites-chonoides'],'parapuzosia-seppenradensis'],
  ['paleogene','other-reptile',['allaeochelys-crassesculpta','titanoboa'],'boverisuchus-vorax'],
  ['neogene','fish',['megalodon','oncorhynchus-rastrosus'],'hippocampus-sarmaticus'],
  ['quaternary','fish',['oncorhynchus-keta','esox-nogaicus'],'psephurus-gladius']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 376);
assert.equal(batch.countAfter, 386);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '1ad8ee1a6ae741f01b9779f737c7b26b2fed5d2d6860b1ea83daf6c4fdde68f7');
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

// Each period and group can now supply all three choices for its own quiz.
for (const [period, category, , id] of pairs) {
  const filtered = app.filteredDinosaurs(catalog, {period, category, diet: 'all'});
  assert.equal(filtered.length, 3, id);
  const localQuiz = app.makeQuiz(filtered, 3);
  assert.deepEqual(new Set(localQuiz.map(q => q.answerId)), new Set(ids(filtered)), id);
  assert.ok(localQuiz.every(q => q.optionIds.length === 3 && new Set(q.optionIds).size === 3 && q.optionIds.includes(q.answerId)), id);
}
console.log('PASS: ten period and group filters now have three species. Search, artwork, favorites and filtered quizzes verified.');
