"""Rebuild the pickup's measured body panels from the IZH-2715 scan.
Source: Mikhail Volkov (mgv), CC BY 4.0, see README.
Usage: python tools/retopo.py [path to abandoned-soviet-car-izh-2715.zip]
"""
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
import sys, json
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
def scan(path):
    with ZipFile(path) as outer:
        with ZipFile(BytesIO(outer.read("source/Pirozhok-200k-4t.zip"))) as inner:
            lines = inner.read(next(n for n in inner.namelist() if n.lower().endswith(".obj"))).splitlines()
    x,y,z = np.loadtxt([s[2:] for s in lines if s.startswith(b"v ")])[:,:3].T
    faces = np.array([[int(v.split(b"/")[0])-1 for v in l.split()[1:4]] for l in lines if l.startswith(b"f ")])
    return np.stack([(z+4.55)*911.85, 311+(y+.421+.0129*(x-.23)+.012*(z+4.55))*911.85, (.23-x)*911.85],axis=-1),faces

v,f=scan(Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/"Downloads"/"abandoned-soviet-car-izh-2715.zip")


# Orthographic ray intersections. Both sides of the derelict are projected
# separately so the clean side can fill missing sheet metal on the other.
def project(axis,sign):
    a=v[:,[2,1-axis,axis]].copy()
    a[:,2]*=sign
    a[:,:2]=a[:,:2]/4+[600,240]
    out=np.full((800,1200),-np.inf)
    for group in np.array_split(f,24):
        tris=a[group]
        lo=np.maximum(np.ceil(tris[:,:,:2].min(axis=1)).astype(int),0)
        hi=np.minimum(tris[:,:,:2].max(axis=1).astype(int),[1199,799])
        w,h=(hi-lo+1).clip(min=0).T
        size=w*h
        idx=np.repeat(np.arange(len(group)),size)
        r=np.arange(len(idx))-(size.cumsum()-size)[idx]
        i,j=lo[idx].T
        i+=r%w[idx]
        j+=r//w[idx]
        p,q,s=tris[idx].transpose(1,0,2)
        dx,dy,dz=(q-p).T
        ex,ey,ez=(s-p).T
        x,y,z=p.T
        det=dx*ey-ex*dy
        with np.errstate(invalid='ignore',divide='ignore'):
            u=((i-x)*ey-(j-y)*ex)/det
            t=(dx*(j-y)-dy*(i-x))/det
            keep=(u>=0)&(t>=0)&(u+t<=1)
            np.maximum.at(out,(j[keep],i[keep]),(z+u*dz+t*ez)[keep])
    return out

right,left,top=project(0,1),project(0,-1),project(1,1)
def sample(data,z,k,r=2):
    j,i=round(k/4)+240,round(z/4)+600
    return data[j-r:j+r+1,i-r:i+r+1].ravel()

def cast(axis,z,k,guide,tol=25,r=2):
    samples=np.r_[sample(right,z,k,r),sample(left,z,k,r)] if axis==0 else np.r_[sample(top,z,k,r),sample(top,z,-k,r)]
    good=samples[abs(samples-guide)<tol]
    return np.median(good) if len(good)>4 else guide

def interp(x,pts):
    return np.interp(x,*zip(*pts))
def skin(z,y):
    guide=interp(y,[(280,712),(340,731),(420,749),(540,767),(680,777),(810,777),(850,770),(930,728),(985,688)])
    guide-=max(0,-z-900)**2*.000046+max(0,z-1350)*.023
    # Do not project onto tyres, trim, handles or the van's upper box.
    if z>300 and y>805: return interp(y,[(805,776),(980,768),(1022,766)])-max(0,z-1400)*.021
    return cast(0,z,y,guide,16,4)

patches=[]
def patch(name,rows,mode='pair',material='paint'):
    a=np.asarray(rows)
    assert a.ndim==3 and a.shape[-1]==3 and np.isfinite(a).all(),name
    patches.append([name,mode,material,np.round(a,1).tolist()])

# Direct crown samples, centre valley, fold and separate wing return.
zs=[-1816,-1809,-1793,-1761,-1690,-1570,-1420,-1250,-1080,-923,-842,-811]
heights=[828,850,871,891,918,947,970,988,1001,1010,1015,1018]
lid=[]; wing=[];joint=[]
for i,(z,h) in enumerate(zip(zs,heights)):
    def crown(x):
        t=x/560
        depth=z+(6+10*i/11)*t*t
        guide=h-12*t**4
        if i<3: return [x,h-4*t*t,depth]
        return [x,cast(1,depth,x,guide,32),depth]
    row=[crown(x) for x in [0,23,59,117,215,353,458,515,557]]
    x,y,d=row[-1]
    lid.append(row+[[560,y-1,d],[561,y-7,d]])
    joint.append([[559,y-2,d],[567,y-2,d]])
    corner=[[565,y-6,d],[566,y-1,d],[571,y,d]]
    if i<3:
        corner.extend([[625,h-7,z+10],[675,h-10,z+16],[710, h-15,z+23],[726,h-21,z+28]])
    else:
        for a in [625,675,704,719]:
            dd=z+28*(a-560)/159
            corner.append([a,cast(1,dd,a,y-(a-560)*.36,54),dd])
    wing.append(corner)
patch('Bonnet',lid,'span')
patch('Shut line',joint,'pair','black')
patch('Fender crown',wing)

# Arches traced in the registered side projection. Independent offset loops
# around each opening transition into the sill and shoulder instead of a
# uniform cylindrical cutout. Rear tyre sits behind the low factory spats.
front=[(-1575,385),(-1540,439),(-1505,505),(-1461,564),(-1414,612),(-1358,649),(-1293,676),(-1227,688),(-1161,688),(-1093,674),(-1031,649),(-974,611),(-927,564),(-888,506),(-850,438),(-810,364),(-762,291)]
rear=[(849,345),(860,404),(881,454),(917,497),(965,530),(1023,555),(1087,572),(1153,581),(1221,582),(1289,574),(1354,557),(1416,530),(1472,496),(1518,452),(1561,396),(1600,350)]
def arch(name,path,start,end,level):
    loops=[];tub=[];back=[]
    for i,(z,y) in enumerate(path):
        dy,dz=(np.array(path[min(i+1,len(path)-1)])-path[max(i-1,0)])[::-1]
        r=np.hypot(dy,dz)
        a,b=-dy/r,dz/r
        u=i/(len(path)-1)
        outer=(z+a*34,y+b*34)
        # Blend towards regular spacing above the knuckle.
        u=u*.45+.55*(z-path[0][0])/(path[-1][0]-path[0][0])
        zz=start+(end-start)*u
        x=skin(*outer)
        def lip(t,off):
            return [x+off,y+b*t,z+a*t]
        row=[lip(0,-18),lip(0,4),lip(4,10),lip(11,10),lip(19,3),lip(27,0)]
        for t in [.45,1]:
            z1=(z+a*27)*(1-t)+zz*t
            y1=(y+b*27)*(1-t)+level*t
            row.append([skin(z1,y1),y1,z1])
        loops.append(row)
        tub.append([row[0],[515,y,z]])
        back.append([[515,y,z],[515,257,z]])
    patch(name,loops)
    patch(name+' liner',tub,'pair','black')
    patch(name+' inner',back,'pair','black')
    return loops
fa=arch('Front rolled lip',front,-1630,-677,762)
ra=arch('Rear rolled lip',rear,798,1660,692)

def side_end(loop):
    return [loop[1],*loop[-3:]]
# Turn of the front wing into the headlamp and bumper.
nose=[[686,390,-1700],[693,416,-1709],[715,561,-1740],[736,762,-1767]]
def bridge(name,p,q):
    patch(name,[p,[[skin(z,y),y,z] for _,y,z in (np.array(p)+q)*.5],q])
bridge('Nose return',nose,side_end(fa[0]))
door_front=[(288,-505),(343,-521),(403,-541),(522,-557),(650,-564),(762,-562),(822,-557),(843,-555),(917,-544),(972,-526),(995,-511)]
door_rear=[(y,282) for y,_ in door_front]
def edge(line,k=0):
    return [[skin(z+k,y),y,z+k] for y,z in line]
def seam(name,line):
    patch(name,[edge(line,-3),edge(line,3)],'pair','black')
seam('Door leading edge',door_front)
seam('Door trailing edge',door_rear)
lead=edge(door_front,-3)
trail=edge(door_rear,3)
patch('Wing heel',[side_end(fa[-1]),[lead[j] for j in [0,1,3,5]]])
# Every arch station continues to a matching knot in the wing shoulder.
# Interpolate along the existing panel edge to keep the crown unmodified.
rim=np.array([row[-1] for row in wing]+[[704,973,-673],lead[9]])
def at_rim(z):
    return [np.interp(z,rim[:,2],rim[:,k]) for k in range(3)]
shoulder=[]
for i,row in enumerate([nose]+fa+[lead[:6]]):
    foot=row[-1]
    z=foot[2]
    a=at_rim(z) if i else wing[0][-1]
    y=interp(z,[(-1767,791),(-1630,829),(-1200,832),(-800,833),(-565,843)])
    if i==len(fa)+1: a=lead[9]
    mid=[skin(z,y)+2,y,z] if i else [739,782,-1770]
    upper=([skin(z,y+12)-2,y+12,z] if i else [737,795,-1779])
    shoulder.append([a,upper,mid,foot])
# Insert the small-radius sections near the headlights.
for j in [2,1]:
    z=wing[j][-1][2]
    shoulder.insert(1,[wing[j][-1],[739,801+j*7,-1779+j*7],[741,782+j*5,-1770+j*6],[736+j,762,-1767+j*7]])
patch('Wing shoulder',shoulder)
patch('Wing underturn',[[nose[0],side_end(fa[0])[0]],[[658,360,-1665],[690,354,-1568]],[[566,335,-1581],[571,335,-1550]]])
patch('Wing fillet',[[wing[-1][-1],[704,973,-673],lead[9]],
    [[674,964,-783],[682,992,-660],[685,995,-514]]])
patch('A pillar foot',[[lead[9],lead[10]],[[669,988,-571],[672,1003,-540]]])
# Crown and shut faces at the bottom of the windscreen.
patch('Scuttle',[[*lid[-1][:-2],wing[-1][3],wing[-1][4],wing[-1][-1]],
    [[x,1022-34*(x/700)**3,-745+119*(x/700)**3] for x in [0,23,59,117,215,353,458,515,557,625,675,700]],
    [[x,1014-22*(x/694)**3,-686+175*(x/694)**3] for x in [0,23,59,117,215,353,458,515,557,625,675,694]]],'span')
# Pressed doors, return into the sill, belt crease and window ledge.
cols=[0,.04,.19,.4,.61,.82,.95,1]
door=[]
for i,(y,start) in enumerate(door_front):
    row=[]
    for u in cols:
        z=(start+3)*(1-u)+279*u
        x=skin(z,y)
        if i==6: x+=2
        if i==7: x-=1
        if y==995: x=688
        row.append([x,y,z])
    door.append(row)
patch('Door skin',door[1:])
patch('Sill',[door[0],[[x-2,y-5,z] for x,y,z in door[1]]])
patch('Door hem',[door[1],[[x-2,y-6,z] for x,y,z in door[1]]],'pair','black')
patch('Folded sill', [door[0],[[674,281,z] for x,y,z in door[0]],[[670,330,z] for x,y,z in door[0]]])
bridge('Bed foot',[trail[i] for i in [1,2,3,4]],side_end(ra[0]))
bridge('Bed rear quarter',side_end(ra[-1]),[[728,350,2095],[740,399,2108],[757,521,2114],[760,692,2112]])


# Paired horizontal stampings in the open pickup box (the donor canopy
# and its recessed side panels are deliberately excluded).
bed=[]
for z in [285,326,342,353,364,487,608,657,670,681,798,1020,1240,1460,1660,1830,1850,1862,1880,1970,1982,1994,2040,2092,2112]:
    def fade(start,end):
        return max(0,min(1,(z-start)/22,(end-z)/22))
    def p(y,offset=0):
        x=skin(z,y)
        if z<480 and y>811:
            x=x*(z-285)/195+skin(280,y)*(480-z)/195
        return [x+offset,y,z]
    lower=fade(342,1994)
    upper=fade(657,1880)
    bed.append([p(692),p(709),p(717,-10*lower),p(731,-10*lower),p(738),p(810),p(823,-2),p(912),p(921,-9*upper),p(936,-9*upper),p(944),p(1006)])
for row in bed:
    for p in row:
        if p[2]>1994:
            p[0]=max(p[0],interp(p[2],[(1994,759),(2040,760),(2092,764),(2112,760)]))
patch('Pickup stampings',bed)
patch('Bed sill infill',[[trail[4], [skin(541,665),665,541],[skin(798,686),686,798]], [bed[0][0],bed[5][0],bed[10][0]]])
patch('Sill extension',[[door[0][-1],[724,295,523],[715,302,774],[710,309,825]],
                        [trail[1],[731,344,523],[735,345,774],ra[0][1]]])
patch('Cab to box',[[[688,990,282],[688,1017,284],[683,1021,285]],
    [[725,987,388],[730,1017,388],[683,1021,388]],
    [[768,987,477],[767,1017,477],[683,1021,477]]])
patch('Bed return',[[row[-1], [row[-1][0]-1,1016,row[-1][2]],[row[-1][0]-6,1021,row[-1][2]],
                      [702,1021,row[-1][2]],[697,1016,row[-1][2]],[697,997,row[-1][2]]]
                    for row in [bed[i] for i in [4,5,10,12,14,18,22,24]]])
# Curved roof with rolled gutters and rounded header corners. At z > 400
# the scan begins transitioning into the van cover, so return to the cab.
roof=[]
for z,h,d,w in [(-439,1416,121,585),(-427,1433,115,610),(-396,1445,101,631),(-330,1455,65,639),
                (-233,1466,29,638),(-103,1476,8,638),(62,1480,0,638),(230,1480,0,638),(375,1478,0,636),(424,1470,-5,632),(441,1456,-9,624),(447,1424,-12,621)]:
    row=[]
    for k in [0,.19,.39,.58,.74,.85,.93,.976,1]:
        x=w*k
        zz=z+d*k**3
        guide=h-(18 if z<-390 else 49)*(.33*k*k+.67*k**5)
        y=cast(1,zz,x,guide,21) if -422<z<400 else guide
        # Restore a continuous roof pressing over the crushed gutter.
        if z<424:
            rolled=interp(z,[(-439,1398),(-427,1406),(-396,1413),(-330,1418),(-103,1424),(230,1426),(375,1424)])
            y=y+(rolled-y)*max(0,(k-.83)/.17)
        row.append([x,y,zz])
    roof.append(row)
patch('Cab roof',roof,'span')
patch('Rain channel',[[[x-15,1389,z],[x+1,1391,z],[x+4,y-5,z],[x+9,y-4,z],[x+10,y-1,z],[x,y,z]]
                        for row in roof[2:10] for x,y,z in [row[-1]]])
# Glazing follows the cut lines of the missing glass in the wreck.
def screen(u,t):
    return [u*(625-55*t),1020+387*t-(18+2*t)*u*u,-763+327*t+(108+9*t)*u**3-6*np.sin(t*np.pi)]
us=[0,.22,.44,.64,.8,.91,.97,1]
ts=[0,.06,.24,.57,.85,.95,1]
patch('Windscreen',[[screen(u,t) for u in us] for t in ts],'span','glass')
for t in [0,1]:
    patch('Windscreen rubber '+str(t),[[[x,y+j,z+k] for j,k in [(-13,-4),(-4,-13),(7,-10),(13,2)]] for x,y,z in [screen(u,t) for u in us]],'spanRows','black')
patch('Header',[[screen(u,1) for u in us],[roof[0][i] for i in [0,1,2,3,4,5,6,8]]],'span')
patch('Lower screen frame',[[screen(u,0) for u in us],[[690*u,993,-741+230*u**3] for u in us]],'span')
def post(t):
    return [688-61*t,995+399*t,-511+274*t-11*t*(1-t)]
patch('A post',[[[x-11,y-10,z+13],[x,y,z],[x+17,y,z+2],[xx-17,yy+2,zz-10],[xx,yy,zz],[xx-26,yy,zz+22]] 
                for t in ts for x,y,z in [screen(1,t)] for xx,yy,zz in [post(t)]])
patch('Windscreen side gasket',[[[x-12,y+1,z],[x-3,y+3,z-12],[x+11,y,z-9],[x+15,y,z]] for x,y,z in [screen(1,t) for t in ts]],'pair','black')
patch('Pillar corner',[[screen(1,1),roof[0][-1],roof[1][-1],roof[2][-1]],[[601,1368,-290],[614,1376,-275],[626,1385,-256],[634,1402,-209]]])
def side_window(t):
    x,y,z=post(t)
    a=z+39+42*t**12
    b=244-5*t-12*t**14
    return [[x-7+3*np.sin(u*np.pi),y-23*t+5-13*u**9*t**12,a+(b-a)*u] for u in [0,.11,.38,.73,.94,1]]
side=[side_window(t) for t in ts]
patch('Side glass',side,'pair','glass')
patch('Door frame',[[post(t),[post(t)[0]+2,post(t)[1],post(t)[2]+7],row[0]] for t,row in zip(ts,side)])
patch('Door post return',[[row[-1],[row[-1][0]+8,row[-1][1],270],[row[-1][0]+6,row[-1][1],280]] for row in side])
patch('Header return',[[[625,1380,225],[627,1395,225],[627,1410,225]],[[625,1360,277],[628,1395,277],[628,1410,277]]])
patch('Door header',[side[-1],[[x+8,1394,z] for x,y,z in side[-1]],[[x+5,1410,z] for x,y,z in side[-1]]])
for i,strip in enumerate([[r[0] for r in side],[r[-1] for r in side],side[0],side[-1]]):
    patch('Door glass rubber '+str(i),[[[x+dx,y+(k if i>=2 else 0),z+(k if i<2 else 0)] for dx,k in [(0,-9),(9,-6),(10,6),(0,9)]] for x,y,z in strip],'pair','black')
patch('Door ledge',[door[-1],[[x-35,y+6,z] for x,y,z in door[-1]]])
# Rear post uses the donor's pressed ribs. Replace the van bulkhead with
# a recessed blind pressing, bounded by concentric corner radii.
pillar=[]
for y in sorted([982,1016,1382,1418]+[c+d for c in [1078,1208,1337] for d in [-13,-5,5,13]]):
    t=(y-995)/405
    x=cast(0,323,y,688-61*t,11) if y<1360 else 627
    r=int(min(abs(y-a) for a in [1078,1208,1337])<10)
    pillar.append([[x+dx,y,z] for dx,z in [(-5,282),(0,289),(0,306),(-8*r,317),(-8*r,411),(0,420),(-5,436),(-18,448),(-48,450)]])
patch('B post',pillar)
def bulk(w,bottom,height,z,r):
    return [[0,bottom,z],[w-r,bottom,z],[w-.29*r,bottom+.29*r,z],[w,bottom+r,z],[w,height-r,z],[w-.29*r,height-.29*r,z],[w-r,height,z],[0,height,z]]
patch('Blind cab back',[bulk(*args) for args in [(637,972,1404,449,17),(568,1055,1360,450,31),(565,1059,1357,449,28),
                                             (560,1064,1352,438,24),(556,1068,1348,437,20),(530,1094,1322,437,13)]])
patch('Bulkhead centre',[[[0,y,437],[530,y,437]] for y in [1094,1322]],'span')
patch('Drip rail',[[[x*k,y-30*k**4,z] for y,z in [(1409,444),(1411,457),(1418,461),(1428,459),(1457,440)]]
     for x in [630] for k in [0,.25,.56,.78,.9,.97,1]],'spanRows')

out=ROOT/'src/pickup/panels.json'
out.write_text(json.dumps(patches,separators=(',',':'))+'\n')
print(out.name,len(patches),'patches',sum((len(a)-1)*(len(a[0])-1)*4 for name,mode,mat,a in patches),'triangles')

