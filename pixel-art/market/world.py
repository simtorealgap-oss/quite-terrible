"""Pass ne_110m_land.geojson from Natural Earth (public domain).
https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
"""
from pathlib import Path
import json, sys
from PIL import Image, ImageDraw
mask=Image.new('1',(240,100))
d=ImageDraw.Draw(mask)
for f in json.loads(Path(sys.argv[1]).read_text())['features']:
    geo=f['geometry']
    for poly in ([geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']):
        for i,ring in enumerate(poly):
            d.polygon([((lon+180)*2/3,(85-lat)*2/3) for lon,lat in ring],fill=int(i==0))
im=Image.new('RGBA',(1200,500))
d=ImageDraw.Draw(im)
for y in range(100):
    for x in range(240):
        if mask.getpixel((x,y)):d.rectangle((5*x,5*y,5*x+3,5*y+3),'#59718e')
im.save(Path(__file__).resolve().parents[2]/'static/world.png',optimize=True)
