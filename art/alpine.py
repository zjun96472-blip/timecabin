"""Blender 4.5. Scene coordinates are east, height, south. Export shared meshes once."""
import bpy,bmesh,random,math,json,base64,struct
from math import sin,cos,pi,exp,sqrt
from mathutils import Matrix,Vector,Euler,noise
from pathlib import Path
DIR=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(809)
noise.seed_set(193)
rng=random.uniform
axis=Matrix.Rotation(pi/2,4,'X')
palette={'cedar':'b87547','heartwood':'804227','walnut':'542c1f','oak':'ce965b','slate':'566878','lead':'34434e','copper':'c68943','mortar':'594e4c','granite':'9e8c7d','shale':'766e66','spruce':'42634c','clay':'b65b39','bulb':'ffdb94','iron':'262c31'}
mats={}
for key,h in palette.items():
    m=bpy.data.materials.new(key)
    m.diffuse_color=tuple((v/255.)**2.2 for v in bytes.fromhex(h))+(1.,)
    mats[key]=m
profiles={}; objects=[]; groups={}; model=[]
def group(name):
    if name not in groups:
        groups[name]=bpy.data.collections.new(name)
        scene.collection.children.link(groups[name])
    return groups[name]
def mesh_for(size,bevel,shape):
    key=(*[round(k,4) for k in size],bevel,shape)
    if key in profiles:return profiles[key]
    bm=bmesh.new()
    if shape=='box':
        bmesh.ops.create_cube(bm,size=1.)
    elif shape=='tile':
        bmesh.ops.create_cube(bm,size=1.)
        for v in bm.verts:
            if v.co.x>0:v.co.y-=.105
            else:v.co.y*=.66
    elif shape=='stone':
        bmesh.ops.create_cube(bm,size=1.)
        rock=random.Random(len(profiles))
        for v in bm.verts:
            for j in range(3):v.co[j]+=rock.uniform(-.065,.065)
    elif shape=='round':
        bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=16,radius1=.5,radius2=.5,depth=1)
    elif shape=='leaf':
        bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.5)
    elif shape=='ring':
        for i in range(64):
            a=i*math.tau/64
            for r,z in ((.5,-.5),(.5,.5),(.446,.5),(.446,-.5)):
                bm.verts.new((cos(a)*r,sin(a)*r,z))
        vs=list(bm.verts)
        for i in range(64):
            for j in range(4):
                k=(j+1)%4;n=i*4;o=(i+1)%64*4
                bm.faces.new([vs[n+j],vs[o+j],vs[o+k],vs[n+k]])
    bmesh.ops.scale(bm,vec=size,verts=list(bm.verts))
    if bevel:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=2 if bevel>=.022 else 1,affect='EDGES',clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.normal_update()
    mesh=bpy.data.meshes.new(shape)
    bm.to_mesh(mesh);bm.free();mesh.update()
    mesh.materials.append(mats['cedar'])
    idx=len(model)
    # Keep the grain running along the longest dimension of a board.
    longest=max(range(3),key=lambda k:size[k])
    uv=mesh.uv_layers.new()
    coords=[];norm=[];tex=[];ids=[];unique={}
    for face in mesh.polygons:
        n=face.normal;dominant=max(range(3),key=lambda k:abs(n[k]))
        u=longest if dominant!=longest else (dominant+1)%3
        v=3-dominant-u
        for li in face.loop_indices:
            vi=mesh.loops[li].vertex_index
            p=mesh.vertices[vi].co
            uv.data[li].uv=(p[u]*.54,p[v]*1.7)
            token=(vi,tuple(round(q,3) for q in n),u,v)
            if token not in unique:
                unique[token]=len(coords)//3
                coords.extend(round(q,5) for q in p)
                norm.extend(token[1]);tex.extend(round(q,4) for q in uv.data[li].uv)
            ids.append(unique[token])
    model.append([coords,norm,tex,ids])
    profiles[key]=(mesh,idx)
    return mesh,idx
zone='01 Joinery'
def part(mat,x,y,z,w,h,d,rz=0,rx=0,ry=0,b=.009,shape='box',tint=1):
    mesh,idx=mesh_for((w,h,d),b,shape)
    o=bpy.data.objects.new(mat,mesh)
    group(zone).objects.link(o)
    o.matrix_world=axis@Matrix.Translation((x,y,z))@Euler((rx,ry,rz),'YXZ').to_matrix().to_4x4()
    o.material_slots[0].link='OBJECT';o.material_slots[0].material=mats[mat]
    o.color=tuple(c*tint for c in mats[mat].diffuse_color[:3])+(1,)
    objects.append((o,idx,mat,tint))
def beam(m,x1,y1,x2,y2,z,w,d):
    part(m,(x1+x2)/2,(y1+y2)/2,z,math.hypot(x2-x1,y2-y1),w,d,math.atan2(y2-y1,x2-x1),b=.013)
def pin(x,y,z,r=.059):
    part('copper',x,y,z,r,r,.037,b=.004,shape='round')
part('walnut',0,2,0,6.66,3.94,5.51)
for s in [-1,1]:
    for j in range(19):
        part('cedar',0,.57+.185*j,2.8*s,6.78,.187,.136,rx=-s*.079,tint=rng(.64,1))
        part('cedar',3.375*s,.57+.185*j,0,5.69,.187,.136,ry=s*pi/2,tint=rng(.64,1))
    for j in range(-24,25):
        h=3.46-abs(j)*.137
        part('heartwood',j*.137,3.97+h*.5,2.81*s,.136,h,.178,b=.005,tint=rng(.72,1.3))
    for x in [-3.32,-1.65,0,1.65,3.32]:part('walnut',x,2.15,2.905*s,.17,3.71,.2)
    for z in [-2.71,0,2.71]:part('walnut',s*3.458,2.13,z,.2,3.89,.19)
    for y in [.444,3.957]:
        part('walnut',0,y,2.94*s,7.1,.238,.239,b=.014)
        part('walnut',s*3.48,y,0,5.99,.238,.22,ry=pi/2)
        part('oak',0,y+.127,2.981*s,7.17,.036,.23,b=.005)
    for q in [-1,1]:
        beam('walnut',q*3,4.05,q*.55,6.5,s*2.96,.19,.207)
        beam('cedar',q*2.25,4.06,q*.61,4.97,s*2.98,.128,.15)
        for n in range(4):pin(q*(2.9-n*.74),4.15+n*.74,s*3.08)
    part('walnut',0,5.58,2.96*s,.2,3.04,.21)
    for r,z,mat in [(1.842,3.21,'cedar'),(1.655,3.245,'walnut'),(1.492,3.27,'copper')]:
        part(mat,0,5.34,s*z,r,r,.093,b=.008,shape='ring')
    for j in range(12):
        a=j*pi/6
        pin(.798*cos(a),5.34+.798*sin(a),s*3.302,.04)
    for j in range(3):
        for i in range(13):
            part('shale',3.376*s,.05+j*.128,-2.64+i*.435,.342,.138,.446,shape='stone',b=.024,tint=rng(.64,1.25))
zone='02 Hand split shingles'
for s in [-1,1]:
    part('lead',s*2.07,5.45,0,5.92,.178,7.33,-s*pi/4)
    for j in range(24):
        x=.1+j*.173
        for i in range(23+(j%2)):
            z=-3.546+i*.322-(j%2)*.161
            part('slate',s*x,7.708-x+rng(-.008,.008),z,.325,.074,.319,-s*(.717+rng(-.014,.014)),ry=0 if s>0 else pi,shape='tile',b=.008,tint=rng(.5,1.1))
    for q in [-1,1]:
        z=q*3.788
        beam('walnut',0,7.62,s*4.28,3.34,z,.29,.195)
        beam('oak',0,7.689,s*4.28,3.409,z+q*.102,.043,.055)
        for i in range(5):
            x=s*(.5+i*.81)
            part('heartwood',x,7.25-abs(x),q*3.455,.21,.232,.5,rz=pi*.25)
            pin(x,7.25-abs(x),q*3.713)
    part('walnut',s*4.125,3.388,0,.26,.234,7.59)
    part('copper',s*4.27,3.373,0,.137,.132,7.62,shape='round')
    for j in range(13):
        z=-3.45+j*.575
        part('iron',s*4.27,3.373,z,.17,.16,.04,shape='round')
        part('heartwood',s*3.795,3.527,z,.824,.136,.117,-s*pi/4)
    for j in range(22):
        part('lead',s*.087,7.788,-3.68+j*.35,.29,.076,.381,-s*.63,b=.014,tint=rng(.8,1.18))
# Weathered stone chimney, lead flashing, stepped cap and flue
zone='03 Masonry'
part('mortar',2.35,6.25,-.98,.766,2.88,.76)
part('lead',2.35,5.475,-.98,1.6,.175,1.14,-pi/4)
for j in range(13):
    for i in [-1,1]:
        for k in [-1,1]:
            part(random.choice(['granite','shale','granite']),2.35+i*.211,5.05+j*.213,-.98+k*.207,.413,.21,.406,shape='stone',b=.025,tint=rng(.67,1.12))
for y,w,h,m in [(7.71,.986,.126,'shale'),(7.815,1.083,.11,'granite'),(7.938,.72,.167,'iron'),(8.08,.993,.083,'lead')]:
    part(m,2.35,y,-.98,w,h,w,b=.024)
zone='04 Veranda'
for i in range(11):part('cedar',0,.394,2.84+i*.19,7.96,.12,.185,tint=rng(.53,.94))
part('heartwood',0,.15,4.66,8,.38,.22)
for j in range(3):
    part('heartwood',-.65,.27-j*.134,4.87+j*.34,2.57,.22,.37)
    part('oak',-.65,.39-j*.134,4.89+j*.34,2.67,.065,.39)
for j in range(9):part('walnut',0,3.79-.083*j,2.95+j*.244,8.19,.1,.265,rx=.32)
for j in range(7):
    for i in range(25):
        part('slate',-3.96+.33*i+.031*(j%2),3.917-.117*j,3.006+j*.351,.462,.082,.327,rx=.29,ry=-pi/2,shape='tile',b=.007,tint=rng(.54,1.09))
part('walnut',0,3.035,5.146,8.416,.192,.198)
part('copper',0,3.084,5.243,8.37,.042,.047,b=.006)
for side in (-1,1):
    part('walnut',4.181*side,3.46,4.09,.109,.171,2.376,rx=.319)
    part('copper',4.213*side,3.545,4.09,.093,.052,2.396,rx=.319)
for x in (-3.78,-1.99,.69,3.78):
    part('heartwood',x,1.76,4.45,.197,2.763,.197,b=.014)
    for y,w,h,m in [(.63,.287,.53,'walnut'),(.91,.248,.053,'copper'),(2.823,.284,.224,'walnut'),(2.963,.337,.09,'cedar')]:
        part(m,x,y,4.45,w,h,w)
    for s in (-1,1):
        if abs(x+s*.68)<3.95:beam('cedar',x,2.24,x+s*.65,3.05,4.45,.119,.122)
    part('heartwood',x,3.316,4.037,.134,.139,2.389,rx=.287)
    pin(x,2.818,4.605)
for a,c in [(-3.78,-1.99),(.69,3.78)]:
    for y,b,w in [(1.26,.12,.191),(.571,.079,.112)]:part('cedar',(a+c)/2,y,4.45,c-a,b,w)
    x=a+.21
    while x<c-.1:
        part('heartwood',x,.85,4.45,.064,.757,.067)
        part('oak',x,1.053,4.45,.083,.058,.082)
        x+=.222
zone='05 Windows and flower boxes'
def garden(x,y,z,width,turn):
    def local(m,a,c,d,w,h,l,**kw):
        part(m,x+a*cos(turn)+d*sin(turn),y+c,z-a*sin(turn)+d*cos(turn),w,h,l,ry=turn,**kw)
    local('walnut',0,0,0,width,.255,.265)
    for j in range(3):local('cedar',0,-.082+j*.08,.143,width+.034,.072,.056)
    for s in (-1,1):
        local('iron',s*width*.341,0,.17,.047,.286,.045,b=.006)
        local('copper',s*width*.341,.066,.196,.033,.033,.013,b=.002)
    for i in range(42):
        a=rng(-.48,.48)*width
        local('spruce',a,.16,rng(.028,.16),.096,rng(.16,.36),.11,rz=rng(-1,1),b=0,shape='leaf',tint=rng(.42,1.34))
        if i%3==1:local(random.choice(['clay','oak']),a,rng(.215,.365),.108,.082,.083,.079,b=0,shape='leaf')
for s in (-1,1):
    for z in (-1.35,1.26):
        garden(s*3.874,.714,z,1.78,s*pi/2)
        part('cedar',s*3.765,3.004,z,.297,.116,1.97,b=.014)
        for side in (-1,1):
            part('walnut',s*3.654,1.91,z+side*1.049,.101,1.994,.26)
            for i in range(4):
                part('cedar',s*3.726,1.11+i*.497,z+side*1.049,.063,.422,.214,b=.014)
garden(1.77,.726,3.395,1.919,0)
garden(-2.34,.735,3.395,1.088,0)
# Recessed casements, brass catches, drip edges and window reveals.
def window(x,y,z,w,h,turn):
    def frame(m,dx,dy,dz,a,c,d,bevel=.008):
        part(m,x+dx*cos(turn)+dz*sin(turn),y+dy,z-dx*sin(turn)+dz*cos(turn),a,c,d,ry=turn,b=bevel)
    frame('walnut',0,0,0,w+.22,h+.24,.127)
    for side in [-1,1]:
        frame('heartwood',side*(w/2+.045),0,.14,.1,h+.22,.13)
        frame('oak',side*(w/2+.012),0,.215,.02,h+.126,.024,.003)
        frame('cedar',0,side*(h/2+.04),.14,w+.24,.11,.16)
        frame('walnut',w*side/6,0,.122,.046,h,.082,.005)
        frame('walnut',0,h*side/6,.123,w,.043,.08,.005)
        frame('copper',side*(w/2+.056),-.18,.218,.029,.102,.025,.003)
    frame('heartwood',0,-h/2-.13,.23,w+.37,.14,.4)
    frame('oak',0,-h/2-.067,.26,w+.392,.027,.406,.004)
    frame('walnut',0,h/2+.118,.18,w+.332,.062,.242)
window(1.77,1.89,3.025,1.88,1.77,0)
window(-2.34,1.89,3.025,1.06,1.7,0)
for s in (-1,1):
    window(s*3.55,1.92,-1.35,1.61,1.87,pi/2*s)
    window(s*3.55,1.92,1.26,1.63,1.87,pi/2*s)
    window(1.61*s,1.96,-3.04,1.91,1.89,pi)
    part('heartwood',0,5.34,s*3.263,1.45,.06,.06)
    part('heartwood',0,5.34,s*3.263,.065,1.45,.06)
    part('walnut',-.65+.79*s,1.62,3.025,.176,2.54,.225,b=.014)
    part('cedar',-.65+.79*s,1.62,3.155,.076,2.49,.06)
    for y in (.76,1.694,2.672):pin(-.65+.79*s,y,3.196,.035)
part('heartwood',-.65,2.865,3.068,1.83,.174,.22)
part('oak',-.65,2.949,3.082,1.94,.051,.279)
zone='06 Hanging lights'
# A sagging cable and tiny brass pendant lights
for i in range(32):
    x=-3.75+i*.234375;u=i/32
    y=2.979-.185*abs(sin(u*2*pi))
    v=2.979-.185*abs(sin((u+1/32)*2*pi))
    beam('iron',x,y,x+.234375,v,4.98,.017,.017)
    if i%2==1:
        part('copper',x,y-.036,4.98,.046,.078,.046,b=.004)
        part('bulb',x,y-.104,4.98,.068,.088,.068,b=0,shape='leaf')
# Continuous winding shoreline, forested foothills and glacial ridges.
zone='07 Alpine basin'
N=1280
M=112
def sstep(a,b,t):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)
def shore(a):
    return 54+6.4*sin(3*a+.4)+3*sin(8*a+1.9)+1.43*sin(19*a)+.54*sin(36*a+.8)
def peak(a,r):
    x=r*sin(a);z=-r*cos(a)
    def f(u,v,k):return noise.noise(Vector((u,v,k)),noise_basis='PERLIN_NEW')
    def ridge(k):
        return noise.ridged_multi_fractal(Vector((x*k,z*k,1.76)),1.04,2.11,5,.971,2.08,noise_basis='PERLIN_NEW')
    warp=f(x*.032,z*.032,.48)*5.4
    t=r-shore(a)
    distance=r+warp
    coastal=sstep(-2,5,t)*(.81+.28*f(.3*x,.3*z,4))
    hills=(1.78+1.15*sin(5*a+.4)+2.2*ridge(.047))*sstep(1,19,t)
    near=exp(-((distance-84-7*sin(4*a))/13)**2)*(1.6+2.4*sin(a*6+1.54)+4.4*ridge(.043))
    middle=exp(-((distance-111-9*sin(5*a+2))/16)**2)*(8+3*sin(6*a)+6.3*ridge(.035))
    far=exp(-((distance-145-7*sin(7*a))/20)**2)*(15+5*sin(3*a-1.1)+11.4*ridge(.026))
    # A lower saddle opens a line of sight from the lake to the rising moon.
    saddle=exp(-((sin(a+1.216)/.231)**2)) if cos(a+1.216)>0 else 0
    return -4.43+.53*sstep(-2,0,t)+coastal+hills+sstep(5,21,t)*(near+.88*middle+(.85-.345*saddle)*far)
verts=[];faces=[];data=bytearray()
for i in range(N):
    a=i*math.tau/N;coast=shore(a)
    data.extend(struct.pack('<H',round(coast*500)))
    for j in range(M+1):
        r=coast-3+(174-coast)*(j/M)**1.24
        y=peak(a,r)
        verts.append((sin(a)*r,cos(a)*r,y))
        data.extend(struct.pack('<H',round((y+8)*1000)))
        if j:
            k=i*(M+1)+j;n=((i+1)%N)*(M+1)+j
            faces.append((k-1,n-1,n,k))
terrain=bpy.data.meshes.new('Glacial watershed')
terrain.from_pydata(verts,[],faces);terrain.update()
terrain.materials.append(mats['shale'])
obj=bpy.data.objects.new('Basin • contour mesh',terrain);group(zone).objects.link(obj)
bpy.context.view_layer.update()
# Export compact instancing data from evaluated Blender transforms.
instances=[]
for ob,idx,mat,tint in objects:
    transform=axis.inverted()@ob.matrix_world
    instances.append([idx,mat,round(tint,3),*[round(v,5) for row in list(transform)[:3] for v in row]])
def serialize(x):
    return json.dumps(x,separators=(',',':'))
def batch(key,records,group_size):
    return 'export const '+key+'=[\n'+',\n'.join(serialize(records[i:i+group_size])[1:-1] for i in range(0,len(records),group_size))+'\n]\n'
encoded=base64.b64encode(data).decode('ascii')
source='// Blender export. Regenerate with art/alpine.py\nexport const palette='+serialize(palette)+'\n'
source+=batch('profiles',model,2)+batch('instances',instances,12)
source+='export const basin=['+str(N)+','+str(M)+',\n'+'+\n'.join(serialize(encoded[i:i+1024]) for i in range(0,len(encoded),1024))+']\n'
(DIR.parent/'alpine-data.js').write_text(source,encoding='utf8')
# In the editor show the footprint, water level and movable parts as references.
# The web engine replaces them with the live glass, hinged door and wind shaders.
zone='08 Interactive references'
part('cedar',-.65,1.62,3.127,1.459,2.358,.161)
part('bulb',-.65,2.12,3.23,.92,.76,.045)
part('bulb',1.77,1.89,3.1,1.88,1.77,.035)
part('bulb',-2.34,1.89,3.1,1.06,1.7,.035)
for s in (-1,1):
    part('bulb',0,5.34,s*3.205,1.43,1.43,.05,shape='round')
    part('bulb',1.61*s,1.96,-3.114,1.91,1.89,.035)
    for z in (-1.35,1.26):part('bulb',s*3.624,1.92,z,1.62,1.87,.035,ry=pi/2)
part('slate',0,-3.916,0,144,.032,144,b=0)
verts=[];faces=[]
for i in range(121):
    for j in range(121):
        x=(i-60)*.4;z=(j-60)*.4
        slope=max(0,math.hypot(x,z*.69)-6.2)
        y=-.08-.052*slope*slope+.12*sin(x*1.32+z)*sin(x*.72-z*.34)*min(1,slope+.12)
        verts.append((x,-z,y))
        k=i*121+j
        if i*j:faces.append((k-122,k-121,k,k-1))
land=bpy.data.meshes.new('Island');land.from_pydata(verts,[],faces);land.materials.append(mats['spruce'])
group(zone).objects.link(bpy.data.objects.new('Meadow',land))
scene.world=bpy.data.worlds.new('Midnight')
scene.world.color=(.034,.061,.128)
cam=bpy.data.cameras.new('Hilltop')
eye=bpy.data.objects.new('Hilltop',cam);scene.collection.objects.link(eye)
eye.location=(12,-16,9);eye.rotation_euler=(Vector((0,0,3.45))-eye.location).to_track_quat('-Z','Y').to_euler()
scene.camera=eye
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.shading.show_cavity=True
        area.spaces.active.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(DIR/'Alpine.blend'))
print('Alpine export:',len(instances),'parts,',len(profiles),'profiles including preview,',len(terrain.vertices),'terrain vertices,',len(source),'bytes')
