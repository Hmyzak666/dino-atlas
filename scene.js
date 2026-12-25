/* Two calibrated illustrations on one canvas. Pixel dimensions and variant
   rendering use the same placements, so changing palette never moves an animal. */
(function(root){
  'use strict';
  const W=1800,H=1040;
  // The measured span can be a shell or body segment. Only the matching
  // fraction of the drawing represents that distance in the source.
  const dimensions = {
    wingspan:'Rozpětí', length:'Délka', shoulder:'V kohoutku', height:'Výška',
    carapace:'Délka krunýře', standard:'Po kořen ocasu', colony:'Délka kolonie',
    diameter:'Průměr schránky', shellHeight:'Výška ulity', shellWidth:'Šířka schránky',
    snout:'Čenich až pánev', headBody:'Bez ocasu', tadpole:'Délka pulce',
    eyeWing:'Oko až konec krovek', tail:'Délka ocasu', vent:'Čenich až kloaka',
    imprint:'Výška otisku', body:'Délka těla', preserved:'Délka fosilie'
  };
  const vertical = kind => ['shoulder','height','shellHeight','imprint'].includes(kind);
  function geometry(items,human) {
    const shapes=items.map(({box,measure:m})=>{
      const fraction=m.spanFraction||1, ratio=box[2]/box[3];
      const width=vertical(m.kind)?m.valueM*ratio/fraction:m.valueM/fraction;
      return {width,height:width/ratio};
    });
    const personWidth=human*.31, gap=human?44:62;
    const total=shapes[0].width+shapes[1].width+personWidth;
    const scale=Math.min((W-94-gap*(human?2:1))/total,625/Math.max(human,...shapes.map(i=>i.height)));
    const half=(W-total*scale-(human?2:1)*gap)/2;
    const animal=shapes.map((i,n)=>({x:n?W-half-i.width*scale:half,w:i.width*scale,h:i.height*scale}));
    const person={x:animal[0].x+animal[0].w+gap+personWidth*scale/2,h:human*scale};
    const target=290/scale, p=Math.pow(10,Math.floor(Math.log10(target)));
    const ruler=([5,2,1].find(i=>i*p<=target)||1)*p;
    return {animal,person,scale,ruler};
  }
  function create({host,copy,escapeHtml:esc,measureLabel:units,heightChanged}){
    let frames=new Map(), extra={}, seq=0, items, height=1.8, silhouette=false, zoom=1, expanded=false;
    const $=id=>document.getElementById(id);
    async function load(){
      try {
        const response=await fetch('./scale.json',{cache:'no-cache'});
        if(!response.ok) throw new Error('scale.json');
        const info=await response.json();
        extra=info.extra;
        frames=new Map(info.sheets.flatMap(s=>Object.entries(s.frames).map(([id,box])=>[id,{src:s.src,box}])));
      }catch(error){console.warn('Obrázky v měřítku nejsou k dispozici.',error);}
    }
    function extend(animals) {
      // Only comparable estimates of whole length or wingspan join the old bar chart.
      // Explicitly hypothetical examples and shoulder heights stay in the picture.
      for(const a of animals){
        const m=extra[a.id];
        if(m&&!a.comparison&&!m.exampleOnly&&['length','wingspan'].includes(m.kind))
          a.comparison={...m,confidence:'estimate',note:{cs:m.note}};
      }
    }
    function measure(a){return extra[a.id]||a.comparison;}
    function supports(a){return !!(a&&frames.has(a.id)&&measure(a)?.valueM>0);}
    const label=m=>dimensions[m.kind]+' asi '+units(m.valueM)+(m.exampleOnly?' · nejistý model':'');
    const canvas=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
    async function sprite(a) {
      const {src,box}=frames.get(a.id);
      const img=new Image();
      await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=src;});
      const tile=canvas(box[2],box[3]),ctx=tile.getContext('2d');
      ctx.drawImage(img,...box,0,0,tile.width,tile.height);
      return {box,tile,measure:measure(a),name:copy(a).displayName,id:a.id};
    }
    function person(ctx,x,y,h) {
      ctx.save();ctx.translate(x,y-h);ctx.scale(h/100,h/100);
      ctx.fillStyle='#9e5125';
      const child=height===1.1;
      ctx.beginPath();ctx.arc(0,child?8.7:6.5,child?8.7:6.5,0,Math.PI*2);ctx.fill();
      if(child){ctx.translate(0,4);ctx.scale(.98,.96);}
      ctx.fill(new Path2D('M-3 11H3L4 14Q10 15 11 19L14 44L13 51Q11 53 10 49L9 43L6 27L6.5 46L8 53L7 73L6 93L9 98L8 100H2L1 95L0 59L-1 75L-2 95L-2 100H-9L-8 97L-6 93L-8 70L-8 53L-6 45L-6 27L-9 43L-10 50Q-12 53-14 49L-13 40L-11 20Q-11 16-4 14Z'));
      ctx.restore();
    }
    function draw(){
      if(!items)return;
      const panel=$('scene-canvas'), c=panel.getContext('2d'),g=geometry(items,height);
      const baseline=826;
      const bg=c.createLinearGradient(0,0,0,H);
      bg.addColorStop(0,'#faf8ed');bg.addColorStop(.79,'#e4e9d8');bg.addColorStop(.8,'#d9dfc9');bg.addColorStop(1,'#f3f0e2');
      c.fillStyle=silhouette?'#f7f5eb':bg;c.fillRect(0,0,W,H);
      if(!silhouette) {
        c.fillStyle='#c9d6c477';c.beginPath();c.moveTo(0,810);
        c.lineTo(0,670);c.bezierCurveTo(400,532,660,872,1140,700);c.bezierCurveTo(1380,606,1550,706,1800,592);c.lineTo(1800,826);c.lineTo(0,826);c.fill();
      }
      c.strokeStyle='#7a8e7c';c.lineWidth=2;c.beginPath();c.moveTo(0,baseline);c.lineTo(W,baseline);c.stroke();
      c.textBaseline='middle';c.textAlign='center';
      let marked=false;
      items.forEach((v,n)=>{
        const {x,w,h}=g.animal[n];
        let source=v.tile;
        const ink=n?'#7b4329':'#123f36';
        if(silhouette){
          source=canvas(v.tile.width,v.tile.height);
          const m=source.getContext('2d');m.drawImage(v.tile,0,0);
          m.globalCompositeOperation='source-in';m.fillStyle=ink;m.fillRect(0,0,source.width,source.height);
        }
        c.save();c.translate(n?x+w:x,baseline-h);if(n)c.scale(-1,1);
        c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
        c.drawImage(source,0,0,w,h);c.restore();
        const tx=n?W*.75:W*.25;
        c.fillStyle=ink;c.font='bold 64px Georgia, serif';c.fillText(v.name,tx,64,W*.466);
        c.font='500 43px sans-serif';c.fillText(label(v.measure),tx,134,W*.45);
        if(w<36||h<5){
          marked=true;
          c.fillStyle=ink;c.beginPath();c.moveTo(x+w/2,baseline-h-15);
          c.lineTo(x+w/2-13,baseline-h-43);c.lineTo(x+w/2+13,baseline-h-43);c.fill();
        }
      });
      if(height)person(c,g.person.x,baseline,g.person.h);
      const ruler=g.ruler*g.scale, rx=68,ry=907;
      c.strokeStyle='#1f4638';c.lineWidth=6;c.beginPath();
      c.moveTo(rx,ry-15);c.lineTo(rx,ry+15);c.moveTo(rx,ry);c.lineTo(rx+ruler,ry);
      c.moveTo(rx+ruler,ry-15);c.lineTo(rx+ruler,ry+15);c.stroke();
      c.fillStyle='#1f4638';c.font='bold 45px sans-serif';c.fillText(units(g.ruler),rx+ruler/2,971);
      c.font='500 40px sans-serif';c.fillStyle='#7b4329';
      if(height)c.fillText((height===1.1?'Dítě':'Dospělý')+' · '+units(height),W/2,921);
      c.fillStyle='#43584b';c.font='36px sans-serif';c.fillText('Orientační měřítko',W/2,height?982:945);
      c.font='bold 48px Georgia, serif';c.textAlign='right';c.fillText('Dino Atlas',W-62,952);
      $('scene-small').hidden=!marked;
      $('scene-fit').dataset.pixelsPerMetre=String(g.scale);
      host.querySelectorAll('[data-scene-kind]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.sceneKind==='shade')===silhouette)));
      host.querySelectorAll('[data-scene-cm]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sceneCm===Math.round(height*100))));
    }
    function magnify(value,px,py){
      const pan=$('scene-fit'),panel=$('scene-canvas');
      if(!pan)return;
      const x=px??pan.clientWidth/2,y=py??pan.clientHeight/2;
      const cx=(pan.scrollLeft+x)/zoom,cy=(pan.scrollTop+y)/zoom;
      zoom=Math.min(12,Math.max(1,value));
      panel.style.width=(100*zoom)+'%';
      pan.scrollLeft=cx*zoom-x;pan.scrollTop=cy*zoom-y;
      $('scene-reset').textContent=Math.round(100*zoom)+' %';
      $('scene-minus').disabled=zoom===1;$('scene-plus').disabled=zoom>=12;
    }
    function clear(){
      seq++;items=null;expanded=false;zoom=1;
      host.textContent='';host.hidden=true;
      $('compare-dialog').classList.remove('wide-scene');
    }
    function setHeight(h){if(items){height=h;draw();magnify(1);}}
    async function show(animals,reference) {
      clear();host.hidden=false;
      const missing=animals.filter(a=>!supports(a));
      if(missing.length){
        host.innerHTML='<p class="scene-note">Pro společný obrázek zatím chybí podklady u těchto zvířat. '+missing.map(a=>esc(copy(a).displayName)).join(', ')+'. Údaje z karet najdeš níže.</p>';
        return;
      }
      const ticket=seq;
      height=animals.some(a=>measure(a).valueM>=.5)?reference:0;
      host.innerHTML='<p role="status">Připravuji společné měřítko…</p>';
      try{
        const result=await Promise.all(animals.map(sprite));
        if(ticket!==seq)return;
        items=result;
        const names=items.map(v=>esc(v.name)+' · '+label(v.measure)).join(' / ');
        host.innerHTML=`<h3>Vedle sebe v měřítku</h3>
          <div class="scene-buttons" role="group" aria-label="Vzhled porovnání">
            <button type="button" class="button" data-scene-kind="photo">Fotorealisticky</button>
            <button type="button" class="button" data-scene-kind="shade">Siluety</button></div>
          <div id="scene-fit" tabindex="0" role="region" aria-label="Obrázek v měřítku, po přiblížení jej můžeš posouvat">
            <canvas id="scene-canvas" width="${W}" height="${H}" role="img" aria-label="${names}">${names}</canvas>
          </div>
          <div class="scene-buttons">
            <button id="scene-minus" type="button" class="button" aria-label="Oddálit" disabled>–</button>
            <button id="scene-reset" type="button" class="button" aria-label="Celý obrázek">100 %</button>
            <button id="scene-plus" type="button" class="button" aria-label="Přiblížit">+</button>
            <button id="scene-wide" type="button" class="button" aria-pressed="false">Zvětšit</button>
          </div>
          <div class="scene-buttons" role="group" aria-label="Postava na obrázku">
            <button type="button" class="button" data-scene-cm="0">Bez postavy</button>
            <button type="button" class="button" data-scene-cm="180">Dospělý<br>180 cm</button>
            <button type="button" class="button" data-scene-cm="110">Dítě<br>110 cm</button></div>
          <p id="scene-small" class="scene-note" hidden>Šipka označuje polohu drobného zvířete. Při velkém rozdílu může být menší než jeden bod obrázku.</p>
          <div class="scene-key">${items.map(v=>`<div><strong>${esc(v.name)}</strong>${label(v.measure)}</div>`).join('')}</div>
          <p class="scene-note">Měřítko vychází z uvedených rozměrů. U části zvířat známe jen rozměr krunýře nebo části těla. Zbytek kresby je přibližný. Postoj i zakřivení těla ovlivňují měřítko.</p>
          ${items.filter(v=>extra[v.id]).map(v=>`<details class="scene-estimate" ${v.measure.exampleOnly?'open':''}><summary>${esc(v.name)} · ${v.measure.exampleOnly?'nejistý model':'odhad'}</summary><p>${esc(v.measure.note)}</p><small>${esc(v.measure.url)}</small></details>`).join('')}
          <button type="button" class="button" id="scene-save">Uložit obrázek PNG</button>
          <span id="scene-status" role="status"></span>`;
        draw();
        const pan=$('scene-fit');
        const pointers=new Map();
        let base=0,baseZoom,drag;
        pan.addEventListener('pointerdown',e=>{
          pan.setPointerCapture(e.pointerId);
          pointers.set(e.pointerId,[e.clientX,e.clientY]);
          if(pointers.size===2) {
            const [a,b]=pointers.values();
            base=Math.hypot(a[0]-b[0],a[1]-b[1]);baseZoom=zoom;
          }
          drag=[e.clientX+pan.scrollLeft,e.clientY+pan.scrollTop];
        });
        pan.addEventListener('pointermove',e=>{
          if(!pointers.has(e.pointerId))return;
          pointers.set(e.pointerId,[e.clientX,e.clientY]);
          if(pointers.size===2&&base>0){
            const [a,b]=pointers.values(),r=pan.getBoundingClientRect();
            magnify(baseZoom*Math.hypot(a[0]-b[0],a[1]-b[1])/base,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);
          }else if(pointers.size===1&&drag){
            pan.scrollLeft=drag[0]-e.clientX;pan.scrollTop=drag[1]-e.clientY;
          }
        });
        const release=e=>{pointers.delete(e.pointerId);drag=null;};
        ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>pan.addEventListener(evt,release));
        pan.addEventListener('dblclick',e=>magnify(zoom>1?1:2,e.clientX-pan.getBoundingClientRect().left,e.clientY-pan.getBoundingClientRect().top));
      }catch(error){
        if(ticket===seq){items=null;host.innerHTML='<p role="alert">Obrázek se nepodařilo sestavit. Údaje z obou karet jsou níže.</p>';}
      }
    }
    host.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||!items)return;
      if(b.dataset.sceneKind){
        silhouette=b.dataset.sceneKind==='shade';draw();
      }else if(b.dataset.sceneCm) {
        height=Number(b.dataset.sceneCm)/100;draw();magnify(1);
        if(height) heightChanged(height);
        b.focus({preventScroll:true});
      }else if(b.id==='scene-minus')magnify(zoom/1.5);
      else if(b.id==='scene-plus')magnify(zoom*1.5);
      else if(b.id==='scene-reset')magnify(1);
      else if(b.id==='scene-wide'){
        expanded=!expanded;
        $('compare-dialog').classList.toggle('wide-scene',expanded);
        b.textContent=expanded?'Zmenšit':'Zvětšit';b.setAttribute('aria-pressed',String(expanded));
        $('scene-fit').scrollIntoView({block:'center'});
      }else if(b.id==='scene-save'){
        const file='Dino-Atlas-'+items.map(a=>a.id).join('-')+'.png';
        const url=$('scene-canvas').toDataURL('image/png');
        if(typeof window.DinoExport?.savePng==='function'){
          $('scene-status').textContent='Vyber místo pro uložení.';
          window.DinoExport.savePng(url.slice(url.indexOf(',')+1),file);
        }else{
          const a=document.createElement('a');a.href=url;a.download=file;a.click();
          $('scene-status').textContent='Obrázek je připravený ke stažení.';
        }
      }
    });
    window.addEventListener('dinoatlas-export',e=>{if($('scene-status'))$('scene-status').textContent=e.detail;});
    return {load,extend,show,clear,supports,setHeight};
  }
  if(typeof module==='object'&&module.exports)module.exports={geometry,dimensions};
  else root.DinoScene={create};
})(typeof window==='undefined'?globalThis:window);
