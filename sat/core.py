"""Reading Sentinel-2 for one place: which days there are, and the bands of one day on the frame of the old map."""
import json,math,os,time,urllib.request; import numpy as np
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_MULTIPLEX="YES",GDAL_HTTP_MAX_RETRY="4",GDAL_HTTP_RETRY_DELAY="2",GDAL_HTTP_TIMEOUT="60",GDAL_CACHEMAX="64",CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",OPENBLAS_NUM_THREADS="1")
import rasterio; from rasterio.vrt import WarpedVRT; from rasterio.transform import from_bounds; from rasterio.enums import Resampling as RS
W=1000; CLOUD=45; API="https://earth-search.aws.element84.com/v1/search"
def merc(lon,lat): return lon*20037508.342789/180,math.log(math.tan(math.pi/4+math.radians(lat)/2))*6378137
def box(p):
    x,y=merc(p["lon"],p["lat"]); s=p["km"]*500/math.cos(math.radians(p["lat"])); t=s*p["h"]/1600; return x-s,y-t,x+s,y+t
def days(p,a,b,cloud=60):
    """{day: [scenes]} newest first; the newer collection wins where a day is in both. Asked for in pieces of four months: long answers fail."""
    import datetime as D
    out={}; a,b=D.date.fromisoformat(a),D.date.fromisoformat(b)
    for c in("sentinel-2-c1-l2a","sentinel-2-l2a"):
        u=a
        while u<=b:
            v=min(b,u+D.timedelta(119)); q={"collections":[c],"bbox":[p["lon"]-.002,p["lat"]-.002,p["lon"]+.002,p["lat"]+.002],"datetime":f"{u}T00:00:00Z/{v}T23:59:59Z","limit":160,"query":{"eo:cloud_cover":{"lt":cloud}},"fields":{"include":["properties","assets"]}}; u=v+D.timedelta(1)
            for t in range(6):
                try: r=json.load(urllib.request.urlopen(urllib.request.Request(API,json.dumps(q).encode(),{"Content-Type":"application/json"}),timeout=60)); break
                except Exception:
                    if t==5: raise
                    time.sleep(5*t+3)
            for f in r["features"]:
                d=f["properties"]["datetime"][:10]; g=out.setdefault(d,[])
                if not g or g[0]["collection"]==f["collection"]: g.append(f)
    return dict(sorted(out.items(),reverse=True))
def offset(f,n):
    if f["collection"]=="sentinel-2-c1-l2a": return f["assets"][n].get("raster:bands",[{}])[0].get("offset",0)
    q=f["properties"]; return 0 if q.get("earthsearch:boa_offset_applied") or float(q.get("s2:processing_baseline") or 0)<4 else -.1
def warp(f,n,p,rs,idx=1):
    H=round(W*p["h"]/1600)
    with rasterio.open(f["assets"][n]["href"]) as d,WarpedVRT(d,crs="EPSG:3857",transform=from_bounds(*box(p),W,H),width=W,height=H,resampling=rs,nodata=0) as v: return v.read(idx)
def cloudy(g,p,L=None):
    """Share of cloud, or of nothing, in the frame and on the lake: the class picture alone, before the rest is fetched."""
    have=None
    for f in g:
        s=warp(f,"scl",p,RS.nearest); have=s if have is None else np.where(have==0,s,have)
        if (have>0).all(): break
    bad=np.isin(have,[0,8,9,10])
    if bad.mean()<.3 and "cloud" in g[0]["assets"]:                                            # small clouds that the class picture misses: the chance of cloud of each point
        c=None
        for f in g:
            s=warp(f,"cloud",p,RS.nearest); c=s if c is None else np.maximum(c,s)
        bad|=c>=CLOUD
    return bad.mean(),bad[L].mean() if L is not None and L.any() else bad.mean()
def read(g,p,look=True):
    """One day: the scenes joined. green, nir, swir = reflectance (nan = nothing there), scl = class of each point, rgb."""
    o={}
    for f in sorted(g,key=lambda f:f["properties"].get("s2:nodata_pixel_percentage",0)):
        s=warp(f,"scl",p,RS.nearest)
        if not s.any(): continue
        have=o.get("scl"); hole=np.ones(s.shape,bool) if have is None else have==0
        if not hole.any(): break
        if (hole&(s>0)).mean()<.002: continue
        if have is None: o=dict(scl=np.zeros_like(s),green=np.full(s.shape,np.nan,np.float32),rgb=np.zeros((3,)+s.shape,np.uint8)); o["nir"]=o["green"].copy(); o["swir"]=o["green"].copy()
        m=hole&(s>0); o["scl"][m]=s[m]
        for k,n in(("green","green"),("nir","nir"),("swir","swir16")):
            a=warp(f,n,p,RS.bilinear); r=a*np.float32(1e-4)+np.float32(offset(f,n)); q=m&(a>0); o[k][q]=r[q]
        if look:
            v=warp(f,"visual",p,RS.cubic,[1,2,3]); o["rgb"][:,m]=v[:,m]
    return o

def veiled(o,L):
    """Small clouds that the classes miss: white in green, near infrared and short infrared alike, over the lake."""
    g,i,s=o["green"],o["nir"],o["swir"]; return float(((g>.10)&(i>.6*g)&(i<1.25*g)&(s<1.1*g)&(o["scl"]!=11))[L].mean())>.04
KEEP={}
def glint(o,L):
    """Sun or thin haze on the lake: the class picture says water, green says it hardly. Good days give .00 to .04."""
    g,i,s=(np.nan_to_num(o[k].astype(np.float32)) for k in("green","nir","swir")); q=(g-i)/(np.abs(g)+np.abs(i)+1e-6)
    return float(((q>-.05)&(q<.45)&(i>.025)&(i<.09)&(s>.025)&(s<.09)&(g>.04)&(o["scl"]==6))[L].mean())>.08
def lake(p):
    if p["id"] not in KEEP: KEEP.clear(); KEEP[p["id"]]=_lake(p)
    return KEEP[p["id"]]
def _lake(p):
    """The full lake of today's map on the same grid, and the same grown by 40 metres."""
    import re; from PIL import Image,ImageDraw; from scipy import ndimage as nd
    H=round(W*p["h"]/1600); f=W/1600; m=np.zeros((H,W),bool)
    for q in re.findall(r"M([^Z]*)Z",p["d"]):
        a=[float(v)*f for v in q.split()]; i=Image.new("1",(W,H)); ImageDraw.Draw(i).polygon(list(zip(a[::2],a[1::2])),fill=1); m^=np.array(i)
    return m,nd.distance_transform_cdt(~m)*p["km"]*1000/W<=40 if m.any() else m
def water(o,p,big,full=None):
    """Smooth field 0..1, over .5 = water. Green against near infrared; the border is half the way to what sure water shows that day, so that shade, wet mud and snow stay dry; or no infrared light at all."""
    from scipy import ndimage as nd
    g,n,s=(np.nan_to_num(o[k].astype(np.float32)) for k in("green","nir","swir")); q=(g-n)/np.maximum(np.abs(g)+np.abs(n),.004); q=nd.median_filter(np.clip(q,-1,1),3)
    sure=big&(q>.1)&(n<.12)&(s<.06); a=(p["km"]*1000/W)**2; T=.5
    if sure.sum()*a>5000: T=float(np.clip(np.percentile(q[sure],70)*.5,.12,.5))
    dark=(p.get('dark',.018)-nd.gaussian_filter(np.clip(n,0,.2)*.75+np.clip(s,0,.2)*.25,.8))/.03; z=np.maximum(nd.gaussian_filter(q,1.2)-T,np.where(np.isfinite(o["nir"]),dark,-1));   # dark: black water in the shade, where green says nothing; shaded ground gives .03 or more
    m=(z>0)&big; m|=nd.binary_closing(m,iterations=2)&big
    l,c=nd.label(m); size=np.bincount(l.ravel())*a if c else np.zeros(1); own=np.bincount(l.ravel(),weights=(q>T).ravel())/np.maximum(np.bincount(l.ravel()),1) if c else np.zeros(1); keep=(size>=2500)&((own>.2)|(size>40000)); keep[0]=False; m=keep[l] if c else m
    m=nd.binary_propagation(m,mask=m|(q>T*.55)&(n<.08)&(s<.05)&big)                           # narrow arms: joined to sure water, still dark
    if full is not None and (m&full).sum()>.84*full.sum():                                    # as full as on today's map, or more: the water goes on over the line while it is plainly dark and without infrared
        m=nd.binary_propagation(m,mask=m|(q>max(T*.6,.12))&(n<.07)&(s<.06)&nd.binary_dilation(big,iterations=int(400/a**.5)))
    d=~m; i=max(2,round(16/a**.5)); r=nd.binary_opening(np.pad(d,2*i,mode="edge"),iterations=i)[2*i:-2*i,2*i:-2*i]; m|=d&~nd.binary_dilation(r,iterations=i)&big   # bridges, lines of floating branches: dry strips under 32 m
    l,c=nd.label(~m); border=set(np.r_[l[0],l[-1],l[:,0],l[:,-1]].tolist())
    for i,t in enumerate(nd.find_objects(l),1):                                               # dry ground with water all round
        if i in border: continue
        q=l[t]==i; far=nd.distance_transform_edt(np.pad(q,1)).max()*p["km"]*1000/W
        if q.sum()*a<1500 or far<22 or np.percentile(n[t][q],90)<.07 and np.median(g[t][q])<.05: m[t]|=q   # boats, floating branches: no island
    f=np.clip(.5+z*2,0,1); f=np.where(m,np.maximum(f,.52),np.minimum(f,.48)); return nd.gaussian_filter(f,.8),T
