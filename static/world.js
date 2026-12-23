'use strict';

document.addEventListener('qt:prices', async ({detail}) => {
  const box = $('#world');
  if (!box) return;
  box.hidden = true;
  if (detail.demo) return;
  const ui = T.marketUI;
  const markets = ['KR','US','JP','DE'];
  const country = m => T['market'+m].split(' · ')[0];
  const format = (n, code) => new Intl.NumberFormat(locale,{style:'currency',currency:code}).format(n);
  const fresh = q => q && Date.now() - Date.parse(q.at) <= 36*3600000;
  try {
    const response = await fetch(boot.static ? base+'/data/world.json' : '/api/world',{cache:'no-cache'});
    if (!response.ok) throw Error('world');
    const {models,fx} = await response.json();
    if (state.demo) return;
    const count = p => Object.values(p.quotes).filter(fresh).length;
    models.sort((a,b) => count(b)-count(a));
    box.innerHTML = `<header><h2>${esc(ui.map)}</h2>
      <select aria-label="${esc(ui.map)}">${models.map(p=>`<option value="${esc(p.id)}">${esc(nameOf(p))}</option>`).join('')}</select>
      <select aria-label="${esc(ui.convert)}">${markets.map(m=>`<option ${m===detail.market?'selected':''}>${CURRENCY[m]}</option>`).join('')}</select>${shareCard.button('world')}</header>
      <div class="atlas"><div class="earth"></div><div class="rank"></div></div>
      <footer><span></span><a href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noopener noreferrer">ECB · ${esc(ui.fx)} · ${esc(fx.date)} ↗</a></footer>`;
    const [model,units] = box.querySelectorAll('select');
    const params = new URLSearchParams(location.search);
    if (models.some(p => p.id === params.get('ram'))) model.value = params.get('ram');
    if (Object.values(CURRENCY).includes(params.get('currency'))) units.value = params.get('currency');
    let focus = null;
    function highlight(m) {
      focus = m;
      box.querySelectorAll('[data-land]').forEach(el => {
        el.classList.toggle('selected',el.dataset.land === m);
        el.setAttribute('aria-pressed',String(el.dataset.land === m));
      });
    }
    function draw() {
      const p = models.find(x => x.id === model.value);
      const valid = Date.now()-Date.parse(fx.date) < 7*DAY && Date.parse(fx.date) <= Date.now();
      const rows = markets.map(m => {
        const q = p.quotes[m], currency = CURRENCY[m];
        return {m,q,local:q ? format(q.price,currency) : '—',
          value: valid && fresh(q) ? q.price * fx.rates[units.value] / fx.rates[currency] : null};
      }).sort((a,b)=>(a.value ?? Infinity)-(b.value ?? Infinity));
      box.querySelector('.earth').innerHTML = rows.map(({m,value}) =>
        `<button data-land="${m}" aria-label="${esc(country(m))}">${m} <b>${value==null ? '—' : format(value,units.value)}</b></button>`).join('');
      box.querySelector('.rank').innerHTML = rows.map(({m,q,local,value},i) => `
        <button data-land="${m}"><span>${value==null?'—':i+1}</span>
        <span>${esc(country(m))}<small>${q ? esc(sourceName(q.source))+' · '+esc(when(q.at,false)) : esc(ui.unavailable)}</small></span>
        <span>${value==null ? '—' : format(value,units.value)}<small>${q && !fresh(q) ? esc(ui.old)+' ' : ''}${local}</small></span></button>`).join('');
      box.querySelector('footer span').textContent = ui.note+' '+(valid ? ui.hint : ui.expired);
      const compared = rows.filter(r => r.value != null);
      box.querySelector('[data-share="world"]').hidden = compared.length < 2;
      shareCard.bind(box,'world',()=>({
        title:ui.map, art:'world', market:units.value, value:nameOf(p), sub:'ECB · '+fx.date,
        rows:compared.map(r=>[country(r.m)+' · '+r.local,format(r.value,units.value)]),
        note:T.sharing.note, date:Math.max(...compared.map(r=>Date.parse(r.q.at))),
        query:{ram:p.id,currency:units.value}
      }));
      highlight(focus || rows[0].m);
    }
    box.onclick = e => {
      const el = e.target.closest('[data-land]');
      if (el) highlight(el.dataset.land);
    };
    model.onchange = units.onchange = () => { focus = null; draw(); };
    draw();
    box.hidden = false;
    if (location.hash === '#world') box.scrollIntoView();
  } catch {
    box.textContent = ui.map+' · '+T.loadError;
    box.hidden = false;
  }
});
