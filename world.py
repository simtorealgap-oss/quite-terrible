"""Compact public RAM comparison, independent of the visitor's market."""
import datetime as dt
import json
import math
import urllib.request
import xml.etree.ElementTree as ET
from store import ROOT, MARKETS, CURRENCY, PRODUCTS, product_view, session, now, stamp

ECB = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml'
CACHE = ROOT / 'config' / 'exchange.json'


def parse_rates(raw):
    node = ET.fromstring(raw).find('.//{*}Cube[@time]')
    date = dt.date.fromisoformat(node.attrib['time'])
    rates = {'EUR': 1}
    for item in node:
        code = item.get('currency')
        if code in CURRENCY.values():
            value = float(item.attrib['rate'])
            if not math.isfinite(value) or value <= 0:
                raise ValueError('Invalid rate')
            rates[code] = value
    if set(rates) != set(CURRENCY.values()):
        raise ValueError('Incomplete ECB feed')
    return {'date': date.isoformat(), 'rates': rates}


def exchange(refresh=False):
    saved = json.loads(CACHE.read_text())
    if refresh:
        try:
            with urllib.request.urlopen(ECB, timeout=12) as res:
                fresh = parse_rates(res.read(65536))
            if saved['date'] <= fresh['date'] <= now().date().isoformat():
                saved = fresh
        except (OSError, ValueError, ET.ParseError, KeyError, AttributeError) as exc:
            print('ECB update unavailable:', type(exc).__name__)
    return saved


def world_payload(refresh=False):
    fx = exchange(refresh)
    models = []
    at = now()
    with session() as db:
        for p in PRODUCTS:
            if p['category'] != 'ram':
                continue
            quotes = {}
            for market in MARKETS:
                item = product_view(db, p, market, at)
                best = next((o for o in item['offers'] if not o['stale'] and o['stock'] != 'out_of_stock'
                             and o['price']), None)
                if best:
                    quotes[market] = dict(price=best['amount'], at=best['observed_at'],
                                          source=best['source'], url=best['url'])
            models.append(dict(id=p['id'], short=p['short'], shortKo=p.get('shortKo'), quotes=quotes))
    return dict(fx=fx, models=models, generated=stamp(at))
