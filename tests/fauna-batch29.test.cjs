const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch29.json');

const pairs = [
  ['silurian','other-invertebrate',['favosites-gothlandicus','pentamerus-oblongus','halysites-catenularius'],'scyphocrinites-elegans'],
  ['devonian','arthropod',['eldredgeops-rana','jaekelopterus-rhenaniae','walliserops-trifurcatus'],'erbenochile-erbeni'],
  ['carboniferous','early-tetrapod',['crassigyrinus-scoticus','gephyrostegus-bohemicus','greererpeton-burkemorani'],'phlegethontia-longissima'],
  ['permian','fish',['acanthodes-bronni','helicoprion-bessonowi','xenacanthus-decheni'],'triodus-sessilis'],
  ['triassic','pterosaur',['eudimorphodon-ranzii','peteinosaurus-zambellii','preondactylus-buffarinii'],'caelestiventus-hanseni'],
  ['jurassic','fish',['dapedium-politum','leedsichthys-problematicus','thrissops-formosus'],'aspidorhynchus-acutirostris'],
  ['cretaceous','marine-reptile',['elasmosaurus-platyurus','mosasaurus-hoffmanni','tylosaurus-proriger'],'archelon-ischyros'],
  ['paleogene','bird',['gastornis','inkayacu-paracasensis','waimanu-manneringi'],'presbyornis-pervetus'],
  ['neogene','arthropod',['lindenia-heeri','proplebeia-dominicana','scelianoma-compacta'],'megamonodontium-mccluskyi'],
  ['quaternary','other-reptile',['wonambi-naracoortensis','megalania','meiolania-platyceps'],'voay-robustus']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 416);
assert.equal(batch.countAfter, 426);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), 'e9282ee5de23bd6999786b38a613f5e800f9ea3b00661ee2d17fc1263f66c325');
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

// Each filter gains a fourth card. All four must work as picture questions.
for (const [period, category, originals, id] of pairs) {
  const pool = app.filteredDinosaurs(catalog, {period, category, diet: 'all'});
  assert.equal(originals.length, 3, id);
  assert.equal(pool.length, 4, id);
  const localQuiz = app.makeAtlasQuiz(pool, pool.length);
  assert.deepEqual(new Set(localQuiz.map(q => q.answerId)), new Set([...originals, id]), id);
  for (const q of localQuiz) {
    assert.equal(q.optionIds.length, 3);
    assert.equal(new Set(q.optionIds).size, 3);
    assert.ok(q.optionIds.includes(q.answerId) && q.optionIds.every(value => ids(pool).includes(value)));
    assert.ok(!q.trait);
    const correct = pool.find(a => a.id === q.answerId);
    if (correct.quizLookalikeGroup) {
      assert.ok(pool.filter(a => a.id !== correct.id && q.optionIds.includes(a.id))
        .every(a => a.quizLookalikeGroup !== correct.quizLookalikeGroup));
    }
  }
}
console.log('PASS: ten illustrated additions, four image questions for each expanded period and category.');
