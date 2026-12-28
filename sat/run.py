"""The water of the week for each place, by itself. In the repository of the site: python sat/run.py [id ...]
Looks for a clear Sentinel-2 picture newer than the one shown (E84 Earth Search, no key), finds the water in it (core.py), and renews
  <place>/sat-now.webp, <place>/agua.json (the edge of the water of each date), sat.json (dates and shares) and the lines between <!--sat ...--> and <!--/sat--> in the pages.
When anything fails for a place, its last picture stays, with its date. Kinds: now, year (the same day a year before), full and empty (the lake with most and least water in a clear picture since 2017)."""
import datetime as D,json,re,sys,traceback; from pathlib import Path; import numpy as np; from PIL import Image
sys.path.insert(0,str(Path(__file__).parent)); from core import *
SITE=Path(__file__).parent.parent; EN=(SITE/"index.html").exists() and '<html lang="en"' in (SITE/"index.html").read_text(encoding="utf-8")[:300]
MONTH=("January February March April May June July August September October November December" if EN else "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre").split()
day=D.date.fromisoformat; STATE=dict(out="Out of the water",edge="At the edge",under="Under the water") if EN else dict(out="Fuera del agua",edge="En la orilla",under="Bajo el agua")
def load(f): return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
def dump(f,o): t=f.with_suffix(".tmp"); t.write_text(json.dumps(o,ensure_ascii=False,indent=1 if f.name=="sat.json" else None,separators=None if f.name=="sat.json" else (",",":")),encoding="utf-8",newline="\n"); t.replace(f)
def rdp(p,e):
    keep=np.zeros(len(p),bool); keep[0]=keep[-1]=True; st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        d=p[b]-p[a]; q=p[a+1:b]-p[a]; l=np.hypot(*d); r=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/l if l>1e-6 else np.hypot(*q.T); i=int(r.argmax())
        if r[i]>e: i+=a+1; keep[i]=True; st+=[(a,i),(i,b)]
    return p[keep]
def outline(s,h,eps=1.1,small=180):
    """0..1 field -> svg path in the 1600 x h box of the map."""
    from contourpy import contour_generator
    z=np.zeros((s.shape[0]+6,s.shape[1]+6)); z[1:-1,1:-1]=np.pad(s,2,mode="edge"); f=1600/s.shape[1]; O=[]
    for l in contour_generator(z=z).lines(.5):
        l=(np.asarray(l)-2.5)*f
        if len(l)<4: continue
        x,y=l.T
        if abs(np.dot(x[:-1],y[1:])-np.dot(x[1:],y[:-1]))/2<small: continue
        l=np.round(rdp(l,eps)).astype(int); l[:,0]=l[:,0].clip(-4,1604); l[:,1]=l[:,1].clip(-4,h+4); O.append("M"+" ".join(f"{a} {b}" for a,b in l[:-1])+"Z")
    return "".join(O)
def village(p):
    """The ground of the old houses: circles set by eye on the old map (metres from the point where the page opens)."""
    H=round(W*p["h"]/1600); u=W/(p["km"]*1000); y,x=np.mgrid[:H,:W]; m=np.zeros((H,W),bool)
    for a,b,r in p["z"]: m|=(x-p["f"][0]*W-a*u)**2+(y-p["f"][1]*H-b*u)**2<(r*u)**2
    return m
def picture(rgb):
    """Lightened so that the ground can be seen, with the same rule for every day."""
    a=rgb.astype(np.float32); t=float(np.percentile(a.mean(0),60)); k=min(2.6,max(1.,92/max(t,20))); return Image.fromarray((255*(1-np.exp(-a*k*1.25/255))/(1-np.exp(-k*1.25)) if k>1.15 else a).clip(0,255).astype(np.uint8).transpose(1,2,0))
def make(p,o,date,kind,Q=None):
    """Writes the picture and returns the record of that day."""
    L,B=lake(p); f,_=water(o,p,B,L); m=f>.5; v=village(p)&B; d=SITE/p["slug"]; d.mkdir(exist_ok=True)
    r=dict(date=date,wet=round(float((m&L).sum()/max(1,L.sum())),3),dry=round(float((~m)[v].mean()),2) if v.any() and not p.get("high") else None)
    t=d/f"sat-{kind}.tmp"; picture(o["rgb"]).save(t,"WEBP",quality=58,method=6); t.replace(d/f"sat-{kind}.webp")
    a=load(d/"agua.json"); a[kind]=dict(date=date,d=outline(f,p["h"])); dump(d/"agua.json",a); return r
def clear(p,L,g):
    bad,on=cloudy(g,p,L); return bad<.06 and on<.02
def newer(p,S,today):
    """New `now`, and what follows from it. Returns True when something changed."""
    s=S.setdefault(p["id"],{}); L,_=lake(p); old=s.get("now"); a=(day(old["date"])+D.timedelta(1) if old else today-D.timedelta(40)).isoformat(); done=False
    SKIP=load(Path(__file__).parent/"skip.json")                    # days thrown out by eye
    for d,g in days(p,a,today.isoformat()).items():
        if f"{p['id']}-{d}" in SKIP or not clear(p,L,g): continue
        o=read(g,p)
        if veiled(o,L): continue
        if glint(o,L): continue
        f,_=water(o,p,lake(p)[1],L)
        wet=float(((f>.5)&L).sum()/max(1,L.sum()))
        if old and abs(wet-old["wet"])>.2+.006*(day(d)-day(old["date"])).days: print(p["id"],d,"left out: the lake cannot change so much in that time",old["wet"],round(wet,2)); continue
        if old and (day(d)-day(old["date"])).days<10 and abs(wet-old["wet"])<.04: break       # the same water, some days later: no new file, the repository stays small
        s["now"]=make(p,o,d,"now"); done=True
        for k,better in(("full",wet>s["full"]["wet"]+.01 if "full" in s else False),("empty",wet<s["empty"]["wet"]-.01 if "empty" in s else False)):
            if better: s[k]=make(p,o,d,k)
        break
    if "now" in s:
        t=day(s["now"]["date"])-D.timedelta(365)
        if "year" not in s or abs((day(s["year"]["date"])-t).days)>40:
            c=days(p,(t-D.timedelta(35)).isoformat(),(t+D.timedelta(35)).isoformat())
            for d in sorted(c,key=lambda d:abs((day(d)-t).days))[:14]:
                if "year" in s and abs((day(d)-t).days)>=abs((day(s["year"]["date"])-t).days): break
                if f"{p['id']}-{d}" in SKIP or not clear(p,L,c[d]): continue
                o=read(c[d],p)
                if not veiled(o,L) and not glint(o,L): s["year"]=make(p,o,d,"year"); done=True; break
    return done
def state(p,r):
    if p.get("high"): return "out"
    if r.get("dry") is None: return None
    lo,hi=p.get("cut",(.1,.9)); return "out" if r["dry"]>=hi else "under" if r["dry"]<=lo else "edge"
def when(d): return f"{MONTH[int(d[5:7])-1]} {int(d[8:])}, {d[:4]}" if EN else f"{int(d[8:])} de {MONTH[int(d[5:7])-1]}"+f" de {d[:4]}"
def short(d): return (f"{MONTH[int(d[5:7])-1][:3]} {int(d[8:])}" if EN else f"{int(d[8:])} {MONTH[int(d[5:7])-1][:3]}")+("" if D.date.fromisoformat(d)>D.date.today()-D.timedelta(200) else f" {d[:4]}")
def base(a):
    """What a state means, in one sentence."""
    return ({"out":"The water does not reach the ground where the houses stood.","edge":"The water covers part of the ground where the houses stood.","under":"The water covers the ground where the houses stood."} if EN else {"out":"El agua no llega al sitio de las casas.","edge":"El agua cubre una parte del sitio de las casas.","under":"El agua cubre el sitio de las casas."})[a]
def line(p,s,card=False):
    """One sentence from the figures: what is seen now, and the last of the other three dates on which it was otherwise. On a card of the list only the second: the first stands once under the heading."""
    a=state(p,s["now"]); o=sorted((s[k]["date"],state(p,s[k])) for k in("year","full","empty") if k in s and state(p,s[k])!=a); b=o[-1][1] if o else ""
    if EN:
        if p.get("high"): return "The houses stood on high ground. The water covers the land around them."
        return (("" if card else base(a)+" ")+(f"On {when(o[-1][0])}, "+{"out":"it was out of the water.","edge":"the water covered only part of it." if a=="under" else "the water covered part of it.","under":"the water covered it."}[b] if b else "")).strip()
    if p.get("high"): return "Las casas están en alto. El agua cubre las tierras de alrededor."
    return (("" if card else base(a)+" ")+(f"El {when(o[-1][0])} "+{"out":"estaba fuera del agua.","edge":"el agua cubría solo una parte." if a=="under" else "el agua cubría una parte.","under":"el agua lo cubría."}[b] if b else "")).strip()
def top(p,s,full=False):
    """The answer in one line, for the first screen of the place and for its description."""
    a=state(p,s["now"]); d=(when if full else short)(s["now"]["date"])
    if a is None: return ""
    if EN: return f"{d}: "+("the houses stood on high ground, above the water" if p.get("high") else {"out":"the town site is out of the water","edge":"the water covers part of the town site","under":"the water covers the town site"}[a])
    return f"{d}: "+("las casas están en alto, fuera del agua" if p.get("high") else {"out":"el sitio del pueblo está fuera del agua","edge":"el agua cubre parte del sitio del pueblo","under":"el agua cubre el sitio del pueblo"}[a])
def card(p,s):
    t=line(p,s,True); return f"<span>{t}</span>" if t else ""
def renew(S=None):
    S=S or load(SITE/"sat.json"); P={p["id"]:p for p in json.loads((SITE/"sat/places.json").read_text(encoding="utf-8"))}; n=0
    ROWS=[]
    def strip(p,s):
        T=dict(now="Now",year="A year before",full="With more water",empty="With less water") if EN else dict(now="Ahora",year="Hace un año",full="Con más agua",empty="Con menos agua"); K=[k for k in T if k in s and not (k=="year" and abs((day(s["now"]["date"])-day(s[k]["date"])).days-365)>45) and not (k in("full","empty") and (s[k]["date"]==s["now"]["date"] or EN and (s[k]["wet"]-s["now"]["wet"])*(1 if k=="full" else -1)<.03))]; return "".join(f'<button data-k="{k}" data-date="{s[k]["date"]}" data-when="{when(s[k]["date"])}" data-short="{short(s[k]["date"])}"><img src="../{p["slug"]}/sat-{k}.webp?{s[k]["date"]}" alt="{p["name"]} {"from the satellite" if EN else "desde el satélite"}, {when(s[k]["date"])}" loading="lazy" width="500" height="{round(p["h"]*500/1600)}"><b>{T[k]}</b><small>{when(s[k]["date"])}</small></button>' for k in K)
    def rows():
        nonlocal ROWS
        R=ROWS=[(p,S[i],state(p,S[i]["now"])) for i,p in P.items() if i in S and "now" in S[i] and state(p,S[i]["now"]) and not (EN and (D.date.today()-day(S[i]["now"]["date"])).days>60)]; h=""      # the American pictures are renewed by hand: an old one does not say how it is now
        for k,t in STATE.items():
            r=sorted((x for x in R if x[2]==k),key=lambda x:(bool(x[0].get("high")),-(x[1]["now"]["dry"] or 0),x[1]["now"]["wet"]))
            if r: h+=f'<section class="{k}"><h2>{t} <span>{len(r)}</span></h2><p>{base(k)}</p>'+"".join(f'<a class="lug" href="../{p["slug"]}/#hoy"><img src="../{p["slug"]}/sat-now.webp?{s["now"]["date"]}" alt="" loading="lazy" width="500" height="{round(p["h"]*500/1600)}"><span><b>{p["name"]}{", "+p["st"] if p.get("st") else ""}</b><small>{when(s["now"]["date"])}</small>{card(p,s)}</span></a>' for p,s,_ in r)+"</section>"
        return h
    def summary():
        G={k:[p["name"] for p,s,a in ROWS if a==k] for k in STATE}; j=lambda l,y:", ".join(l[:-1])+f" {y} "+l[-1] if len(l)>1 else "".join(l)
        if EN: return f"In the last clear satellite pictures, {len(G['out'])} of {len(ROWS)} are out of the water: {j(G['out'],'and')}. The water covers part of {len(G['edge'])} more, and all of the other {len(G['under'])}."
        return f"En las últimas imágenes claras del satélite, {len(G['out'])} de {len(ROWS)} están fuera del agua: {j(G['out'],'y')}. En otros {len(G['edge'])} el agua cubre una parte, y los {len(G['under'])} restantes están cubiertos."
    def put(m):
        k,i=m[1],m[2]
        if k=="list": h=rows()
        elif k=="sum": rows(); h=summary()
        elif k=="date": h=when(max(s["now"]["date"] for s in S.values() if "now" in s))
        elif i not in S or "now" not in S[i]: return m[0]
        elif k=="strip": h=strip(P[i],S[i])
        elif k=="top": h=top(P[i],S[i])
        elif k=="day": h=short(S[i]["now"]["date"])
        elif k=="state": h=f'<b>{STATE[state(P[i],S[i]["now"])]}</b> {line(P[i],S[i])}' if state(P[i],S[i]["now"]) else ""
        else: return m[0]
        return f"<!--sat {k}{' '+i if i else ''}-->{h}<!--/sat-->"
    for f in SITE.rglob("index.html"):
        t=f.read_text(encoding="utf-8"); u=re.sub(r"(?s)<!--sat (\w+)(?: (\w+))?-->.*?<!--/sat-->",put,t)
        u=re.sub(r'data-sat="(\w+)" content="(?:[^":]*\d{4}: [^".]*\. )?',lambda m:f'data-sat="{m[1]}" content="'+(top(P[m[1]],S[m[1]],True)+". " if m[1] in S and "now" in S[m[1]] and top(P[m[1]],S[m[1]]) else ""),u)
        if u!=t: f.write_text(u,encoding="utf-8",newline="\n"); n+=1
    return n
if __name__=="__main__":
    S=load(SITE/"sat.json"); P=json.loads((SITE/"sat/places.json").read_text(encoding="utf-8")); want=sys.argv[1:]; bad=0
    for p in P:
        if not p["d"] or want and p["id"] not in want: continue
        try:
            t=time.time(); c=newer(p,S,D.date.today()); print(p["id"],"new" if c else "nothing newer",S[p["id"]].get("now",{}),f"{time.time()-t:.0f}s",flush=True)
            if c: dump(SITE/"sat.json",S)
        except Exception: bad+=1; print(p["id"],"failed, the last picture stays"); traceback.print_exc()
    print(renew(S),"pages renewed,",bad,"places failed")
