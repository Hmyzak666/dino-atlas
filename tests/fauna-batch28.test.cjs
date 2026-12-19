const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch28.json');

const pairs = [
  ['cambrian','arthropod',['isoxys-acutangulus','marrella-splendens','sidneyia-inexpectans'],'cambroraster-falcatus'],
  ['ordovician','arthropod',['asaphus-kowalewskii','cryptolithus-tesselatus','isotelus-rex'],'bohemolichas-incola'],
  ['silurian','fish',['birkenia-elegans','entelognathus-primordialis','qilinyu-rostrata'],'guiyu-oneiros'],
  ['carboniferous','fish',['bandringa-rayi','edestus-heinrichi','falcatus-falcatus'],'akmonistion-zangerli'],
  ['triassic','marine-reptile',['atopodentatus-unicus','nothosaurus-mirabilis','shonisaurus-popularis'],'tanystropheus-hydroides'],
  ['jurassic','mammal',['fruitafossor-windscheffeli','maiopatagium-furculiferum','rugosodon-eurasiaticus'],'castorocauda-lutrasimilis'],
  ['cretaceous','pterosaur',['pteranodon-longiceps','quetzalcoatlus-northropi','tapejara-wellnhoferi'],'tupandactylus-navigans'],
  ['paleogene','early-chordate',['cystodytes','micrascidites-vulgaris'],'lissoclinum'],
  ['neogene','fish',['hippocampus-sarmaticus','megalodon','oncorhynchus-rastrosus'],'megapiranha-paranensis'],
  ['quaternary','bird',['pinguinus-impennis','raphus-cucullatus','moa'],'hieraaetus-moorei']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 406);
assert.equal(batch.countAfter, 416);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '74476505ec1557c5037be6aa739c4568fe6ac8d97821c3f686fb5cbee259dc6c');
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

// The last incomplete period and category pool now has a third entry.
// The other nine pools each have four. Only the ascidians need evidence clues.
for (const [period, category, originals, id] of pairs) {
  const pool = app.filteredDinosaurs(catalog, {period, category, diet: 'all'});
  const guided = period === 'paleogene';
  assert.equal(pool.length, guided ? 3 : 4, id);
  const localQuiz = app.makeAtlasQuiz(pool, pool.length);
  assert.deepEqual(new Set(localQuiz.map(q => q.answerId)), new Set([...originals, id]), id);
  for (const q of localQuiz) {
    assert.equal(q.optionIds.length, 3);
    assert.equal(new Set(q.optionIds).size, 3);
    assert.ok(q.optionIds.includes(q.answerId) && q.optionIds.every(value => ids(pool).includes(value)));
    assert.equal(Boolean(q.trait), guided);
    if (!guided) continue;
    const animal = pool.find(x => x.id === q.answerId);
    const copy = animal.translations.cs;
    assert.equal(q.site, copy.location);
    assert.ok(copy.recognition.some(c => c.confidence === 'evidence' && c.sourceIds.length && c.text.cs === q.trait));
    assert.notEqual(q.trait, copy.quizHint);
  }
  if (guided) {
    assert.equal(app.makeQuiz(pool).length, 1);
    assert.equal(new Set(localQuiz.map(q => q.trait)).size, 3);
    const candidate = pool.find(a => a.id === id);
    assert.equal(candidate.taxonRank, 'genus');
    assert.match(candidate.translations.cs.groupLabel, /nejistým/);
  }
}
const pterosaurs = app.filteredDinosaurs(catalog, {category: 'pterosaur', period: 'triassic', diet: 'all'});
assert.equal(app.makeQuiz(pterosaurs).length, 1);
const byFind = app.makeAtlasQuiz(pterosaurs);
assert.equal(new Set(byFind.map(q => q.trait)).size, 3);
for (const question of byFind) {
  const copy = pterosaurs.find(a => a.id === question.answerId).translations.cs;
  assert.equal(question.site, copy.location);
  assert.ok(copy.sections.some(s => s.claims.some(c => c.confidence === 'evidence'
    && c.sourceIds.length && c.text.cs.startsWith(question.trait))));
  assert.ok(!app.normalize(question.trait).includes(app.normalize(copy.displayName)));
}
const missing = structuredClone(pterosaurs);
missing[0].translations.cs.sections = [];
assert.equal(app.makeAtlasQuiz(missing).length, 1);

for (const period of Object.keys(db.periods)) {
  for (const category of new Set(catalog.map(a => a.category || 'dinosaur'))) {
    const pool = app.filteredDinosaurs(catalog, {period, category, diet: 'all'});
    if (pool.length) assert.ok(app.makeAtlasQuiz(pool, 3).length === 3, period + '/' + category);
  }
}
console.log('PASS: ten illustrated additions, paleogene ascidian clues and quiz coverage for all populated groups.');
