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
    let selected = '';
    const ui = T.marketUI;
    const dialog = $('#ledger');
    const dateTime = t => new Date(t).toLocaleString(locale, {
      year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:zone
    });
    const historyButton = mode => `<div class="play-links"><button class="records" data-history="${mode}" aria-haspopup="dialog">${esc(ui.details)} <span aria-hidden="true">↗</span></button>${shareCard.button(mode)}</div>`;
    function showLedger(mode, g, positions, total, mark) {
      const trading = mode === 'trade';
      const forecasts = g.pending ? [g.pending,...g.predictions] : g.predictions;
      const line = (name,detail,right,extra='') => `<li><div><b>${esc(name)}</b><small>${esc(detail)}</small></div><div><b>${esc(right)}</b><small>${esc(extra)}</small></div></li>`;
      const block = (title,items) => `<h3>${esc(title)} <span>${items.length}</span></h3>${items.length ? '<ol>'+items.join('')+'</ol>' : '<p>'+esc(ui.empty)+'</p>'}`;
      let balance = g.cash;
      const body = trading ? `
        <div class="ledger-totals"><div>${esc(text.assets)}<b>${cash(total)}</b></div><div>${esc(text.cash)}<b>${cash(g.cash)}</b></div><div>${esc(ui.profit)}<b>${cash(total-start)}</b></div></div>
        ${block(text.book,positions.map(([id,h]) => line(h.name,say('owned',{n:h.qty}),cash(mark([id,h])),live(product(id)) ? money(product(id).price)+' × '+h.qty : '*')))}
        ${positions.some(([id])=>!live(product(id))) ? '<p>* '+esc(text.fallback)+'</p>' : ''}
        ${block(ui.orders,g.trades.map(t => {
          const row = line(t.name,dateTime(t.at),text[t.kind]+' · '+cash(t.price),text.cash+' '+cash(balance));
          balance += t.kind === 'bought' ? t.price : -t.price;
          return row;
        }))}` : `
        <p>${esc(text.rule)}</p>
        ${block(ui.picks,forecasts.map(t => line(t.name,dateTime(t.time)+' · '+ui.picked+' '+text[t.pick],
            t.result ? text[t.result]+(t.end == null ? '' : ' · '+text[t.actual]) : ui.pending,
            cash(t.price)+(t.end == null ? '' : ' → '+cash(t.end))+(t.endAt ? ' · '+when(t.endAt,false) : ''))))}`;
      dialog.className = trading ? 'trade' : 'forecast';
      dialog.innerHTML = `<header class="play-art"><h2 id="ledger-title">${esc(trading ? text.trader : text.guess)}</h2>
        <span>${esc(trading ? say('start',{amount:cash(start)}) : say('score',g))}</span>
        <button type="button" aria-label="${esc(T.close)}" autofocus>×</button></header>
        <div class="ledger-body">${body}${g.legacy ? '<p>'+esc(ui.legacy)+'</p>' : ''}<p>${esc(text.saved)}</p></div>`;
      dialog.querySelector('button').onclick = () => dialog.close();
      if (!dialog.open) { dialog.showModal(); dialog.scrollTop = 0; }
    }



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
      g.last = {...bet, actual, result, end: expired ? null : units(next), endAt: next?.at};
      g.predictions.unshift(g.last);
      g.pending = null;
    }

    function play(action, value) {
      try {
        const raw = localStorage.getItem(key);
        const g = raw ? JSON.parse(raw) : {cash:start, holdings:{}, trades:[], wins:0, total:0};
        if (!g.predictions) {
          g.predictions = g.last ? [g.last] : [];
          g.legacy = g.total > g.predictions.length + Number(Boolean(g.pending)) || g.trades.length >= 10;
        }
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
            <header class="play-art"><h2>${esc(text.guess)}</h2><span>${esc(say('score',g))}</span></header>
            <div class="play-body">
            <div class="play-line">${name ? `<b>${esc(name)}</b><strong>${cash(bet?.price ?? units(target))}</strong>` : esc(text.waiting)}</div>
            <div class="play-buttons">${picks.map(choice).join('')}</div>
            <div class="play-info" role="status">
              ${bet ? `<b>${esc(say('locked',{pick:text[bet.pick]}))}</b> · ${esc(text.waiting)}` : esc(ui.predicted)}
              ${result ? `<div class="play-result">${esc(text[result.result])} · ${esc(result.name)} · ${esc(text[result.pick])} · ${cash(result.price)} → ${result.end == null ? '—' : cash(result.end)}</div>` : ''}
            </div>
            ${historyButton("forecast")}</div>
          </article>
          <article class="play-card trade">
            <header class="play-art"><h2>${esc(text.trader)}</h2><span>${esc(say('start',{amount:cash(start)}))}</span></header>
            <div class="play-body">
            <div class="play-line"><b>${esc(text.assets)}</b><strong>${cash(total)}</strong><span title="${esc(text.gain)}">${delta((total/start-1)*100,true)}</span></div>
            <div class="play-order">
              <select aria-label="${esc(text.trader)}" ${p ? '' : 'disabled'}>${choices.map(x => `<option value="${esc(x.id)}" ${selected === x.id ? 'selected' : ''}>${esc(nameOf(x))} · ${live(x) ? money(x.price) : '—'}</option>`).join('')}</select>
              ${tradeButton('buy',cost && g.cash >= cost)}${tradeButton('sell',cost && g.holdings[selected])}
            </div>
            <div class="play-info">${esc(text.cash)} <b>${cash(g.cash)}</b> · ${esc(say('owned',{n:g.holdings[selected]?.qty || 0}))} <b role="status">${esc(message)}</b></div>
            ${historyButton("trade")}</div>
          </article>
          <small>${esc(text.saved)}</small>`;
        if (!result && !bet && !target) root.querySelector('[data-share="forecast"]').hidden = true;
        shareCard.bind(root, 'forecast', () => ({
          title: result ? T.sharing.result : text.guess, art:'flight', market,
          value: result ? text[result.result] : bet ? text[bet.pick] : name,
          sub: result ? result.name : bet ? bet.name : text.guess,
          rows: result ? [[ui.picked, text[result.pick]], [when(result.time,false),cash(result.price)],
            [ui.actual, result.end == null ? '—' : cash(result.end)], [ui.picks, say('score',g)]]
            : [[ui.picked,bet ? text[bet.pick] : '—'], [name, cash(bet?.price ?? units(target))], [ui.picks,say('score',g)]],
          date:result?.endAt || bet?.time || target?.observed_at,
          note: result ? text.guess : ui.predicted
        }));
        shareCard.bind(root, 'trade', () => ({
          title:text.trader, art:'trader', market,
          value: ((total-start)>0?'+':'')+((total-start)/start*100).toFixed(2)+'%',
          sub:text.gain, rows:[[text.assets,cash(total)],[ui.profit,cash(total-start)],[text.book,String(positions.length)]],
          note:T.sharing.simulation, date:Date.now()
        }));
        for (const button of root.querySelectorAll('[data-history]')) {
          button.onclick = () => showLedger(button.dataset.history,g,positions,total,mark);
        }
        if (dialog.open) showLedger(dialog.className,g,positions,total,mark);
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
      if (!b || b.disabled || b.dataset.history || b.dataset.share) return;
      const action = b.dataset.trade;
      play(action || 'pick', b.dataset.pick);
      if (action) root.querySelector('button[data-trade="'+action+'"]:enabled')?.focus({preventScroll:true});
    };
    refresh = () => play();
    refresh();
  });
})();
