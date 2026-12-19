const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch26.json');

const pairs = [
  ['permian','marine-reptile',['mesosaurus-tenuidens','tangasaurus-mennelli'],'hovasaurus-boulei'],
  ['jurassic','bird',['archaeopteryx-lithographica','baminornis-zhenghensis'],'yuezhuornis-yangyuanensis'],
  ['cretaceous','early-tetrapod',['beelzebufo-ampinga','koolasuchus-cleelandi'],'yaksha-perettii'],
  ['cretaceous','synapsid',['fossiomanus-sinensis','montirictus-kuwajimaensis'],'xenocretosuchus-sibiricus'],
  ['paleogene','other-invertebrate',['campanile-giganteum','venericor-planicosta'],'periarchus-lyelli'],
  ['paleogene','marine-reptile',['puppigerus-camperi','palaeophis-colossaeus'],'pterosphenus-schucherti'],
  ['paleogene','early-tetrapod',['phosphotriton-sigei','thaumastosaurus-servatus'],'eopelobates-bayeri'],
  ['neogene','early-tetrapod',['latonia-gigantea','andrias-scheuchzeri'],'chelotriton-paradoxus'],
  ['neogene','marine-reptile',['psephophorus-polygonus','pacifichelys-urbinai'],'trachyaspis-lardyi'],
  ['quaternary','marine-reptile',['chelonia-mydas','dermochelys-coriacea'],'amblyrhynchus-cristatus']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 386);
assert.equal(batch.countAfter, 396);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '31611c0f0a35cfc9f7443783ffb4dc5d53cf109c65d681b9949cae2839c09f38');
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
  const spoken = app.narrationText(animal, 'facts');
  assert.match(spoken, /Období: /);
  if (animal.id === 'eopelobates-bayeri') {
    assert.equal(spoken.split('Známe i mladší nálezy').length - 1, 1);
    assert.match(spoken, /Délka pulce/);
  }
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
// Hovasaurus remains a reptile in the main catalog and is also discoverable via the aquatic filter.
const hovasaurus = additions.find(a => a.id === 'hovasaurus-boulei');
assert.equal(app.categoryOf(hovasaurus), 'other-reptile');
for (const category of ['other-reptile', 'marine-reptile']) {
  assert.deepEqual(ids(app.filteredDinosaurs(catalog, {category, period: 'permian', diet: 'all', query: 'Hovasaurus'})), [hovasaurus.id]);
}
const iguana = additions.find(a => a.id === 'amblyrhynchus-cristatus');
assert.doesNotThrow(() => app.validateDatabase({...db, dinosaurs: [iguana]}));
const landIguana = {...iguana, taxonomy: iguana.taxonomy.map(group => group === 'Amblyrhynchus' ? 'Conolophus' : group)};
assert.throws(() => app.validateDatabase({...db, dinosaurs: [landIguana]}), /Mořský plaz/);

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
