import unittest
from unittest.mock import patch
from world import exchange, parse_rates

XML = b"""<Envelope xmlns="urn:ecb"><Cube><Cube time="2026-12-22">
<Cube currency="USD" rate="1.1"/><Cube currency="JPY" rate="160"/>
<Cube currency="KRW" rate="1500"/></Cube></Cube></Envelope>"""


class World(unittest.TestCase):
    def test_ecb_base_and_rates(self):
        self.assertEqual(parse_rates(XML), {'date': '2026-12-22',
            'rates': {'EUR': 1, 'USD': 1.1, 'JPY': 160, 'KRW': 1500}})

    def test_reject_invalid_and_incomplete(self):
        for token in [b'0', b'-1', b'nan', b'inf']:
            with self.assertRaises(ValueError):
                parse_rates(XML.replace(b'1500', token))
        with self.assertRaises(ValueError):
            parse_rates(XML.replace(b'JPY', b'CAD'))

    def test_offline_fallback_keeps_original_date(self):
        with patch('urllib.request.urlopen', side_effect=TimeoutError):
            self.assertEqual(exchange(True), exchange(False))
