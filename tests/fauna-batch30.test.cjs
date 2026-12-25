const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch30.json');

const pairs = [
  ['silurian','arthropod',['acutiramus-bohemicus','aulacopleura-koninckii','eurypterus-remipes'],'calymene-blumenbachii'],
  ['devonian','other-invertebrate',['calceola-sandalina','furcaster-palaeozoicus','mucrospirifer-mucronatus'],'hercoceras-mirum'],
  ['carboniferous','arthropod',['arthropleura-armata','meganeura-monyi','pulmonoscorpius-kirktonensis'],'prolimulus-woodwardi'],
  ['permian','early-tetrapod',['branchiosaurus-remesi','diplocaulus-magnicornis','eryops-megacephalus'],'archegosaurus-decheni'],
  ['triassic','other-reptile',['euparkeria-capensis','hyperodapedon-gordoni','proganochelys-quenstedtii'],'desmatosuchus-spurensis'],
  ['cretaceous','bird',['confuciusornis-sanctus','hesperornis-regalis','ichthyornis-dispar'],'longipteryx-chaoyangensis'],
  ['cretaceous','mammal',['didelphodon-vorax','repenomamus-robustus','spinolestes-xenarthrosus'],'adalatherium-hui'],
  ['paleogene','fish',['diplomystus-dentatus','knightia-eocaena','mene-rhombea'],'heliobatis-radians'],
  ['neogene','other-reptile',['mourasuchus-atopus','purussaurus-brasiliensis','stupendemys-geographica'],'megalochelys-sivalensis'],
  ['quaternary','early-tetrapod',['leiopelma-waitomoensis','incilius-periglenes','palaeobatrachus-eurydices'],'rheobatrachus-silus']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 426);
assert.equal(batch.countAfter, 436);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), '2109aab6b3ae7d6dda6fb9ed265a8077cde629ae45eded7dbee37b0f9a5b4925');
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
assert.deepEqual(ids(batch.images.filter(row => row.sha256 !== row.sourceSha256)), [
  'desmatosuchus-spurensis', 'longipteryx-chaoyangensis', 'rheobatrachus-silus'
]);
const bird = additions.find(a => a.id === 'longipteryx-chaoyangensis');
assert.ok(bird.translations.cs.recognition.some(claim => claim.text.cs.includes('vnější prst delší než prostřední')));
for (const animal of additions) {
  const sources = [...animal.image.sourceIds, ...animal.facts.flatMap(c => c.sourceIds)];
  assert.ok(sources.length && sources.every(id => db.sources[id].url.startsWith('https://')), animal.id);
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
