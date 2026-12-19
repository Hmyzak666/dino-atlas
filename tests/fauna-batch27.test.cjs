const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch27.json');

const pairs = [
  ['ordovician','early-chordate',['archeognathus-primus','promissum-pulchrum'],'eriptychius-americanus'],
  ['silurian','early-chordate',['panderodus-unicostatus','wurmiella-excavata'],'jamoytius-kerwoodi'],
  ['devonian','early-chordate',['caudicriodus-woschmidti','palmatolepis-linguiformis'],'priscomyzon-riniensis'],
  ['carboniferous','early-chordate',['clydagnathus-windsorensis','lochriea-commutata'],'myxinikela-siroka'],
  ['permian','early-chordate',['clarkina-wangi','khmeria-problematica'],'zardinisoma-japonicum'],
  ['triassic','early-chordate',['hindeodus-parvus','toscanisoma-multipartitum'],'khmeria-minima'],
  ['jurassic','early-chordate',['didemnum-cassianum','diplinthos-qatifensis'],'yanliaomyzon-occisor'],
  ['cretaceous','early-chordate',['didemnoides-moreti','paleodidemnum-galbulus'],'tethymyxine-tapirostrum'],
  ['neogene','early-chordate',['bonetia-acuta','bonetia-brevis'],'cystodytes-incrassatus'],
  ['quaternary','early-chordate',['micrascidites-pauciradiatus','rigaudia-multiradiata'],'pyrosoma-atlanticum']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 396);
assert.equal(batch.countAfter, 406);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '0c4cc319cac09098b9c04b6287cff02037bc19c451326d73a3782aec0ab1eb55');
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

// Each period and group can now supply all three choices for its own quiz.
for (const [period, category, , id] of pairs) {
  const filtered = app.filteredDinosaurs(catalog, {period, category, diet: 'all'});
  assert.equal(filtered.length, 3, id);
  const localQuiz = app.makeAtlasQuiz(filtered, 3);
  const pictures = app.makeQuiz(filtered, 3);
  const guided = ['ordovician','silurian','devonian','carboniferous','jurassic','neogene'].includes(period);
  assert.equal(pictures.length, guided ? 1 : 3);
  for (const q of localQuiz) {
    assert.equal(Boolean(q.trait), guided);
    if (!guided) continue;
    const answer = filtered.find(d => d.id === q.answerId);
    const text = answer.translations.cs;
    assert.equal(q.site, text.location);
    assert.ok(text.recognition.some(c => c.confidence === 'evidence' && c.sourceIds.length && c.text.cs === q.trait));
    assert.notEqual(q.trait, text.quizHint);
    assert.ok(!app.normalize(q.trait + ' ' + q.site).includes(app.normalize(text.displayName)));
  }
  if (guided) {
    assert.equal(new Set(localQuiz.map(q => q.trait)).size, 3);
    const missing = structuredClone(filtered);
    delete missing[1].translations.cs.recognition;
    assert.equal(app.makeAtlasQuiz(missing, 3).length, pictures.length);
    assert.deepEqual(app.makeAtlasQuiz(filtered.slice(0, 2)), []);
    assert.equal(app.makeAtlasQuiz(filtered, 2).length, 2);
  }
  assert.deepEqual(new Set(localQuiz.map(q => q.answerId)), new Set(ids(filtered)), id);
  assert.ok(localQuiz.every(q => q.optionIds.length === 3 && new Set(q.optionIds).size === 3 && q.optionIds.includes(q.answerId)), id);
}
console.log('PASS: ten period and group filters now have three species. Search, artwork, favorites and filtered quizzes verified.');
