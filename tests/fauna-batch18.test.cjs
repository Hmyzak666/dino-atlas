const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.js');
const db = require('../dinosaurs.json');
const batch = require('../docs/fauna-batch18.json');

const pairs = [
  ['cambrian', 'fish', 'haikouichthys-ercaicunensis', 'metaspriggina-walcotti'],
  ['carboniferous', 'synapsid', 'archaeothyris-florensis', 'ianthasaurus-hardestiorum'],
  ['permian', 'fish', 'helicoprion-bessonowi', 'acanthodes-bronni'],
  ['triassic', 'early-tetrapod', 'mastodonsaurus-giganteus', 'gerrothorax-pulcherrimus'],
  ['jurassic', 'synapsid', 'kayentatherium-wellesi', 'tritylodon-longaevus'],
  ['cretaceous', 'early-tetrapod', 'beelzebufo-ampinga', 'koolasuchus-cleelandi'],
  ['cretaceous', 'other-reptile', 'simosuchus-clarki', 'pakasuchus-kapilimai'],
  ['paleogene', 'other-reptile', 'titanoboa', 'allaeochelys-crassesculpta'],
  ['neogene', 'arthropod', 'proplebeia-dominicana', 'lindenia-heeri'],
  ['quaternary', 'other-reptile', 'megalania', 'meiolania-platyceps']
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = rows => rows.map(row => row.id);
assert.equal(batch.previousCount, 306);
assert.equal(batch.countAfter, 316);
const previous = db.dinosaurs.slice(0, batch.previousCount);
const catalog = db.dinosaurs.slice(0, batch.countAfter);
const additions = catalog.slice(previous.length);
assert.equal(digest(JSON.stringify(previous)), 'bdd16bad185e940e57e8f60f69eab940fececfe4776234360e0a99ff5708ee49');
assert.deepEqual(ids(additions), pairs.map(row => row[3]));
assert.deepEqual(ids(batch.images), ids(additions));
assert.equal(new Set(batch.images.map(x => x.sourceSha256)).size, 10);
assert.equal(new Set(batch.images.map(x => x.sha256)).size, 10);

for (const [index, [period, category, original, id]] of pairs.entries()) {
  const filter = {period, category, diet: 'all'};
  assert.deepEqual(ids(app.filteredDinosaurs(previous, filter)), [original], id);
  assert.deepEqual(new Set(ids(app.filteredDinosaurs(catalog, filter))), new Set([original, id]), id);
  const animal = additions[index];
  const copy = animal.translations.cs;
  assert.equal(copy.recognition.length, 3);
  assert.equal(copy.sections.length, 6);
  const search = query => ids(app.filteredDinosaurs(catalog, {...filter, diet: animal.diet, query}));
  for (const query of [animal.scientificName, ...animal.aliases]) {
    assert.deepEqual(search(query), [id]);
  }
  // The short genus name also matches the family Tritylodontidae of Kayentatherium.
  const displayMatches = id === 'tritylodon-longaevus' ? [original, id] : [id];
  assert.deepEqual(search(copy.displayName), displayMatches);
  assert.deepEqual(ids(app.filteredDinosaurs(catalog, {...filter, favoritesOnly: true, favorites: new Set([id])})), [id]);
  assert.equal(animal.image.src, 'images/' + id + '.webp');
  const bytes = fs.readFileSync(path.join(__dirname, '..', animal.image.src));
  assert.equal(digest(bytes), batch.images[index].sha256, id);
}
const questions = app.makeQuiz(additions, additions.length);
assert.deepEqual(new Set(questions.map(item => item.answerId)), new Set(ids(additions)));
assert.ok(questions.every(q => q.optionIds.includes(q.answerId) && new Set(q.optionIds).size === 3));
console.log('PASS: ten period and group filters gain a second species, with sources, search, favorites, artwork and quiz coverage.');
