import datetime as dt
import unittest
from unittest.mock import patch

from tools import promo


class PromoTests(unittest.TestCase):
    def cards(self, day, age=0):
        at = dt.datetime(2026, 12, day, 14, tzinfo=dt.timezone.utc)
        stamp = (at - dt.timedelta(hours=age)).isoformat()
        product = dict(id='test', short='DDR5', price=120, observed_at=stamp,
                       history=[dict(at=(at-dt.timedelta(days=d)).isoformat(), price=100)
                                for d in [1, 7]])
        data = dict(US=dict(products=[product], ramPain=dict(score=52, count=4, observed_at=stamp)))
        world = dict(fx=dict(date=str(at.date()), rates=dict.fromkeys(promo.FX.values(), 1)),
                     models=[dict(id='test', short='DDR5',
                                  quotes={m: dict(at=stamp, price=120) for m in promo.NAMES})])
        with patch.object(promo, 'month_changes', return_value=[('DDR5', 120, 20)]):
            return promo.make_cards(at.date(), data, world, at)

    def test_schedule(self):
        for day, special in [(1,'monthly'), (7,'world'), (9,'comic'), (11,'weekly')]:
            self.assertEqual(set(self.cards(day)), {'pain', 'daily', special})
        self.assertEqual(self.cards(10)['daily']['rows'][0][-1], '+20.0%')

    def test_stale(self):
        self.assertFalse(self.cards(7, 37))
        self.assertFalse(self.cards(9, 37))
