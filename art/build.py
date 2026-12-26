"""Blender 4.5. Coordinates in metres: X right, Y towards the window, Z up."""
import bpy,bmesh,random,math,sys
from pathlib import Path
from mathutils import Vector,Matrix,Euler
from math import sin,cos,pi,sqrt
from collections import defaultdict
DIR=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(341)
rand=random.uniform
V=Vector
O=Matrix.Identity(4)
buffers=defaultdict(lambda:[[],[],[]])
mats={}
roots={}
def setpart(name,x=0,y=0,z=0,a=0):
    global G,T
    G=name
    T=Matrix.Translation((x,y,z)) @ Matrix.Rotation(a,4,'Z')
    roots[name]=T
def color(s):
    return [((int(s[k:k+2],16)/255+.055)/1.055)**2.4 for k in (0,2,4)]+[1]
def material(key,s='ffffff',rough=.58,metal=0,emit=0):
    m=bpy.data.materials.new(key)
    mats[key]=m
    m.use_nodes=True
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    im=DIR/'maps'/(key+'.jpg')
    if im.exists():
        t=m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image=bpy.data.images.load(str(im))
        t.location=(-380,310)
        m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
        if emit:m.node_tree.links.new(t.outputs[0],b.inputs['Emission Color'])
    else:
        b.inputs['Base Color'].default_value=color(s)
        b.inputs['Emission Color'].default_value=color(s)
    b.inputs['Emission Strength'].default_value=emit
    return key
for key in ['spine'+str(i) for i in range(12)]+['ticket','oak','walnut','rose','carpet','wall','page0','page1']+['view'+str(i) for i in range(1,13)]+['print'+str(i) for i in range(4)]:
    material(key,rough=.43 if key in ('walnut','rose','oak') else .81)
material('view0',emit=1.04)
for key,s in dict(black='1a1418',ink='141a26',iron='263039',soil='372220',teal='145755',cloth='29626b',ruby='8d3d32',ivory='f4e4bd',brown='572d20',navy='243d52',gold='e2b666',ochre='c88040',leaf='388456',sage='79a456',moss='36482c',green='166649',leather='9e5136',red='b13c28',plum='5a2836',tan='cb9163',sky='598598').items():
    material(key,s,.32 if key in ('leather','green','iron','black') else .7)
material('brass','e9ad51',.29,.7)
material('silver','e9e0d1',.23,.78)
material('globe','ffba60',emit=4.6)
material('linen','ffbd79',emit=1.04)
material('mint','0b9159',.19,0,.27)
material('lens','95dcff',emit=2)
def push(k,verts,faces,bev=0,smooth=False,uv=None):
    A,B,C=buffers[G,k,bev,smooth]
    n=len(A)
    A.extend(verts)
    for j,f in enumerate(faces):
        B.append(tuple(i+n for i in f))
        if uv:C.extend(uv[j])
def box(k,x,y,z,w,d,h,b=.006,rot=(0,0,0),fit=False):
    b=min(b,min(w,d,h)*.42)
    v=[V((i*w/2,j*d/2,l*h/2)) for l in [-1,1] for j in [-1,1] for i in [-1,1]]
    faces=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[3,2,6,7],[2,0,4,6],[1,3,7,5]]
    uv=[]
    for f in faces:
        if fit:
            uv.append([(0,0),(1,0),(1,1),(0,1)])
        else:
            u=v[f[1]]-v[f[0]];a=v[f[3]]-v[f[0]]
            if a.length>u.length and k!='wall':a,u=u,a
            U,H=u.normalized(),a.normalized()
            dx,dy=rand(0,1),rand(0,1)
            uv.append([(dx+p.dot(U)/(1.55 if k!='wall' else 1),dy+p.dot(H)/(.62 if k!='wall' else 1)) for p in [v[i] for i in f]])
    R=Euler(rot).to_matrix() if type(rot)==tuple else rot
    push(k,[V((x,y,z))+R@p for p in v],faces,b,False,uv)
def rod(k,p,q,r,R=None,n=16,caps=True):
    if R==None:R=r
    p,q=V(p),V(q)
    axis=(q-p).normalized()
    u=axis.orthogonal().normalized();v=axis.cross(u)
    verts=[pos+s*(cos(i*2*pi/n)*u+sin(i*2*pi/n)*v) for pos,s in [(p,r),(q,R)] for i in range(n)]
    faces=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    if caps:faces+=[list(reversed(range(n))),list(range(n,n*2))]
    push(k,verts,faces)
def cyl(k,x,y,z,r,h,R=None,n=32):rod(k,(x,y,z-h/2),(x,y,z+h/2),r,R,n)
def path(k,pts,r,n=8):
    for p,q in zip(pts,pts[1:]):rod(k,p,q,r,n=n)
def ring(k,x,y,z,r,b,wall=False,N=48,start=0,end=2*pi):
    path(k,[(x+r*cos(t),y if wall else y+r*sin(t),z+r*sin(t) if wall else z) for t in [start+(end-start)*j/N for j in range(N+1)]],b)
def ball(k,x,y,z,r,H=None,D=None,n=12,rot=(0,0,0)):
    verts=[];faces=[]
    R=Euler(rot).to_matrix()
    for j in range(n//2+1):
        a=j*2*pi/n-pi/2
        for i in range(n):
            t=2*pi*i/n
            verts.append(V((x,y,z))+R@V((r*cos(a)*cos(t),(D or r)*cos(a)*sin(t),(H or r)*sin(a))))
            if j:
                h=(j-1)*n;i2=(i+1)%n
                faces.append((h+i,h+i2,h+i2+n,h+i+n))
    push(k,verts,faces,0,True)
def frame(x,y,z,w,h,k='walnut',s=.05):
    for a in [-1,1]:
        box(k,x+a*w/2,y,z,s,s*1.22,h+s)
        box(k,x,y,z+a*h/2,w,s*1.22,s)
def art(x,y,z,w,h,k):
    box('ivory',x,y,z,w,.028,h)
    box(k,x,y-.017,z,w*.89,.007,h*.89,0,fit=True)
    frame(x,y-.016,z,w,h,'walnut',.062)
    frame(x,y-.042,z,w-.074,h-.074,'brass',.013)
def leg(x,y,z,h,r):
    t=z
    for j,(a,b,l) in enumerate([(1,1.15,.08),(.95,.86,.12),(.8,1.18,.51),(1.3,1.3,.055),(1.4,1,.085),(1.2,1.2,.15)]):
        cyl('brass' if j in (0,3) else 'brown',x,y,t+h*l*.5,a*r,h*l,b*r,16);t+=h*l
def drawer(x,y,z,w,h):
    box('walnut',x,y,z,w,.056,h,.012)
    box('rose',x,y-.03,z,w-.075,.018,h-.058)
    for dx in ([-w*.3,w*.3] if w>.7 else [0]):
        rod('brass',(x+dx,y-.04,z),(x+dx,y-.088,z),.018,.034)
        ball('brass',x+dx,y-.089,z,.029,D=.017)
def chest(x,y,w,d,h):
    for i in [-1,1]:
        for j in [-1,1]:leg(x+i*(w/2-.09),y+j*(d/2-.085),0,.18,.048)
    box('walnut',x,y,(h+.15)/2,w,d,h-.15,.018)
    box('rose',x,y,h-.025,w+.06,d+.05,.05,.016)
    for j in [-1,1]:drawer(x+j*w*.244,y-d/2,(h+.115)/2,w*.47,h-.265)
books=['teal','navy','tan','plum','ruby','ochre','brown','moss','sky','green']
def stack(x,y,z,count,S=1):
    for j in range(count):
        a=rand(-.19,.19)
        w,d,h=rand(.29,.4)*S,.225*S,rand(.035,.072)*S
        k=random.choice(books)
        for r in [0,-1,1]:
            box(k if r else 'ivory',x,y,z+h*.5+r*h*.46,w,d,.009 if r else h*.84,.003,(0,0,a))
        box(k,x+sin(a)*d*.5,y-cos(a)*d*.5,z+h*.5,w,.017,h,.006,(0,0,a))
        z+=h+.006
    return z
def plant(x,y,z,S=1):
    def pt(a,b,c):return x+a*S,y+b*S,z+c*S
    rod('teal',pt(0,0,0),pt(0,0,.32),.13*S,.194*S,32)
    for t in [.025,.26,.31]:cyl('brass',x,y,z+t*S,(.14+t*.2)*S,.018*S)
    cyl('soil',x,y,z+.32*S,.18*S,.012*S)
    for i in range(25):
        a=rand(0,pi*2);L=rand(.19,.56);H=rand(.27,.82)-L*.3
        k=random.choice(['green','leaf','sage','moss'])
        verts=[];faces=[]
        for j in range(9):
            u=j/8;D=L*(.1*u+.9*u*u);Z=.31+H*(1.9*u-u*u)-L*.7*u**5
            for s in [-1,0,1]:
                W=.092*s*sin(u*pi)**.8
                verts.append(pt(D*cos(a)+W*sin(a),D*sin(a)-W*cos(a),Z-abs(W)*.48))
            if j:
                for m in [3*j-3,3*j-2]:faces.append([m,m+1,m+4,m+3])
        push(k,verts,faces,0,True)
        path('leaf',verts[1::3],.004*S,5)
        mats[k].use_backface_culling=False
def lamp(x,y,z,S):
    cyl('brass',x,y,z+.03*S,.165*S,.06*S,.13*S)
    cyl('brass',x,y,z+.28*S,.018*S,.5*S)
    ball('brass',x,y,z+.14*S,.069*S,.11*S)
    for i in range(60):
        a=i*pi/30;t=(i+1)*pi/30
        def p(a,j):
            R=(.263-j*.115)*S*(1 if round(a*30/pi)%2 else 1.06)
            return (x+R*cos(a),y+R*sin(a),z+(.42+j*.29)*S)
        push('linen',[p(a,0),p(t,0),p(t,1),p(a,1)],[[0,1,2,3]])
    for h,r in [(.42,.272),(.71,.154)]:ring('brass',x,y,z+h*S,r*S,.009*S)
    ball('brass',x,y,z+.74*S,.028*S)
def compile_scene():
    for name,M in roots.items():
        obj=bpy.data.objects.new(name,None)
        scene.collection.objects.link(obj)
        if name in ('Turntable','Tonearm','MinuteHand','HourHand'):
            obj.parent=bpy.data.objects['books' if name.endswith('Hand') else 'music']
            obj.matrix_local=M
            continue
        obj.matrix_world=M
        obj.empty_display_size=.1
    combined={}
    for (name,k,b,smooth),(verts,faces,uv) in buffers.items():
        mesh=bpy.data.meshes.new(k)
        mesh.from_pydata(verts,[],faces)
        if uv:
            layer=mesh.uv_layers.new(name='UVMap')
            for i,v in enumerate(uv):layer.data[i].uv=v
        if smooth:
            for f in mesh.polygons:f.use_smooth=True
        if b:
            bm=bmesh.new();bm.from_mesh(mesh)
            bmesh.ops.bevel(bm,geom=list(bm.edges)+list(bm.verts),offset=b,profile=.5,segments=7 if b>.02 else 2,affect='EDGES',clamp_overlap=True)
            for face in bm.faces:face.smooth=True
            bm.to_mesh(mesh);bm.free()
        combined.setdefault((name,k),[]).append(mesh)
    for (name,k),meshes in combined.items():
        bm=bmesh.new();mesh=bpy.data.meshes.new(name+'_'+k)
        bm.loops.layers.uv.new('UVMap')
        for data in meshes:
            bm.from_mesh(data)
            bpy.data.meshes.remove(data)
        bm.to_mesh(mesh);bm.free()
        mesh.materials.append(mats[k])
        obj=bpy.data.objects.new(mesh.name,mesh)
        scene.collection.objects.link(obj)
        obj.parent=bpy.data.objects[name]
        if any(f.use_smooth for f in mesh.polygons):
            modifier=obj.modifiers.new('Soft bevel normals','WEIGHTED_NORMAL')
            modifier.keep_sharp=True
    for x,y,z,p,c in [(-2,1.9,2.6,100,'ffad65'),(2.5,1.7,2.7,140,'ffb665'),(0,2.5,2.3,220,'80aaff'),(-2,-1.7,1.2,42,'ffb560'),(2,-1.7,2,95,'ffc47e'),(0,-2.6,3.3,200,'ffe5be')]:
        light=bpy.data.lights.new('Lamp','POINT');light.energy=p;light.color=color(c)[:3];light.shadow_soft_size=.38
        ob=bpy.data.objects.new('Practical',light);scene.collection.objects.link(ob);ob.location=(x,y,z)
    cam=bpy.data.cameras.new('Entry');cam.lens=22
    obj=bpy.data.objects.new('Entry',cam);scene.collection.objects.link(obj);obj.location=(0,-4.65,1.87);obj.rotation_euler=(1.47,0,0);scene.camera=obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='TEXTURE'
            area.spaces.active.overlay.show_overlays=False
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(DIR/'Midnight.blend'))
    bpy.ops.export_scene.gltf(filepath=str(DIR.parent/'assets'/'study.glb'),export_format='GLB',export_apply=True,export_yup=True,export_lights=False,export_cameras=False,export_image_format='AUTO')
for file in ['structure.py','furniture.py']:
    exec(compile((DIR/file).read_text(encoding="utf-8-sig"),file,'exec'))
compile_scene()
