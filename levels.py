"""How full each reservoir is, from the Ministry's weekly file (Boletin hidrologico, Historico de embalses). Run every week by .github/workflows/levels.yml.
  python levels.py             download the file, write levels.json, renew the lines between <!--level ...--> and <!--/level--> in the pages, and the sitemap dates
  python levels.py FILE.mdb    the same with a file already here
Each reservoir: now = per cent today, week = a week before, year = the same week a year ago, low / low_date = the least since `since`. For the
reservoirs filled for the first time after 1988 (YOUNG) the weeks before they first reached 40 % are left out of the lowest."""
import datetime as D,io,json,re,sys,time,urllib.request,zipfile
from pathlib import Path
HERE=Path(__file__).parent; URL="https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico/Historico-de-embalses/BD-Embalses.zip"
MONTH="enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
# our place -> the name in the file. Not in the file, or not comparable: Lindoso (Portugal), Santolea (measured in two parts since the new dam), Janovas (no reservoir)
NAMES=dict(riano="Riaño",pedrosa="Riaño",buron="Riaño",huelde="Riaño",vegamian="Porma-(Juan Benet)",lancara="Barrios de Luna",minera="Barrios de Luna",oliegos="Villameca",barcena="Bárcena",
 argusino="Almendra",cenera="Aguilar",medianedo="Ebro",linares="Linares del Arroyo",muedra="Cuerda del Pozo",mansilla="Mansilla",pajares="Pajares",orenin="Ullivarri",mendizabal="Ullivarri",
 artozqui="Itoiz",tiermas="Yesa",lanuza="Lanuza",mediano="Mediano",barasona="Barasona",mequinenza="Ribarroja",fayon="Ribarroja",tiurana="Rialb",sau="Sau",susqueda="Susqueda",baells="La Baells",
 benageber="Benagéber",loriguilla="Loriguilla",tous="Tous - La Ribera",gascas="Alarcón",poyos="Buendía",isabela="Buendía",atance="Atance, El",alcorlo="Alcorlo",vado="Vado, El",talavera="Valdecañas",
 granadilla="Gabriel y Galán",penarrubia="Guadalhorce-Guadalteba",canales="Canales",portomarin="Belesar",albergueria="Prada",salime="Salime")
YOUNG={"Riaño","Canales","Tous - La Ribera","Rialb","Pajares","Atance, El","Itoiz"}
def fetch():
    """The server sometimes cuts the file short: go on from where it stopped."""
    d=b""; 
    for i in range(12):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL,headers={"User-Agent":"levels/1.0",**({"Range":f"bytes={len(d)}-"} if d else {})}),timeout=180) as r:
                if d and r.status!=206: d=b""
                while c:=r.read(1<<16): d+=c
        except Exception as e: print("again:",repr(e)[:90])
        try: z=zipfile.ZipFile(io.BytesIO(d)); n=next(n for n in z.namelist() if n.lower().endswith((".mdb",".accdb"))); b=z.read(n); break
        except (zipfile.BadZipFile,StopIteration): time.sleep(5)
    else: raise SystemExit("the file of the Ministry could not be read")
    p=HERE/"_levels.mdb"; p.write_bytes(b); return p
def rows(p):
    from access_parser import AccessParser
    a=AccessParser(str(p)); t=next(n for n in a.catalog if n.startswith("T_Datos Embalses")); T=a.parse_table(t); want=set(NAMES.values()); R={w:{} for w in want}
    num=lambda s:float(str(s).strip("' ").replace(".","").replace(",","."))
    for d,e,c,v in zip(T["FECHA"],T["EMBALSE_NOMBRE"],T["AGUA_TOTAL"],T["AGUA_ACTUAL"]):
        e=str(e).strip("' ")
        if e in want and v is not None and c is not None and num(c)>0: R[e][str(d).strip("' ")[:10]]=(num(v),num(c))
    return R
def one(r,young=False):
    k=sorted(r); pc=lambda d:min(100,round(100*r[d][0]/r[d][1])); last=k[-1]; day=D.date.fromisoformat
    def near(n): 
        t=day(last)-D.timedelta(n); b=min(k,key=lambda d:abs(day(d)-t)); return pc(b) if abs(day(b)-t).days<=4 else None
    full=[d for d in k if r[d][0]/r[d][1]>=.4]; s=[d for d in k if full and d>=full[0]] if young else k
    slip={b for a,b,c in zip(k,k[1:],k[2:]) if r[b][0]<.6*min(r[a][0],r[c][0]) and min(r[a][0],r[c][0])-r[b][0]>.02*r[b][1]}   # one week far below both neighbours: a slip of the file (Tous, 22 Sep 2026)
    s=[d for d in s if d not in slip]; low=min(s,key=lambda d:r[d][0]/r[d][1]) if s else None
    return dict(date=last,now=pc(last),hm3=r[last][0],cap=r[last][1],week=near(7),year=near(364),low=low and pc(low),low_date=low,since=s[0][:4] if s else None)
def say(x):
    d=lambda s,y=1:f"{int(s[8:])} de {MONTH[int(s[5:7])-1]}"+(f" de {s[:4]}" if y else ""); n=lambda v:f"{v:g}".replace(".",",")
    a=[f'<b>{x["now"]}&nbsp;%</b> <span>{n(x["hm3"])} de {n(x["cap"])} hectómetros cúbicos, el {d(x["date"])}</span>']
    o=[]; 
    if x["year"] is not None: o.append(f'Hace un año: {x["year"]}&nbsp;%')
    if x["low"] is not None: o.append(f'Mínimo desde {x["since"]}: '+(f'{x["low"]}&nbsp;%' if x["low"]>0 else "menos del 1&nbsp;%")+f', en {MONTH[int(x["low_date"][5:7])-1]} de {x["low_date"][:4]}')
    i=f'<i class="bar" aria-hidden="true"><i style="width:{x["now"]}%"></i>'+(f'<s style="left:{x["year"]}%"></s>' if x["year"] is not None else "")+"</i>"
    return f"<p>{a[0]}</p>{i}<p>{'. '.join(o)}.</p>" if o else f"<p>{a[0]}</p>{i}"
def renew(L):
    """Pages: <!--level big ID-->...<!--/level--> (the lines), <!--level row ID--> (the bar of a list row), <!--level date--> (the day)."""
    P=L["places"]; n=0
    def put(m):
        k,i=m[1],m[2]
        if k=="date": h=f"{int(L['date'][8:])} de {MONTH[int(L['date'][5:7])-1]} de {L['date'][:4]}"
        elif i not in P: return m[0]
        else: h=say(P[i]) if k=="big" else f'<i class="bar" aria-hidden="true"><i style="width:{P[i]["now"]}%"></i></i><b data-v="{P[i]["now"]}">{P[i]["now"]}&nbsp;%</b>'
        return f"<!--level {k}{' '+i if i else ''}-->{h}<!--/level-->"
    for f in HERE.rglob("index.html"):
        t=f.read_text(encoding="utf-8"); u=re.sub(r"(?s)<!--level (\w+)(?: (\w+))?-->.*?<!--/level-->",put,t)
        if u!=t: f.write_text(u,encoding="utf-8",newline="\n"); n+=1
    s=HERE/"sitemap.xml"
    if s.exists(): s.write_text(re.sub(r"<lastmod>[^<]*",lambda m:"<lastmod>"+max(m[0][9:],L["date"]),s.read_text(encoding="utf-8")),encoding="utf-8",newline="\n")
    return n
if __name__=="__main__":
    f=Path(sys.argv[1]) if len(sys.argv)>1 else None; tmp=f is None
    if tmp: f=fetch()
    R=rows(f); 
    if tmp: f.unlink()
    miss=[e for e,r in R.items() if not r]; O={k:one(R[e],e in YOUNG) for k,e in NAMES.items() if R[e]}; new=max(x["date"] for x in O.values()); out=HERE/"levels.json"
    if len(O)<40: raise SystemExit(f"only {len(O)} reservoirs were found: nothing written. Missing: {miss}")
    if out.exists() and json.loads(out.read_text(encoding="utf-8"))["date"]>new: raise SystemExit("the file is older than what is published: nothing written")
    L=dict(source="Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO), Boletín hidrológico",url=URL,date=new,places=O)
    out.write_text(json.dumps(L,ensure_ascii=False,indent=1),encoding="utf-8",newline="\n"); print(new,len(O),"places;",renew(L),"pages renewed; not found:",miss)
