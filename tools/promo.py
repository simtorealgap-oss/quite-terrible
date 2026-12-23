"""Generate an English promo pack from observed prices. No X credentials or posting."""
import datetime as dt
import json
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from server import prices_payload
from store import parse_time, now, session
from world import world_payload

EAST = ZoneInfo('America/New_York')
BASE = 'https://quiteterrible.com/en/'
NAMES = {'KR':'Korea','US':'US','DE':'Germany','JP':'Japan'}
FX = {'KR':'KRW','US':'USD','DE':'EUR','JP':'JPY'}


def fresh(stamp, at):
    return stamp and 0 <= (at-parse_time(stamp)).total_seconds() <= 36*3600


def changes(products, days, at):
    out = []
    for p in products:
        if not p['price'] or not fresh(p['observed_at'],at):
            continue
        latest = parse_time(p['observed_at']).astimezone(EAST).date()
        previous = latest-dt.timedelta(days=days)
        prior = next((x['price'] for x in reversed(p['history'])
                      if parse_time(x['at']).astimezone(EAST).date()==previous),None)
        if prior:
            out.append((p['short'],p['price'],(p['price']/prior-1)*100))
    return out


def month_changes(products, day):
    last = day.replace(day=1)-dt.timedelta(days=1)
    first = last.replace(day=1)
    start = dt.datetime.combine(first,dt.time(),EAST)
    stop = dt.datetime.combine(last+dt.timedelta(days=1),dt.time(),EAST)
    rows = []
    with session() as db:
        for p in products:
            obs = db.execute("""SELECT observed_at,MIN(price) FROM prices WHERE market='US'
                    AND product_id=? AND stock!='out_of_stock' AND price>0 AND observed_at>=?
                    AND observed_at<? GROUP BY observed_at ORDER BY observed_at""",
                    (p['id'],start.astimezone(dt.timezone.utc).isoformat(),stop.astimezone(dt.timezone.utc).isoformat())).fetchall()
            if len(obs)>1 and parse_time(obs[0][0]).astimezone(EAST).date()==first and parse_time(obs[-1][0]).astimezone(EAST).date()==last:
                rows.append((p['short'],obs[-1][1]/100,(obs[-1][1]/obs[0][1]-1)*100))
    return rows


def movers(rows, title, period):
    if not rows:
        return None
    up = sorted([x for x in rows if round(x[2],1)>0],key=lambda x:-x[2])[:2]
    down = sorted([x for x in rows if round(x[2],1)<0],key=lambda x:x[2])[:2]
    chosen = up+down or rows[:4]
    items = [(n,f'${v:,.2f}',f'{c:+.1f}%' if round(c,1) else '0.0%') for n,v,c in chosen]
    return dict(title=title, subtitle='US  /  RAM + GPU', rows=items, art='trader',
                note=period+'   /   US listings, before shipping and tax',
                text=title+' (US)\n'+'\n'.join('  '.join(row) for row in items),url=BASE)


def make_cards(day, data, world, at):
    cards = {}
    scores = [(NAMES[m],d['ramPain']) for m,d in data.items()
              if d.get('ramPain') and fresh(d['ramPain']['observed_at'],at)]
    scores.sort(key=lambda x:-x[1]['score'])
    if scores:
        rows = [(name, str(p['count'])+' models',str(p['score'])+' / 100') for name,p in scores]
        summary = '   '.join(f"{name} {p['score']}" for name,p in scores)
        cards['pain'] = dict(title='RAM Pain Index',subtitle='HOW MUCH DOES IT HURT?',rows=rows,art='flight',
            note='0 = 90-day low, 100 = 90-day high. Models vary by market.',
            text='RAM Pain Index, out of 100\n'+summary+'\nEach market vs its own 90-day price range.',url=BASE+'#ram-pain')
        if day.weekday()==2:
            jokes=[('One more tab?', 'My wallet just ran out of memory.'),
                   ('RAM is temporary.', 'The screenshot of the price is forever.'),
                   ('Free up memory.', 'I closed 47 tabs. Still no discount.'),
                   ('Upgrade postponed.', 'My shopping cart is now a museum.')]
            title,line=jokes[day.isocalendar().week%len(jokes)]
            cards['comic']=dict(title=title,subtitle='RAM PAIN INDEX',rows=rows,art='trader',note=line,
                text=title+' '+line+'\n\nRAM Pain Index / 100\n'+summary+'\nWhere does your market land?',url=BASE+'#ram-pain')
    us=data['US']['products']
    cards['daily']=movers(changes(us,1,at),'Daily price moves','vs previous day')
    if day.weekday()==4:
        cards['weekly']=movers(changes(us,7,at),'7-day price moves','vs 7 days ago')
    if day.day==1:
        last = day-dt.timedelta(days=1)
        cards['monthly']=movers(month_changes(us,day),last.strftime('%B %Y recap'),'First to last day')
    if day.weekday()==0 and world:
        fx=world['fx']
        if 0 <= (day-dt.date.fromisoformat(fx['date'])).days < 7:
            for model in world['models']:
                items=[(NAMES[m],q['price']*fx['rates']['USD']/fx['rates'][FX[m]])
                       for m,q in model['quotes'].items() if fresh(q['at'],at)]
                if len(items)!=4:
                    continue
                items.sort(key=lambda x:x[1])
                cards['world']=dict(title=model['short'],subtitle='RAM AROUND THE WORLD',art='world',
                    rows=[(n,'USD',f'${v:,.2f}') for n,v in items],note='ECB '+fx['date']+'   /   Taxes and delivery vary by country.',
                    text=model['short']+' in four markets, converted to USD\n'+'\n'.join(f'{n}  ${v:,.2f}' for n,v in items)+'\nTaxes and delivery vary.',
                    url=BASE+'?ram='+model['id']+'&currency=USD#world')
                break
    return {k:v for k,v in cards.items() if v}


def render(card,day,path):
    from PIL import Image, ImageDraw, ImageFont
    ink='#121e34'
    art=card['art']
    tone={'trader':'#ffd697','world':'#82edc4','flight':'#a8e2ff'}[art]
    image=Image.new('RGB',(1080,1080),ink)
    d=ImageDraw.Draw(image)
    def label(x,y,s,size,color='white',width=950,align='la'):
        while size>16:
            font=ImageFont.load_default(size=size)
            if d.textlength(s,font=font)<=width:
                break
            size-=1
        d.text((x,y),s,font=font,fill=color,anchor=align,stroke_width=int(size>=42),stroke_fill=color)
    d.rectangle((0,0,1080,12),fill=tone)
    label(58,52,'Quite Terrible',46)
    label(1022,60,day.strftime('%b %d, %Y'),32,'#c4d3ec',390,'ra')
    d.rectangle((0,143,1080,401),fill=tone)
    sprite=Image.open(ROOT/'static'/f'{art}.png').convert('RGBA')
    sprite=sprite.resize((432,180) if art=='world' else (448,192),Image.Resampling.NEAREST)
    image.paste(sprite,(615,178 if art=='world' else 209),sprite)
    label(58,200,card['subtitle'],27,ink,565)
    label(58,257,card['title'],69,ink,558)
    for i,(name,mid,right) in enumerate(card['rows']):
        y=446+104*i
        label(58,y,name,45,width=423)
        label(505,y+8,mid,34,'#c4d3ec',226)
        label(1022,y,right,46,tone,260,'ra')
        d.line((58,y+78,1022,y+78),fill='#374b66',width=2)
    label(58,892,card['note'],39,width=960)
    label(58,983,'quiteterrible.com',48,tone)
    label(1022,1000,'DDR4   /   DDR5   /   RTX',26,'#c4d3ec',440,'ra')
    image.save(path,optimize=True)


def generate(archive, at=None):
    at=at or now()
    day=at.astimezone(EAST).date()
    folder=Path(archive)/'promo'/day.isoformat()
    if (folder/'index.json').exists():
        return folder
    data={m:prices_payload(m) for m in NAMES}
    world=world_payload(refresh=True) if day.weekday()==0 else None
    cards=make_cards(day,data,world,at)
    if not cards:
        return
    folder.mkdir(parents=True,exist_ok=True)
    for name,card in cards.items():
        render(card,day,folder/(name+'.png'))
        text=card['text']+'\n\n'+day.strftime('%b %d, %Y')+' · '+card['url']
        (folder/(name+'.txt')).write_text(text+'\n')
    pick=next(k for k in ['monthly','world','comic','weekly',*(['pain','daily'] if day.day%2 else ['daily','pain'])] if k in cards)
    (folder/'index.json').write_text(json.dumps(dict(day=str(day),featured=pick,cards=list(cards)),indent=2)+'\n')
    print('Promo pack:', folder, pick)
    return folder


if __name__=='__main__':
    generate(ROOT/'x-posts')
