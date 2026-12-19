const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch24.json');

const pairs = [
  ['cambrian','early-chordate',['pikaia-gracilens','shankouclava-anningense'],'megasiphon-thylakos'],
  ['ordovician','fish',['arandaspis-prionotolepis','sacabambaspis-janvieri'],'astraspis-desiderata'],
  ['silurian','arthropod',['acutiramus-bohemicus','eurypterus-remipes'],'aulacopleura-koninckii'],
  ['carboniferous','other-reptile',['hylonomus-lyelli','petrolacosaurus-kansensis'],'paleothyris-acadiana'],
  ['triassic','early-tetrapod',['gerrothorax-pulcherrimus','mastodonsaurus-giganteus'],'metoposaurus-krasiejowensis'],
  ['jurassic','other-reptile',['opisthiamimus-gregori','sphenofontis-velserae'],'eileanchelys-waldmani'],
  ['cretaceous','fish',['enchodus-petrosus','xiphactinus-audax'],'ptychodus-decurrens'],
  ['paleogene','arthropod',['eophyllium-messelensis','prodryas-persephone'],'titanomyrma-gigantea'],
  ['neogene','arthropod',['lindenia-heeri','proplebeia-dominicana'],'scelianoma-compacta'],
  ['quaternary','early-tetrapod',['leiopelma-waitomoensis','palaeobatrachus-eurydices'],'incilius-periglenes']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 366);
assert.equal(batch.countAfter, 376);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), 'f1053901f9886dba5d04cee73f83d2c1f10f2bca7c92eca7cf57866cd051d452');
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
