const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cards } = require('../evolution.json');
const { stops, present, span } = require('../evolution.js');
const { extra, sheets } = require('../scale.json');
const { geometry, dimensions:labels } = require('../scene.js');
const { dinosaurs, searchCollections } = require('../dinosaurs.json');

function dimensions(name, alpha) {
  const b = fs.readFileSync(path.resolve(__dirname, '..', name));
  assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  if (alpha) {
    assert.equal(b.toString('ascii', 12, 16), 'VP8X');
    assert.ok(b[20] & 16, 'Transparent sheet: '+name);
    return [1+b.readUIntLE(24,3), 1+b.readUIntLE(27,3)];
  }
  assert.equal(b.toString('ascii', 12, 16), 'VP8 ');
  return [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383];
}

assert.equal(cards.length, 24);
assert.equal(new Set(cards.map(c=>c.id)).size, cards.length);
for (const c of cards) {
  assert.match(c.id,/^[a-z0-9-]+$/);
  for (const key of ['name','scientific','group','place','title','lead','life','diet','tools','find','limit','note']) {
    assert.ok(c[key]?.trim(), c.id+' '+key);
  }
  assert.ok(c.fromKa >= c.toKa && c.toKa >= 0);
  assert.ok(span(c).length > 8 && stops.some(k=>present(c,k)), c.id);
  if (c.heightCm) {
    assert.match(c.heightCm,/^\d+(–\d+)?$/);
    const [min,max=min] = c.heightCm.split('–').map(Number);
    assert.ok(min > 0 && min <= max);
  }
  assert.ok(c.sources.length);
  for (const [label,url] of c.sources) {
    assert.ok(label.length > 4);
    assert.equal(new URL(url).protocol, 'https:');
  }
  assert.equal(c.image,'portraits/'+c.id+'.webp');
  assert.deepEqual(dimensions(c.image,false), [1536,1024]);
}
assert.equal(stops[0],7000);
assert.equal(stops.at(-1),0);
for (const [i,k] of stops.entries()) {
  assert.ok(!i || k<stops[i-1]);
  assert.ok(cards.some(c=>present(c,k)), 'Empty timeline at '+k);
}
const at = k => cards.filter(c=>present(c,k)).map(c=>c.id).sort();
assert.deepEqual(at(0), ['homo-sapiens']);
assert.deepEqual(at(90), ['denisovane','homo-floresiensis','homo-neanderthalensis','homo-sapiens']);
assert.ok(at(3200).includes('australopithecus-afarensis'));
assert.deepEqual(cards.filter(c=>c.group==='Blízcí příbuzní').map(c=>c.id).sort(), ['denisovane','homo-neanderthalensis','homo-sapiens']);
assert.ok(dinosaurs.some(d=>d.id==='mamut-srstnaty'));

const animals = new Map(dinosaurs.map(d=>[d.id,d]));
const frames = new Map();
for (const s of sheets) {
  assert.deepEqual(dimensions(s.src,true), [s.width,s.height]);
  const seen = [];
  for (const [id,box] of Object.entries(s.frames)) {
    assert.ok(!frames.has(id) && animals.has(id),id);
    const [x,y,w,h] = box;
    assert.ok(box.length===4 && box.every(Number.isInteger) && x>=0 && y>=0 && w>0 && h>0 && x+w<=s.width && y+h<=s.height,id);
    for(const [a,b,c,d] of seen) assert.ok(x>=a+c || a>=x+w || y>=b+d || b>=y+h,'Overlapping crops: '+id);
    seen.push(box);
    const measure = extra[id] || animals.get(id).comparison;
    assert.ok(measure?.valueM > 0 && Object.hasOwn(labels,measure.kind),id);
    frames.set(id,{box,measure});
  }
}
assert.equal(Object.keys(extra).length,111);
assert.equal(Object.values(extra).filter(m=>m.exampleOnly).length,8);
for(const [id,m] of Object.entries(extra)) {
  assert.ok(frames.has(id) && !animals.get(id).comparison && m.note.length>20,id);
  assert.equal(new URL(m.url).protocol,'https:');
  assert.ok(m.spanFraction>0 && m.spanFraction<=1);
}
assert.equal(frames.size,344);
for(const a of dinosaurs) assert.equal(frames.has(a.id),Boolean(a.comparison || extra[a.id]), a.id);
const pexeso = searchCollections.find(s=>s.terms.includes('pexeso')).ids;
assert.equal(pexeso.length,32);
assert.ok(pexeso.every(id=>frames.has(id)));
const sprites = [...frames.values()];
let count=0;
for(let i=0;i<sprites.length;i++) for(let j=0;j<i;j++) {
  for (const height of [0,1.1,1.8]) {
    const pair = [sprites[i],sprites[j]];
    const {animal,person,scale,ruler} = geometry(pair,height);
    assert.ok(scale>0 && ruler>0 && ruler*scale<=291);
    assert.ok(animal[0].x>=46 && animal[0].x+animal[0].w < animal[1].x && animal[1].x+animal[1].w<=1754);
    assert.ok(person.h<=625.001 && Math.abs(person.h/scale-height)<1e-8);
    for (const n of [0,1]) {
      const m=pair[n].measure, r=animal[n];
      assert.ok(r.h>0 && r.w>0 && r.h<=625.001);
      const px=['shoulder','height','shellHeight','imprint'].includes(m.kind)?r.h:r.w;
      assert.ok(Math.abs(px*(m.spanFraction||1)/scale-m.valueM)<1e-8);
    }
  }
  count++;
}
console.log('PASS: '+cards.length+' portraits, '+stops.length+' timeline stops, '+frames.size+' sprites, '+count+' pairs at three reference heights.');
