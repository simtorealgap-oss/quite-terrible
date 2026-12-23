'use strict';

// Render locally. Only the fields selected for the preview ever reach the card.
const shareCard = (() => {
  const button = key => `<button type="button" data-share="${key}" aria-haspopup="dialog"><svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 13V2M5 7l5-5 5 5M3 11v6h14v-6"/></svg>${esc(T.sharing.label)}</button>`;

  async function draw(canvas, card) {
    const c = canvas.getContext('2d');
    const ink = '#121e34', cream = '#fffaf1', muted = '#b9cce0';
    const tone = {world:'#82edc4',pain:'#ff8a76',flight:'#a8e2ff',trader:'#ffd697'}[card.art];
    function rect(x,y,w,h,color) { c.fillStyle=color; c.fillRect(x,y,w,h); }
    function label(s,x,y,size,color=cream,width=950,align='left') {
      c.textAlign=align;
      c.fillStyle=color;
      do { c.font=`800 ${size--}px "Pretendard Variable",Arial,sans-serif`; }
      while (c.measureText(s).width > width && size > 18);
      c.fillText(s,x,y,width);
    }
    rect(0,0,1080,1080,ink);
    rect(0,0,1080,12,tone);
    label('Quite Terrible',62,92,48);
    const date = new Date(card.date).toLocaleDateString(locale,{year:'numeric',month:'short',day:'numeric'});
    label(card.market+'   /   '+date,1018,88,32,muted,535,'right');
    rect(60,132,960,2,'#42516b');
    label(card.title,60,225,64,tone);
    const wide = card.art==='world';
    if (card.art==='pain') {
      const score=card.score;
      label(card.value,56,418,155,cream);
      for(let i=0;i<20;i++) rect(62+48*i,480,40,42,i<Math.round(score/5)?tone:'#394861');
      label(card.sub,62,672,84);
      label(card.rows[0][1],62,758,43,muted);
      const svg = $('#ram-pain svg').cloneNode(true);
      svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
      svg.setAttribute('width','288');svg.setAttribute('height','168');
      const image = new Image();
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML.replace('var(--tone)',getComputedStyle($('#ram-pain')).getPropertyValue('--tone').trim()));
      await image.decode();
      c.drawImage(image,730,274,288,168);
    } else {
      const image = new Image();
      image.src = base+'/'+card.art+'.png';
      await image.decode();
      c.imageSmoothingEnabled = false;
      if (wide) {
        c.drawImage(image,633,276,380,158);
        label(card.value,60,350,62,cream,550);
        label(card.sub,62,420,35,muted);
      } else {
        rect(60,270,960,202,tone);
        c.drawImage(image,568,280,448,192);
        label(card.value,86,375,82,ink,500);
        label(card.sub,88,438,36,ink,490);
      }
      card.rows.forEach(([a,b],i)=>{
        const y=550+i*86;
        label(a,62,y,38,muted,490);
        label(b,1018,y,43,cream,440,'right');
        rect(62,y+22,956,2,'#31425e');
      });
    }
    label(card.note,62,917,39,cream);
    label('quiteterrible.com',62,1020,52,tone);
    label('DDR4   /   DDR5   /   RTX',1018,1015,28,muted,390,'right');
  }

  async function preview(key,card) {
    const t=T.sharing, dialog=$('#share-preview');
    const url=new URL('/'+boot.lang+'/', 'https://quiteterrible.com');
    for (const [k,v] of Object.entries(card.query||{})) url.searchParams.set(k,v);
    url.hash=key==='world'?'world':key==='pain'?'ram-pain':'games';
    const message=[card.title,card.value,card.sub].filter(Boolean).join(' · ');
    dialog.innerHTML=`<header><h2 id="share-heading">${esc(t.title)}</h2><button aria-label="${esc(T.close)}">×</button></header>
      <canvas width="1080" height="1080" aria-label="${esc(message)}"></canvas>
      <div class="share-options"></div><small role="status">${esc(T.loading)}</small>`;
    const notice=dialog.querySelector('small');
    dialog.querySelector('header button').onclick=()=>dialog.close();
    dialog.showModal();
    try {
      const canvas=dialog.querySelector('canvas');
      await draw(canvas,card);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!blob || !canvas.isConnected || !dialog.open) return;
      const file=new File([blob],'quite-terrible-'+key+'.png',{type:'image/png'});
      const temp=URL.createObjectURL(blob);
      dialog.addEventListener('close',()=>URL.revokeObjectURL(temp),{once:true});
      const options=dialog.querySelector('.share-options');
      const native=!!navigator.share && navigator.canShare?.({files:[file]});
      options.innerHTML=`${native?'<button class="native">'+esc(t.label)+'</button>':''}
        <a href="${temp}" download="${file.name}">${esc(t.save)}</a>
        <button class="copy">${esc(t.copy)}</button>
        <a target="_blank" rel="noopener noreferrer" href="https://twitter.com/intent/tweet?${esc(new URLSearchParams({text:message,url:url.href}))}">${esc(t.x)}</a>`;
      notice.textContent=t.hint;
      options.querySelector('.copy').onclick=async()=>{
        try { await navigator.clipboard.writeText(url.href); notice.textContent=t.copied; }
        catch { notice.textContent=url.href; }
      };
      if (native) options.querySelector('.native').onclick=async()=>{
        try {await navigator.share({files:[file],text:message+' '+url.href});}
        catch(e) {if(e.name!=='AbortError') notice.textContent=t.error;}
      };
    } catch {notice.textContent=t.error;}
  }
  function bind(root,key,read) {
    const el=root.querySelector('[data-share="'+key+'"]');
    el.onclick=()=>preview(key,read());
  }
  return {button,bind};
})();
