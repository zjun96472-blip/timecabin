setpart('Building')
for i in range(41):
    y=-5.15+.217*i
    x=-4.4
    while x<4.399:
        w=min(4.4-x,rand(.65,2.22))
        if 4.4-x-w<.2:w=4.4-x
        box(random.choice(['oak','oak','oak','rose']),x+w/2,y,-.042,w-.002,.216,.084,.003);x+=w
box('walnut',0,0,4.32,9,11,.15)
for x in range(-4,5,2):
    box('walnut',x,-.8,4.17,.21,8.9,.19,.02)
for y in [-5,-3,-1,1,3.36]:
    box('rose',0,y,4.09,8.9,.19,.23,.025)
    box('brass',0,y,3.99,8.9,.21,.021)
# floor medallion
cyl('navy',0,.46,.014,2.35,.027,n=144)
ring('ochre',0,.46,.029,2.34,.016,N=140)
p=[(2.34*cos(i*pi/80),.46+2.34*sin(i*pi/80),.03) for i in range(160)]
push('carpet',p,[list(range(160))],uv=[[(x/4.68+.5,(y-.46)/4.68+.5) for x,y,z in p]])
for name,pos,angle,width in [('North',(0,3.55),0,8.8),('West',(-4.4,-.83),pi/2,8.76),('East',(4.4,-.83),-pi/2,8.76),('South',(0,-5.21),pi,8.8)]:
    setpart(name,*pos,0,angle)
    if name=='North':
        for s in [-1,1]:
            box('wall',s*3,0,2.1,2.82,.12,4.2,0)
        box('wall',0,0,3.94,3.23,.12,.58,0)
        box('wall',0,0,.4,3.23,.12,.8)
    else:box('wall',0,0,2.1,width,.12,4.2,0)
    box('walnut',0,-.06,.49,width,.09,.98)
    for j in range(10):
        x=(j-4.5)*width/10
        frame(x,-.12,.53,width/10-.104,.68,'rose',.04)
        frame(x,-.133,.53,width/10-.17,.61,'brass',.009)
    for h,w,d,k in [(.08,.16,.19,'rose'),(.18,.04,.15,'brown'),(.934,.03,.15,'brass'),(1,.077,.2,'walnut'),(3.81,.055,.14,'brass'),(3.9,.13,.21,'rose'),(4.04,.16,.32,'walnut')]:
        box(k,0,-.08,h,width,d,w,.012)
    for x in [-4.25,-2.05,2.05,4.25]:
        box('walnut',x,-.1,2.06,.15,.18,4.12,.01)
        for z in [.19,1,3.68,3.87]:box('rose',x,-.12,z,.23,.21,.12,.01)
    if name in ['East','West']:
        for i in range(3):
            art((i-1)*1.13, -.11,2.59,.88,1.33,'print'+str((i+(name=='West'))%4))
        for x in [-3,3]:
            frame(x,-.12,2.36,1.37,2.34,'walnut',.07)
            frame(x,-.127,2.36,1.26,2.23,'brass',.015)
            box('walnut',x,-.2,2.4,.19,.16,.51)
            rod('brass',(x,-.2,2.23),(x,-.42,2.23),.026)
            cyl('brass',x,-.42,2.29,.094,.14)
            ball('linen',x,-.42,2.49,.127,.197,n=20)
    if name=='South':
        box('walnut',0,-.13,1.36,1.68,.22,2.72,.035)
        frame(0,-.21,1.36,1.68,2.72,'rose',.15)
        for i in [-1,1]:
            for z in [.72,1.98]:
                frame(i*.36,-.255,z,.56,1.03,'rose',.08)
                frame(i*.36,-.26,z,.45,.92,'brass',.017)
            art(i*2.94,-.14,2.16,1.37,1.64,'view'+str(2+i))
        ball('brass',.62,-.344,1.21,.075)
setpart('Window')
# dark circular spandrels around the arch
for j in range(96):
    t=(j+.5)*pi/96;x=1.61*cos(t)
    low=2.08+1.61*sin(t)
    box('brown',x,3.48,(3.8+low)/2,.006+1.61*pi/96*sin(t),.13,3.8-low,0)
for r,b,k in [(1.63,.104,'walnut'),(1.54,.043,'brass'),(1.46,.062,'brown'),(1.39,.016,'brass'),(.46,.022,'brass')]:
    ring(k,0,3.33,2.08,r,b,True,68,0,pi)
    if r>1:
        for s in [-1,1]:box(k,s*r,3.33,1.45,b*2,b*2,1.3)
for i in range(1,8):
    a=i*pi/8
    rod('brown',(.46*cos(a),3.35,2.08+.46*sin(a)),(1.46*cos(a),3.35,2.08+1.46*sin(a)),.023)
for x in [-.99,-.49,.49,.99]:box('brown',x,3.34,1.49,.052,.09,1.18)
for h in [1.5,2.08]:box('walnut',0,3.34,h,3.1,.09,.061)
box('oak',0,3.28,1,3.74,.52,.115,.022)
# curtains: sculpted ripples gathered with cord
for s in [-1,1]:
    verts=[];faces=[]
    for j in range(49):
        u=j/48
        pinch=abs(u-.37)**.64
        for i in range(65):
            v=i/64;w=pi*12*v+.36*sin(u*6+v*3)
            x=s*(1.79-(.16+pinch*.88)*v+.055*u)
            y=3.03+(.043+.053*pinch)*cos(w)-.24*pinch
            z=.12+3.67*u+.032*cos(w)*(1-u)**8
            verts.append((x,y,z))
            if i*j:
                a=i+65*j;faces.append([a-66,a-65,a,a-1][:: -s])
    push('cloth',verts,faces,0,True)
    path('gold',verts[64::65],.011)
    for j in [0,1,2]:path('brass',[(s*1.55,2.962,1.51+j*.021),(s*1.69,2.91,1.45+j*.023),(s*1.84,2.97,1.49+j*.02)],.014)
    rod('gold',(s*1.59,2.9,1.48),(s*1.54,2.86,1.14),.008)
    cyl('gold',s*1.54,2.86,1.13,.049,.14,.015)
    ball('brass',s*1.54,2.86,1.22,.038)
chest(0,2.85,2.92,.82,.59)
box('cloth',0,2.85,.68,2.95,.82,.2,.095)
for x in [-.98,-.51,.96]:
    box('ruby' if x>.1 else ('ochre' if x<-.7 else 'teal'),x,2.9,1,.53,.24,.54,.116,(-.21,.27*x,0))
    ball('brass',x,2.771,1,.029)
plant(-1.86,2.28,.02,1.52)
plant(1.86,2.28,.02,1.28)
# festoon
setpart('Stars')
points=[]
for i in range(145):
    x=i/144*8.8-4.4
    z=3.94-.47*abs(sin(x*pi/4.4))-.043*cos(x*3)
    points.append((x,2.69-.11*cos(1.5*x),z))
    if i%4==0:
        X,Y,Z=points[-1]
        H=rand(.075,.165)
        rod('brown',(X,Y,Z),(X,Y,Z-H),.008)
        cyl('brass',X,Y,Z-H,.023,.041)
        ball('globe',X,Y,Z-H-.047,.035,.048)
path('brown',points,.009)
setpart('Outside')
box('view0',0,5.7,2.13,6.75,.02,5.5,0,fit=True)

