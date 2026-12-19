const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch22.json');

const pairs = [
  ['cambrian', 'arthropod', ['marrella-splendens', 'sidneyia-inexpectans'], 'isoxys-acutangulus'],
  ['silurian', 'other-invertebrate', ['favosites-gothlandicus', 'pentamerus-oblongus'], 'halysites-catenularius'],
  ['permian', 'early-tetrapod', ['diplocaulus-magnicornis', 'eryops-megacephalus'], 'branchiosaurus-remesi'],
  ['triassic', 'synapsid', ['lystrosaurus-murrayi', 'placerias-hesternus'], 'thrinaxodon-liorhinus'],
  ['jurassic', 'fish', ['dapedium-politum', 'leedsichthys-problematicus'], 'thrissops-formosus'],
  ['cretaceous', 'marine-reptile', ['mosasaurus-hoffmanni', 'tylosaurus-proriger'], 'elasmosaurus-platyurus'],
  ['cretaceous', 'mammal', ['didelphodon-vorax', 'repenomamus-robustus'], 'spinolestes-xenarthrosus'],
  ['paleogene', 'bird', ['gastornis', 'waimanu-manneringi'], 'inkayacu-paracasensis'],
  ['neogene', 'other-reptile', ['purussaurus-brasiliensis', 'stupendemys-geographica'], 'mourasuchus-atopus'],
  ['quaternary', 'other-reptile', ['megalania', 'meiolania-platyceps'], 'wonambi-naracoortensis']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 346);
assert.equal(batch.countAfter, 356);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '2df1890da2d829ca57d7485ed6cda9fdd745fdf9755874a53eced5e61e93b80e');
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
