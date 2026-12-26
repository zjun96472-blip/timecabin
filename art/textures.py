"""Original procedural surface and print artwork. Run with Pillow + NumPy."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np, random, math
from math import sin,cos,pi
from pathlib import Path
out=Path(__file__).parent/'maps'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(289)
random.seed(52)
r=random.random
def save(im,name,grain=3):
    a=np.asarray(im.convert('RGB')).astype('float32')
    a+=rng.normal(0,grain,(*a.shape[:2],1))
    Image.fromarray(a.clip(0,255).astype('uint8')).save(out/(name+'.jpg'),quality=94,subsampling=0)
def noise(w,h,size=1024):
    return np.array(Image.fromarray(rng.normal(0,1,(h,w)).astype('float32')).resize((size,size),Image.Resampling.BICUBIC))
y,x=np.mgrid[0:1024,0:1024]
for name,c in [('oak',[172,110,66]),('walnut',[119,69,44]),('rose',[142,68,38])]:
    f=y+noise(4,8)*3+sin(r()*4)*np.cos(x/87)+noise(8,45)*.6
    g=noise(4,36)*8+noise(7,250)*7+noise(18,690)*4+noise(4,5)*6
    g+=np.sin(f*.36)*4-15*np.maximum(0,np.sin(f*.37))**16+3*np.sin(f*1.83)
    save(Image.fromarray((np.array(c)+g[...,None]*[1,.85,.7]).clip(0,255).astype('uint8')),name,3)
base=Image.new('RGB',(512,512),'#244149')
d=ImageDraw.Draw(base)
for u in range(-1,6):
 for v in range(-1,6):
    X=u*128;Y=v*128
    d.polygon([(X-64,Y),(X,Y-64),(X+64,Y),(X,Y+64)],outline='#395356',width=2)
    for i in range(4):
        a=i*pi/2
        for sign in [-1,1]:
            d.line([(X+cos(a)*j-sin(a)*sign*10*sin(j*pi/46),Y+sin(a)*j+cos(a)*sign*10*sin(j*pi/46)) for j in range(47)],fill='#425b59',width=2)
    d.ellipse((X-4,Y-4,X+4,Y+4),'#897962')
save(base,'wall',4)
def font(n,cn=False):
    return ImageFont.truetype('C:/Windows/Fonts/'+('simkai.ttf' if cn else 'georgia.ttf'),n)
N=2048
im=Image.new('RGB',(N,N),'#233c4b')
d=ImageDraw.Draw(im)
def polar(a,l):return (1024+sin(a)*l,1024-cos(a)*l)
gold='#d8ae6e';bone='#eed8a7';red='#9d4836'
for l,b,c in [(1006,25,red),(975,10,gold),(947,32,'#47676b'),(915,6,gold),(864,75,red),(815,5,bone),(780,9,gold),(705,3,gold),(565,3,gold),(430,12,red),(415,3,bone),(390,30,'#426467'),(360,6,gold),(220,3,bone),(85,7,gold)]:
    d.ellipse((1024-l,1024-l,1024+l,1024+l),outline=c,width=b)
for count,L,M,W,col in [(180,952,24,12,gold),(90,860,41,24,bone),(48,777,90,29,'#c57a47'),(24,569,145,36,'#578181'),(48,394,19,19,gold),(16,310,77,38,red),(8,0,350,36,gold),(8,0,225,22,bone)]:
    for i in range(count):
        a=(i+(.5 if L==569 else 0))*2*pi/count
        points=[polar(a,L+M),polar(a+math.atan2(W,max(L,80)),L),polar(a,L-M),polar(a-math.atan2(W,max(L,80)),L)]
        if L==0:points=[polar(a,M),polar(a+.38,W*2),polar(a,0),polar(a-.38,W*2)]
        d.polygon(points,fill=col)
        d.polygon([points[0],points[1],polar(a,L),points[2]],fill='#694433' if L else '#a3432f')
for i in range(120):
    a=i*pi/60
    d.line([polar(a,703),polar(a,684 if i%5 else 655)],gold,4)
    if not i%10:d.text(polar(a,621),str((i//10) or 12),bone,font(50),anchor='mm')
    d.line([polar(a,480+50*sin(a*12)),polar(a+pi/60,480+50*sin((a+pi/60)*12))],gold,5)
save(im,'carpet',12)
def landscape(i):
    n=1536 if not i else 640
    pal=[['#040926','#0d2868','#274989','#ba7799','#0c183c'],['#184587','#67b1c9','#d0dcce','#ffd398','#174453'],['#612f5d','#d06050','#ffc470','#fdbc80','#572845'],['#204367','#4e8590','#d3cf99','#fbd699','#184035'],['#1b1836','#5d457e','#d17c7a','#fbca97','#372543']][i%4+1 if i>4 else i]
    img=Image.new('RGB',(n,n))
    d=ImageDraw.Draw(img)
    for y in range(n):
        a=min(3.999,(y/n)**1.5*5.3)
        j=int(a)
        d.line((0,y,n,y),tuple(int((1-a+j)*int(pal[j][k:k+2],16)+(a-j)*int(pal[j+1][k:k+2],16)) for k in [1,3,5]))
    if not i:
        for k in range(1600):
            X=r()*n;Y=r()*n*.67;s=r()**8*2+.2
            d.ellipse((X-s,Y-s,X+s,Y+s),random.choice(['#ffefce','#b6cedd','#8daacb']))
    X,Y=n*(.609 if not i else .18+r()*.67),n*(.311 if not i else .23+r()*.26)
    for rad in range(170,32,-2):
        ImageDraw.Draw(img,'RGBA').ellipse((X-rad,Y-rad,X+rad,Y+rad),(229,244,255,4))
    R=n*.044
    d.ellipse((X-R,Y-R,X+R,Y+R),'#fff5d5')
    def pine(x,y,H,c):
        d.line((x,y,x,y-H),c,max(1,int(H*.015)))
        for t in range(18):
            yy=y-H+t*H/21
            w=H*(.03+t/110)*(.5+r()*.55)
            d.polygon([(x,yy),(x-w,yy+H*.16),(x,yy+H*.12),(x+w,yy+H*.17)],c)
    for a,c in enumerate([pal[2] if i else '#2c4e86',pal[4] if i else '#152850','#122c49','#081d32']):
        h=noise(16+a*3,1,n)[0]*.045+noise(130,1,n)[0]*.006+noise(560,1,n)[0]*.002
        for x in range(n):
            Y=n*(.63+a*.092+h[x]-.31*abs(x/n-.5))
            d.line((x,Y,x,n),c)
            if a>=2 and r()<.22:pine(x,Y+3,n*r()*.048,c)
        if a==2:
            for j in range(n//6):
                X=r()*n;Y=n*(.767+r()*.05+.01*sin(X/28))
                d.ellipse((X,Y,X+r()*3,Y+1.7),'#ffe198')
    if i>4:
        water=ImageDraw.Draw(img)
        if i%2==0:
            water.rectangle((0,n*.7,n,n),pal[1])
            for j in range(700):
                x=r()*n;y=(.7+r()*.3)*n
                water.line((x,y,x+r()*25,y),random.choice(pal[1:]))
        else:
            for j in range(30):
                x=r()*n;y=(.45+r()*.27)*n
                water.rectangle((x,y,x+56,n),'#1b2435')
                for col in range(4):
                    for row in range(9):
                        if r()<.35:water.rectangle((x+col*13+4,y+row*14+6,x+col*13+8,y+row*14+13),'#fec475')
    for j in range(27):
        X=r()*n
        pine(X,n*1.04,n*r()*(.15+abs(X/n-.5)*.92),'#071222')
    save(img,'view'+str(i),2)
for i in range(13):landscape(i)
for i,title in enumerate(['雨夜','入海','归途','远山']):
    im=Image.open(out/('view%d.jpg'%(i+1))).resize((512,720))
    d=ImageDraw.Draw(im)
    d.rectangle((20,20,492,700),outline=gold,width=2)
    d.text((256,524),title,bone,font(87,True),anchor='mm')
    d.text((256,620),['NIGHT RAIN','THE SEA','WAY HOME','SUMMIT'][i],bone,font(28),anchor='mm')
    save(im,'print'+str(i))
for i in range(2):
    im=Image.new('RGB',(512,696),'#ffe5b1')
    d=ImageDraw.Draw(im)
    d.text((45,48),['十月廿四日','夜，微雨'][i],'#66382a',font(39,True))
    for j in range(12):
        Y=146+43*j
        d.line((37,Y,470,Y),'#c19875',1)
        lines=[['今天工作有一点累。','回家的路上风很轻，','听到熟悉的歌，','心情慢慢松开了一点。','','窗外的灯一盏一盏','往后退。'],['把这首歌又听了一遍。','','普通的一天，','也值得被好好保存。','','','             23:18']][i]
        if j<len(lines):d.text((46,Y-32),lines[j],'#6c442a',font(31,True))
    save(im,'page'+str(i))
for i,title in enumerate(['海边的卡夫卡','飞鸟集','小王子','云与海','远山','夜航','春日来信','山茶花','北方的灯','雨巷','归途','夏日手记']):
    im=Image.new('RGB',(128,512),['#1b3236','#622b2a','#222031'][i%3])
    d=ImageDraw.Draw(im)
    d.rectangle((4,5,122,506),outline=gold,width=6)
    d.text((64,250),'\n'.join(title),bone,font(62,True),anchor='mm',align='center')
    save(im,'spine'+str(i))
im=Image.new('RGB',(768,304),'#f3d49e')
d=ImageDraw.Draw(im)
d.rectangle((12,12,755,291),outline=red,width=5)
d.rectangle((25,25,742,84),red)
d.text((38,34),'Q I N G D A O     /     24 JUN 2024',bone,font(32))
d.text((48,104),'青岛站    票根', '#313846',font(65,True))
d.text((47,214),'06.24    08:45      A  012',red,font(42))
for j in range(35):d.line((593+4*j,116,593+4*j,258),'#443121',random.randint(1,4))
save(im,'ticket')
