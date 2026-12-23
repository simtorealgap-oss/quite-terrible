"""Run with the Pixel Art Studio scripts directory on PYTHONPATH."""
from pixelstudio import Sprite
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'static'
ink='#192039'; white='#fffdf5'; gold='#ffca46'; coral='#ff6257'
def draw(name):
    s=Sprite(112,48)
    r,l,e,p=s.rect,s.line,s.ellipse,s.polygon
    def star(x,y,c):
        l(x-2,y,x+2,y,c);l(x,y-2,x,y+2,c);s.px(x,y,white)
    def cloud(x,y):
        for a,b,w in [(0,0,32),(4,-2,24),(8,-5,12),(12,-7,6),(14,-8,3)]:
            r(x+a,y+b,x+a+w,y,white)
    def coin(x,y):
        e(x-6,y-6,x+6,y+6,ink);e(x-5,y-5,x+5,y+5,'#ed813d')
        e(x-5,y-5,x+4,y+4,gold);e(x-3,y-3,x+2,y+2,'#fb9636')
        r(x-1,y-2,x,y+1,'#fff7aa');l(x-2,y-4,x+1,y-4,white)
    if name=='flight':
        cloud(6,30);cloud(91,15);cloud(30,45)
        for x,y in [(20,9),(90,7),(99,32),(38,19),(56,39)]:star(x,y,white)
        for x,y in [(18,37),(28,35),(8,40),(24,38),(74,42)]: l(x,y,x+10,y-4,'#54a5d8')
        for side in [-1,1]:
            wing=[(66+side*x,y) for x,y in [(14,22),(23,18),(33,17),(38,13),(38,18),(34,22),(36,22),(34,26),(30,28),(31,29),(28,32),(19,32),(13,29)]]
            p(wing,white);p(wing,ink,False)
            for x,y in [(34,22),(31,27)]:l(66+side*x,y,66+side*(x-7),y+2,'#819ccd')
        r(47,13,85,31,ink);r(49,12,83,32,ink);r(49,14,83,30,'#138d88')
        r(49,14,82,27,'#51dfb0');r(49,14,82,15,'#ceffcc')
        for x in range(50,83,3):
            if x!=65:r(x,31,x+1,34,ink);r(x,31,x+1,33,gold)
        for x in [52,77]:r(x,19,x+3,23,ink);s.px(x,19,white);r(x-1,25,x+3,26,'#ff8682')
        r(62,22,70,26,ink);r(64,25,68,26,coral)
        l(66,12,66,8,ink);r(62,6,70,8,ink);r(55,5,65,6,coral);r(67,5,77,6,coral)
        r(61,17,71,17,'#96ffcd')
        for x in [52,76]:r(x,28,x+5,29,ink)
        star(43,6,gold);star(88,38,gold)
    else:
        e(70,4,103,37,'#fff6ae')
        for x,y in [(5,45),(13,38),(22,40),(32,31),(45,26),(57,35),(93,25),(100,20),(108,29)]:
            r(x,y,x+8,47,'#ed9074');r(x+3,y-2,x+5,y,'#ed9074')
            for a in range(y+2,45,4):r(x+2,a,x+3,a+1,'#ffcf89')
        # Ginger trader
        r(70,32,93,46,ink);r(72,34,91,45,'#427aab');r(78,33,84,41,white);r(80,35,82,40,coral)
        cat=[(64,27),(64,17),(66,15),(66,5),(69,5),(76,11),(86,11),(93,5),(96,5),(96,17),(98,19),(98,28),(93,33),(69,33)]
        p(cat,'#ffae46');p(cat,ink,False)
        p([(68,9),(68,15),(73,14)],coral);p([(94,9),(94,15),(89,14)],coral)
        for x in [77,81,85]:r(x,12,x+1,15,'#d46339')
        e(70,24,91,32,white)
        for x in [66,83]:
            r(x,18,x+12,24,ink);r(x+2,25,x+10,26,ink)
            l(x+2,22,x+5,19,white);l(x+5,22,x+8,19,'#73869e')
        r(78,19,84,20,ink);l(79,28,83,28,ink);s.px(81,29,ink)
        for x in [78,82]:l(x,30,x+1,30,ink);s.px(x+2,29,ink)
        for x in [64,94]:r(x,27,x+4,28,'#ff7e64')
        r(39,43,112,47,ink);r(40,44,112,45,'#a26861')
        # Chart terminal
        r(37,22,72,42,ink);r(39,24,70,40,'#526489');r(40,25,68,38,ink)
        for x in range(43,68,5):l(x,26,x,37,'#2a3c54')
        for a,b,c,d in [(42,36,49,31),(49,31,54,34),(54,34,65,27)]:
            for n in [0,1]:l(a,b+n,c,d+n,'#62efad')
        r(61,27,65,28,'#62efad');r(64,27,65,31,'#62efad')
        r(34,41,76,43,ink);r(35,42,75,42,'#9cafc8')
        for x,y in [(91,39),(100,35)]:
            for j in range(43,y-1,-4):
                r(x,j-4,x+10,j,ink);r(x+1,j-3,x+9,j-1,gold);r(x+2,j-3,x+3,j-1,white)
        coin(45,11);star(30,17,white);star(106,9,white);star(57,6,white)
    s.save_png(str(out/(name+'.png')))
    s.preview('/private/tmp/'+name+'.png',scale=4)
for name in ('flight','trader'):draw(name)
