'use strict';
// Loaded before app.js. The prices event includes unavailable products' history.
(() => {
  let refresh = () => {};
  window.addEventListener('storage', () => refresh());
  document.addEventListener('qt:prices', ({detail}) => {
    const root = $('#games');
    if (!root) return;
    root.hidden = true;
    refresh = () => {};
    if (detail.demo) return;
    const {market, products} = detail;
    const key = 'qt-play-v1-' + market;
    const scale = ['US', 'DE'].includes(market) ? 100 : 1;
    const start = {KR: 10000000, JP: 1000000, US: 10000, DE: 10000}[market] * scale;
    const units = p => Math.round(p.price * scale);
    const cash = amount => money(amount / scale);
    const text = T.play;
    const say = (k, args) => text[k].replace(/\{(\w+)\}/g, (_, n) => args[n]);
    const zone = {KR:'Asia/Seoul', JP:'Asia/Tokyo', US:'America/New_York', DE:'Europe/Berlin'}[market];
    const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone: zone});
    const day = value => calendar.format(new Date(value));
    const product = id => products.find(p => p.id === id);
    const live = p => p?.price > 0 && bestOffer(p) && !bestOffer(p).held &&
      Date.now() - Date.parse(p.observed_at) <= 36 * 3600000;
    const picks = ['up','flat','down'];
    const directionOf = n => n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    let selected = '', opened = false;

    function settle(g) {
      const bet = g.pending;
      if (!bet) return;
      // Never grade against another model, an older sample or a same-day refresh.
      const next = product(bet.id)?.history.find(pt => day(pt.at) > bet.day && Date.parse(pt.at) > bet.time);
      const expired = Date.now() - bet.time >= 90 * DAY;
      if (!expired && !next) return;
      const actual = expired ? 'void' : directionOf(units(next) - bet.price);
      const result = actual === 'void' ? 'void' : actual === bet.pick ? 'hit' : 'miss';
      if (result === 'hit') g.wins++;
      g.last = {...bet, actual, result, end: expired ? null : units(next)};
      g.pending = null;
    }

    function play(action, value) {
      try {
        const raw = localStorage.getItem(key);
        const g = raw ? JSON.parse(raw) : {cash:start, holdings:{}, trades:[], wins:0, total:0};
        settle(g);
        const available = products.filter(live);
        const target = available.find(p => p.id === 'samsung-ddr5-32') ||
          available.find(p => p.category === 'ram' && p.capacity === 32) ||
          available.find(p => p.category === 'ram');
        const today = day(Date.now());
        const canPick = target && !g.pending && g.played !== today;
        if (action === 'pick' && target?.id !== root.dataset.target) action = null;
        root.dataset.target = target?.id || '';
        if (action === 'pick' && canPick && picks.includes(value)) {
          g.pending = {id:target.id, name:nameOf(target), day:today, time:Date.now(), price:units(target), pick:value};
          g.total++;
          g.played = today;
        }
        const requested = selected;
        const choices = products.filter(p => live(p) || g.holdings[p.id]);
        const p = choices.find(x => x.id === selected) || choices.find(x => x.id === target?.id) || choices[0];
        selected = p?.id;
        const cost = live(p) ? units(p) : 0;
        const held = g.holdings[selected]?.qty || 0;
        const buy = action === 'buy';
        let message = '';
        if (selected === requested && cost && ((buy && cost <= g.cash) || (action === 'sell' && held))) {
          g.cash += buy ? -cost : cost;
          const qty = held + (buy ? 1 : -1);
          if (qty) g.holdings[selected] = {qty, mark:cost, name:nameOf(p)};
          else delete g.holdings[selected];
          const trade = {name:nameOf(p), price:cost, at:Date.now(), kind:buy ? 'bought' : 'sold'};
          g.trades.unshift(trade);
          g.trades.length = Math.min(g.trades.length, 10);
          message = text[trade.kind] + ' · ' + cash(cost);
        }
        const encoded = JSON.stringify(g);
        if ((raw || action) && raw !== encoded) localStorage.setItem(key, encoded);
        const positions = Object.entries(g.holdings);
        const mark = ([id,h]) => h.qty * (live(product(id)) ? units(product(id)) : h.mark);
        const total = positions.reduce((sum, pos) => sum + mark(pos), g.cash);
        const result = g.last;
        const bet = g.pending;
        const name = bet?.name || (target && nameOf(target));
        const choice = k => `<button type="button" data-pick="${k}" aria-pressed="${bet?.pick === k}" ${canPick ? '' : 'disabled'}>${{up:'↗',flat:'→',down:'↘'}[k]} ${esc(text[k])}</button>`;
        const tradeButton = (k, enabled) => `<button type="button" data-trade="${k}" ${enabled ? '' : 'disabled'}>${esc(text[k])}</button>`;
        root.innerHTML = `
          <article class="play-card forecast">
            <header><h2>${esc(text.guess)}</h2><span>${esc(say('score',g))}</span></header>
            <div class="play-line">${name ? `<b>${esc(name)}</b><strong>${cash(bet?.price ?? units(target))}</strong>` : esc(text.waiting)}</div>
            <div class="play-buttons">${picks.map(choice).join('')}</div>
            <div class="play-info" role="status">
              ${bet ? `<b>${esc(say('locked',{pick:text[bet.pick]}))}</b> · ${esc(text.waiting)}` : esc(text.rule)}
              ${result ? `<div class="play-result">${esc(text[result.result])} · ${esc(result.name)} · ${esc(text[result.pick])} · ${cash(result.price)} → ${result.end == null ? '—' : cash(result.end)}</div>` : ''}
            </div>
          </article>
          <article class="play-card trade">
            <header><h2>${esc(text.trader)}</h2><span>${esc(say('start',{amount:cash(start)}))}</span></header>
            <div class="play-line"><b>${esc(text.assets)}</b><strong>${cash(total)}</strong><span title="${esc(text.gain)}">${delta((total/start-1)*100,true)}</span></div>
            <div class="play-order">
              <select aria-label="${esc(text.trader)}" ${p ? '' : 'disabled'}>${choices.map(x => `<option value="${esc(x.id)}" ${selected === x.id ? 'selected' : ''}>${esc(nameOf(x))} · ${live(x) ? money(x.price) : '—'}</option>`).join('')}</select>
              ${tradeButton('buy',cost && g.cash >= cost)}${tradeButton('sell',cost && g.holdings[selected])}
            </div>
            <div class="play-info">${esc(text.cash)} <b>${cash(g.cash)}</b> · ${esc(say('owned',{n:g.holdings[selected]?.qty || 0}))} <b role="status">${esc(message)}</b></div>
            <details ${opened ? 'open' : ''}><summary>${esc(text.book)} (${positions.length}) · ${esc(text.history)}</summary>
              ${positions.map(pos => `<div>${esc(pos[1].name)} × ${pos[1].qty} · ${cash(mark(pos))}${live(product(pos[0])) ? '' : ' *'}</div>`).join('') || esc(text.none)}
              ${positions.some(([id]) => !live(product(id))) ? `<div>* ${esc(text.fallback)}</div>` : ''}
              ${g.trades.length ? '<hr>' : ''}
              ${g.trades.map(t => `<div>${esc(when(t.at))} · ${esc(text[t.kind])} · ${esc(t.name)} · ${cash(t.price)}</div>`).join('')}
            </details>
          </article>
          <small>${esc(text.saved)}</small>`;
        root.querySelector('details').ontoggle = e => { opened = e.target.open; };
        root.querySelector('select').onchange = e => {
          selected = e.target.value;
          play();
          root.querySelector('select')?.focus({preventScroll:true});
        };
      } catch (error) {
        root.textContent = text.unavailable;
        console.warn(error.name);
      }
      root.hidden = false;
    }
    root.onclick = e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const action = b.dataset.trade;
      play(action || 'pick', b.dataset.pick);
      if (action) root.querySelector('button[data-trade="'+action+'"]:enabled')?.focus({preventScroll:true});
    };
    refresh = () => play();
    refresh();
  });
})();
