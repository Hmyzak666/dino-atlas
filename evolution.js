/* Offline human origins exhibit. Ages are thousands of years before present. */
(function (root) {
  'use strict';
  // Irregular stops preserve resolution near the present and at single dated finds.
  const stops = [7000,6500,6100,5800,5500,5200,4400,4200,3800,3500,3200,3000,2700,2500,2400,2200,2000,1980,1900,1800,1500,1200,900,800,700,500,400,335,300,250,200,134,110,100,90,60,50,40,28,12,0];
  const present = (a, ka) => a.fromKa >= ka && a.toKa <= ka;
  const years = ka => (ka * 1000).toLocaleString('cs-CZ');
  const date = ka => ka ? 'Před ' + years(ka) + ' lety' : 'Dnes';
  const span = a => a.fromKa === a.toKa ? date(a.fromKa) :
    a.toKa ? 'Před ' + years(a.fromKa) + ' až ' + years(a.toKa) + ' lety' : 'Od doby před ' + years(a.fromKa) + ' lety dodnes';
  const fold = word => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const messages = [
    [7000,'Kde začíná náš příběh?','Jednu z nejstarších stop možné lidské větve našli vědci v Čadu. Na časové ose můžeš přeskočit až k dnešním lidem.'],
    [4400,'V korunách i na zemi','Ardi se uměla přidržet větve palcem u nohy. Po zemi se dokázala pohybovat i po dvou.'],
    [3200,'Lucy v Etiopii','Zčásti dochovaná kostra ukazuje, že na chůzi po dvou nebyl potřeba mozek velký jako ten náš.'],
    [1980,'Tři rody v jedné krajině','Na jihu Afriky se v podobné době objevují nálezy australopitéků, parantropů i raných lidí rodu Homo.'],
    [300,'Kdo tu byl s námi?','Z doby prvních známých zástupců našeho druhu pocházejí i nálezy drobnějších lidí Homo naledi z jižní Afriky.'],
    [90,'Jedna rodina, dvě větve','Z malého úlomku kosti z Altaje se podařilo přečíst DNA dívky. Její matka byla neandertálka a otec denisovan.'],
    [28,'Pod Pálavou','V Dolních Věstonicích lidé tvarovali z hlíny postavy lidí i zvířat. Na jedné z nich, slavné venuši, se zachoval otisk dětského prstu.'],
    [0,'I ty patříš do příběhu','Ze všech těchto větví dnes žije jen náš druh. V DNA mnoha lidí ale zůstaly i malé stopy po setkání s dávnými příbuznými.']
  ];
  function create({element, escapeHtml: esc, readControls, navigate}) {
    const $ = id => document.getElementById(id);
    let list, selected, loading, token = 0, scroll = 0, previousFocus;
    let mode = 'time', ka = 90, term = '', human = 180, branch = '';
    const portrait = (c,lazy=true) => `<img width="1536" height="1024" ${lazy?'loading="lazy"':''} src="${esc(c.image)}" alt="Možná podoba · ${esc(c.name)}">`;
    const cardLink = c => `<a href="#vyvoj/${c.id}" class="origin-card" data-origin="${c.id}">
      ${portrait(c)}<span><strong>${esc(c.name)}</strong><i>${esc(c.scientific)}</i><small>${esc(c.place)}</small></span></a>`;
    function enter(hash) {
      const current = ++token;
      element.hidden = false;
      if (list) { draw(hash); return; }
      element.innerHTML = '<p role="status">Načítám vývoj člověka…</p>';
      if (!loading) loading = fetch('./evolution.json', {cache:'no-cache'}).then(res=>{
        if (!res.ok) throw new Error('evolution');
        return res.json();
      }).then(data=>{list=data.cards;});
      loading.then(()=>{if (token===current) draw(hash);}).catch(()=>{
        loading = null;
        if (token===current) element.innerHTML='<p role="alert">Karty se nepodařilo načíst.</p><button id="origin-retry" type="button" class="button">Zkusit znovu</button>';
      });
    }
    function leave() {
      token++;
      if (!element.hidden && !selected) scroll=window.scrollY;
      element.hidden=true;
    }
    function draw(hash) {
      const id = hash.split('/')[1];
      selected = list.find(c=>c.id===id);
      document.title = (selected ? selected.name : 'Vývoj člověka') + ' — Dino Atlas';
      if (selected) {
        detail(selected);
        window.scrollTo(0,0);
        $('origin-heading').focus({preventScroll:true});
        return;
      }
      element.innerHTML = `<div class="origin-intro">
        <p class="eyebrow">Sedm milionů let · ${list.length} karet</p>
        <h1 id="origin-heading" tabindex="-1">Vývoj člověka</h1>
        </div><div class="origin-modes" role="group" aria-label="Zobrazení vývoje člověka">
        <button type="button" data-origin-mode="time">Časová osa</button>
        <button type="button" data-origin-mode="tree">Rodokmen</button>
        <button type="button" data-origin-mode="list">Všechny karty</button></div>
        <div id="origin-tools"></div><div id="origin-content"></div>
        <details class="origin-guide"><summary>Jak číst časovou osu a portréty</summary>
          <p>Každý krok je vybraná zastávka. Ke dnešku se časové rozestupy zkracují. Zobrazujeme přibližné intervaly podle známých nálezů a odhadů. Jediný datovaný nález zobrazíme jako jeden bod. Počátek ani konec řady obvykle neurčuje přesný vznik ani zánik skupiny.</p>
          <p>Překrytí v čase ještě neznamená setkání na stejném místě. Dávné populace třídíme podle znaků i DNA. U části z nich se badatelé neshodnou, zda jde o samostatný druh. Denisovany uvádíme jako skupinu.</p>
          <p>Portréty jsou umělecké rekonstrukce vytvořené s pomocí AI. Z kostí nelze spolehlivě zjistit všechny rysy, účes nebo barvy. Rozměry jsou odhady a u mnoha nálezů chybějí. Podklady najdeš na konci karet.</p>
        </details>`;
      renderMode();
      requestAnimationFrame(()=>{
        if (element.hidden || selected) return;
        window.scrollTo(0,scroll);
        const focus = previousFocus && element.querySelector('[data-origin="'+previousFocus+'"]');
        (focus||$('origin-heading')).focus({preventScroll:true});
      });
    }
    function renderMode() {
      element.querySelectorAll('[data-origin-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.originMode===mode)));
      const tools=$('origin-tools');
      tools.innerHTML=mode==='list'? `<label class="origin-search">Jméno, místo nebo nález
        <input type="search" id="origin-search" placeholder="Zkus Lucy nebo Věstonice" value="${esc(term)}" autocomplete="off"></label>` :
        `<div class="origin-time"><div class="origin-step">
          <button type="button" class="button" data-age-step="-1" aria-label="Dál do minulosti">‹</button>
          <output id="origin-date" for="origin-slider"></output>
          <button type="button" class="button" data-age-step="1" aria-label="Blíž k dnešku">›</button></div>
          <input type="range" id="origin-slider" aria-label="Vyber dobu" min="0" max="${stops.length-1}" step="1" value="${stops.indexOf(ka)}">
          <div class="origin-ticks">${[[7000,'7 mil. let'],[3200,'Lucy'],[1980,'1,98 mil.'],[90,'90 tis.'],[0,'Dnes']].map(([v,l])=>`<button data-ka="${v}" type="button" aria-label="${date(v)}">${l}</button>`).join('')}</div>
        </div>`;
      update();
    }
    function update() {
      let chosen;
      if (mode!=='list') {
        $('origin-date').textContent=date(ka);
        $('origin-slider').value=stops.indexOf(ka);
        $('origin-slider').setAttribute('aria-valuetext',date(ka));
        element.querySelectorAll('[data-ka]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.ka===ka)));
        element.querySelectorAll('[data-age-step]').forEach(b=>b.disabled=stops[stops.indexOf(ka)+Number(b.dataset.ageStep)]===undefined);
        chosen = list.filter(c=>present(c,ka));
      } else {
        const words=fold(term).split(/\s+/);
        chosen=list.filter(c=>{
          const text=fold([c.name,c.scientific,c.place,c.title,c.group,c.lead,c.find,c.life,c.diet,c.tools,c.limit,c.id.replace(/-/g,' ')].join(' '));
          return words.every(w=>text.includes(w));
        });
      }
      const msg=messages.find(m=>m[0]===ka);
      const note=mode==='time' && msg ? `<aside class="origin-story"><h3>${msg[1]}</h3><p>${msg[2]}</p>${ka===28?'<a href="#dinosaurus/mamut-srstnaty">Prohlédnout mamuta srstnatého ›</a>':''}</aside>` : '';
      $('origin-content').innerHTML=mode==='tree' ? tree() :
        `<h2 class="origin-count" aria-live="polite">${mode==='time'?(ka?'Kdo tehdy žil?':'Kdo žije dnes?'):'Nalezené karty'} <small>${chosen.length} z ${list.length}</small></h2>
        ${mode==='time' && chosen.length>1?'<p class="origin-sub">Ve stejné době, často na různých místech.</p>':''}
        ${chosen.length ? `<div class="origin-grid">${chosen.map(cardLink).join('')}</div>` : '<p>Zkus kratší jméno nebo jiný název.</p>'}
        ${note}`;
    }
    // The fossil groups are collections, not a series of named ancestors.
    // Only the recent DNA-supported split is drawn with solid lines.
    function tree() {
      const sets=[...new Set(list.map(c=>c.group))];
      const relatives=list.filter(c=>c.group==='Blízcí příbuzní');
      const leaf = id=>{
        const c=relatives.find(x=>x.id===id);
        return `<a href="#vyvoj/${id}" data-origin="${id}" class="origin-leaf ${present(c,ka)?'living':''}">
          ${portrait(c,false)}<span>${esc(c.name)}</span>${present(c,ka)?'<b>V této době</b>':''}</a>`;
      };
      const family=(name)=>{
        const members=list.filter(c=>c.group===name);
        const live=members.filter(c=>present(c,ka)).length;
        return `<li><button type="button" class="origin-branch" data-branch="${esc(name)}" aria-expanded="${name===branch}">
          <span>${esc(name)}</span><small>${live ? live+' v této době' :members.length+(members.length<5?' karty':' karet')}</small><b aria-hidden="true">${name===branch?'−':'+'}</b>
          </button>${name===branch?`<div class="origin-buds">${members.map(c=>`<a data-origin="${c.id}" href="#vyvoj/${c.id}" class="${present(c,ka)?'living':''}">
          ${portrait(c)}<span>${esc(c.scientific)}<small>${present(c,ka)?'V této době · ':''}${span(c)}</small></span></a>`).join('')}</div>`:''}</li>`;
      };
      return `<div class="origin-family"><h2>Jak jsme si příbuzní?</h2>
        <p>Neandertálci a denisované měli navzájem bližšího společného předka než s námi. Posuň čas a sleduj, které větve se zvýrazní.</p>
        <div class="origin-dna"><strong>Společná populace předků</strong>
          <div class="origin-fork">${leaf('homo-sapiens')}<div class="origin-sisters"><span>Společná větev</span>
            <div class="origin-fork">${leaf('homo-neanderthalensis')}${leaf('denisovane')}</div></div></div>
        </div>
        <aside class="origin-story"><h3>Větve se znovu setkávaly</h3><p>DNA dokládá, že lidé našeho druhu měli potomky s neandertálci i denisovany. Známe i dívku, která měla neandertálskou matku a denisovanského otce.</p>
        <a href="#vyvoj/denisovane" data-origin="denisovane">Nález z Denisovy jeskyně ›</a></aside>
        <h2>Starší a další větve</h2><p>Přerušované čáry seskupují podobné nálezy. U těchto skupin často neznáme přesné pořadí rozvětvení ani přímé předky.</p>
        <ul class="origin-limbs">${sets.filter(x=>x!=='Blízcí příbuzní').map(family).join('')}</ul></div>`;
    }
    function metrics(c) {
      const entry=(term,v,u)=>`<div><dt>${term}</dt><dd>${v ? esc(v)+' '+u : 'Neznámá'}</dd></div>`;
      return `<dl class="origin-metrics">${entry('Výška',c.heightCm,'cm')}${entry('Hmotnost',c.massKg,'kg')}
        ${entry('Objem mozkovny',c.brainCm3,'cm³').replace('Neznámá','Neznámý')}</dl>
        <p class="origin-sub">${esc(c.note)}. Velikost mozkovny sama nevypovídá o inteligenci.</p>
        ${c.heightCm ? '<div id="origin-scale"></div>' : '<p>Pro srovnání s dnešním člověkem chybí dostatečně spolehlivá výška dospělého.</p>'}`;
    }
    function scale(c) {
      const [low,high=low]=c.heightCm.split('–').map(Number);
      const full=Math.max(human,high);
      const row=(name,label,min,max)=>`<div class="origin-gauge"><span>${esc(name)}</span><b>${esc(label)} cm</b>
        <div><i style="width:${max/full*100}%"><span style="width:${min/max*100}%"></span></i></div></div>`;
      $('origin-scale').innerHTML=`<div class="origin-modes">${[180,110].map(h=>`<button type="button" data-origin-cm="${h}" aria-pressed="${h===human}">${h===180?'Dospělý':'Dítě'} · ${h} cm</button>`).join('')}</div>
        ${row(c.name,c.heightCm,low,high)}${row('Dnešní člověk',String(human),human,human)}
        ${low!==high?'<p class="origin-sub">Světlejší úsek ukazuje rozdíl mezi uvedenými odhady výšky.</p>':''}`;
    }
    function detail(c) {
      const i=list.indexOf(c);
      const alt=list.filter(other=>other!==c && other.fromKa>=c.toKa && other.toKa<=c.fromKa);
      element.innerHTML=`<nav class="origin-pager" aria-label="Listovat kartami vývoje">
        <a class="button" id="origin-back" href="#vyvoj">‹ Zpět na vývoj</a>
        <button type="button" class="button" data-card-step="-1" aria-label="Předchozí karta" ${i?'':'disabled'}>‹</button>
        <small>${i+1}/${list.length}</small><button type="button" class="button" data-card-step="1" aria-label="Další karta" ${i===list.length-1?'disabled':''}>›</button>
      </nav><article class="origin-detail">
        <div class="origin-hero"><figure>${portrait(c,false)}<figcaption>Rekonstrukce s pomocí AI · přesná podoba je nejistá</figcaption></figure>
          <div><p class="eyebrow">${esc(c.group)}</p><h1 id="origin-heading" tabindex="-1">${esc(c.name)}</h1>
          <i>${esc(c.scientific)}</i><p class="origin-where"><strong>${span(c)}</strong><br>${esc(c.place)}</p>
          ${readControls('origins','Přečíst kartu')}</div></div>
        <div class="origin-body">
          <h2>${esc(c.title)}</h2><p>${esc(c.lead)}</p><p>${esc(c.life)}</p>
          <aside class="origin-story"><h3>Nález</h3><p>${esc(c.find)}</p>${c.id==='homo-sapiens'?'<a href="#dinosaurus/mamut-srstnaty">Mamut srstnatý v atlasu ›</a>':''}</aside>
          <h2>Jak žili?</h2><h3>Potrava</h3><p>${esc(c.diet)}</p><h3>Nástroje</h3><p>${esc(c.tools)}</p>
          <h2>Rozměry a odhady</h2>${metrics(c)}
          <aside class="origin-story"><h3>Co zůstává nejisté?</h3><p>${esc(c.limit)}</p></aside>
          ${alt.length?`<details class="origin-guide"><summary>Koho ještě známe z té doby? (${alt.length})</summary><p>Období se překrývají alespoň zčásti. Jde o čas, místa se mohou lišit.</p>
            <div class="origin-buds">${alt.map(a=>`<a href="#vyvoj/${a.id}" data-origin="${a.id}">${portrait(a)}<span>${esc(a.name)}<small>${span(a)}</small></span></a>`).join('')}</div></details>`:''}
          <details class="origin-guide"><summary>Zdroje a další čtení (${c.sources.length})</summary>
          ${c.sources.map(([name,url])=>`<p><b>${esc(name)}</b><br><span class="origin-source">${esc(url)}</span></p>`).join('')}</details>
          <a class="button origin-return" href="#vyvoj">‹ Zpět na vývoj člověka</a>
        </div></article>`;
      if (c.heightCm) scale(c);
    }
    element.addEventListener('input',e=>{
      if (e.target.id==='origin-slider') {
        ka=stops[+e.target.value];
        if(mode==='tree') branch=list.find(c=>present(c,ka)&&c.group!=='Blízcí příbuzní')?.group||'';
      }
      else if(e.target.id==='origin-search') term=e.target.value;
      else return;
      update();
    });
    element.addEventListener('click',e=>{
      const t=e.target.closest('button,a');
      if(!t||t.disabled)return;
      const d=t.dataset;
      if(t.id==='origin-retry') enter(location.hash);
      if(d.originMode){
        mode=d.originMode;
        if(mode==='tree') branch=list.find(c=>present(c,ka)&&c.group!=='Blízcí příbuzní')?.group||'';
        renderMode();
      }
      if(d.ageStep||d.ka){
        ka=d.ka?+d.ka:stops[stops.indexOf(ka)+Number(d.ageStep)];
        if(mode==='tree') branch=list.find(c=>present(c,ka)&&c.group!=='Blízcí příbuzní')?.group||'';
        update();
      }
      if(d.branch){
        branch=branch===d.branch?'':d.branch;
        update();
        element.querySelector('[data-branch="'+d.branch+'"]').focus();
      }
      if(d.originCm&&selected) {
        human=Number(d.originCm);scale(selected);
        element.querySelector('[data-origin-cm="'+human+'"]').focus({preventScroll:true});
      }
      if(d.origin && !selected) { previousFocus=d.origin;scroll=window.scrollY; }
      if(d.cardStep) {
        const c=list[list.indexOf(selected)+Number(d.cardStep)];
        if(c) navigate('#vyvoj/'+c.id);
      }
    });
    function narration() {
      const c=selected;
      return c?[c.name+'.',span(c)+'.',c.place+'.',c.title+'.',c.lead,c.life,c.find,c.diet,c.tools,c.limit].join(' '):'';
    }
    return {enter,leave,narration};
  }
  const api={create,stops,present,span};
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.DinoOrigins=api;
})(typeof window==='undefined'?globalThis:window);
