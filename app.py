
from flask import Flask, render_template, request, jsonify, send_file
from io import BytesIO, StringIO
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from collections import Counter, defaultdict
import math, random, statistics, csv, json

app = Flask(__name__)

def clean_pairs(a,b):
    return [(x,y) for x,y in zip(a,b) if x not in (None,"") and y not in (None,"")]

def mean(xs):
    vals=[float(x) for x in xs if x not in (None,"")]
    return sum(vals)/len(vals) if vals else None

def sample_sd(xs):
    vals=[float(x) for x in xs if x not in (None,"")]
    if len(vals)<2: return None
    m=sum(vals)/len(vals)
    return math.sqrt(sum((x-m)**2 for x in vals)/(len(vals)-1))

def median(xs):
    vals=sorted(float(x) for x in xs if x not in (None,""))
    if not vals: return None
    n=len(vals)
    return vals[n//2] if n%2 else (vals[n//2-1]+vals[n//2])/2

def percent_agreement(a,b):
    pairs=clean_pairs(a,b)
    if not pairs: return None
    return sum(str(x)==str(y) for x,y in pairs)/len(pairs)

def cohens_kappa(a,b):
    pairs=[(str(x),str(y)) for x,y in clean_pairs(a,b)]
    n=len(pairs)
    if not n: return None
    cats=sorted(set([x for x,_ in pairs]+[y for _,y in pairs]))
    po=sum(x==y for x,y in pairs)/n
    ca=Counter(x for x,_ in pairs); cb=Counter(y for _,y in pairs)
    pe=sum((ca[c]/n)*(cb[c]/n) for c in cats)
    return (po-pe)/(1-pe) if 1-pe else 1.0

def weighted_kappa(a,b):
    pairs=clean_pairs(a,b)
    if not pairs: return None
    vals=sorted(set(float(x) for p in pairs for x in p))
    if len(vals)<=1: return 1.0
    idx={v:i for i,v in enumerate(vals)}
    k=len(vals); n=len(pairs)
    O=[[0]*k for _ in range(k)]
    ra=[0]*k; cb=[0]*k
    for x,y in pairs:
        i,j=idx[float(x)],idx[float(y)]
        O[i][j]+=1; ra[i]+=1; cb[j]+=1
    num=den=0.0
    for i in range(k):
        for j in range(k):
            w=((i-j)/(k-1))**2
            num += w*(O[i][j]/n)
            den += w*((ra[i]/n)*(cb[j]/n))
    return 1-num/den if den else 1.0

def cronbach_alpha(matrix):
    rows=[]
    for r in matrix:
        vals=[float(v) for v in r if v not in (None,"")]
        if vals: rows.append(vals)
    if not rows: return None
    k=len(rows[0])
    rows=[r for r in rows if len(r)==k]
    if len(rows)<2 or k<2: return None
    cols=list(zip(*rows))
    var_items=[]
    for col in cols:
        if len(col)<2: return None
        m=sum(col)/len(col)
        var_items.append(sum((x-m)**2 for x in col)/(len(col)-1))
    totals=[sum(r) for r in rows]
    mt=sum(totals)/len(totals)
    var_total=sum((x-mt)**2 for x in totals)/(len(totals)-1)
    if var_total==0: return None
    return (k/(k-1))*(1-sum(var_items)/var_total)

def fleiss_kappa(ratings_matrix):
    # rows: items, columns: raters, all ratings categorical; missing allowed but item needs >=2 ratings
    rows=[[str(v) for v in row if v not in (None,"")] for row in ratings_matrix]
    rows=[r for r in rows if len(r)>=2]
    if not rows: return None
    cats=sorted(set(v for r in rows for v in r))
    cat_index={c:i for i,c in enumerate(cats)}
    total_ratings=sum(len(r) for r in rows)
    p=[0.0]*len(cats)
    P=[]
    for r in rows:
        counts=[0]*len(cats)
        for v in r:
            counts[cat_index[v]]+=1
            p[cat_index[v]]+=1
        n=len(r)
        P.append((sum(c*c for c in counts)-n)/(n*(n-1)))
    p=[x/total_ratings for x in p]
    Pbar=sum(P)/len(P)
    Pe=sum(x*x for x in p)
    return (Pbar-Pe)/(1-Pe) if 1-Pe else 1.0

def krippendorff_alpha_nominal(matrix):
    # matrix rows = units, columns = raters; missing allowed
    units=[[str(v) for v in row if v not in (None,"")] for row in matrix]
    units=[u for u in units if len(u)>=2]
    if not units: return None
    cats=sorted(set(v for u in units for v in u))
    total=Counter(v for u in units for v in u)
    N=sum(total.values())
    if N<=1: return None
    # observed disagreement: pairwise unequal proportions within units weighted by pairs
    do_num=do_den=0.0
    for u in units:
        n=len(u)
        cnt=Counter(u)
        disagree=n*n-sum(c*c for c in cnt.values())
        do_num += disagree
        do_den += n*(n-1)
    Do=do_num/do_den if do_den else 0
    de_num=N*N-sum(c*c for c in total.values())
    De=de_num/(N*(N-1)) if N>1 else 0
    return 1-Do/De if De else 1.0

def bootstrap_ci(func, a, b, reps=1000, seed=12345):
    pairs=clean_pairs(a,b)
    n=len(pairs)
    if n<2: return (None,None)
    rng=random.Random(seed)
    vals=[]
    for _ in range(reps):
        sample=[pairs[rng.randrange(n)] for __ in range(n)]
        aa=[x for x,_ in sample]; bb=[y for _,y in sample]
        try:
            val=func(aa,bb)
            if val is not None and math.isfinite(val): vals.append(val)
        except Exception:
            pass
    if len(vals)<20: return (None,None)
    vals.sort()
    lo=vals[int(.025*(len(vals)-1))]
    hi=vals[int(.975*(len(vals)-1))]
    return lo,hi

def wilson_ci(success,n,z=1.959963984540054):
    if not n: return (None,None)
    p=success/n
    den=1+z*z/n
    center=(p+z*z/(2*n))/den
    half=z*math.sqrt((p*(1-p)+z*z/(4*n))/n)/den
    return max(0,center-half), min(1,center+half)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/stats", methods=["POST"])
def stats():
    d=request.get_json(force=True)
    ratings=d.get("ratings",[])
    # Pairwise A/B
    a=[r.get("a") for r in ratings if "a" in r]
    b=[r.get("b") for r in ratings if "b" in r]
    scores=[r.get("score") for r in ratings if r.get("score") not in (None,"")]
    pair_n=len(clean_pairs(a,b))
    agree=sum(str(x)==str(y) for x,y in clean_pairs(a,b))
    kap=cohens_kappa(a,b); wkap=weighted_kappa(a,b)
    k_lo,k_hi=bootstrap_ci(cohens_kappa,a,b)
    wk_lo,wk_hi=bootstrap_ci(weighted_kappa,a,b)
    # multi-rater rows provided separately
    multi=d.get("multi_rater_matrix",[])
    alpha_matrix=d.get("alpha_matrix",[])
    times=d.get("times",[])
    results=d.get("results",[])
    passed=sum(1 for x in results if x=="Aprovado")
    tested=sum(1 for x in results if x in ("Aprovado","Parcial","Falhou"))
    p_lo,p_hi=wilson_ci(passed,tested)
    return jsonify({
        "n_pares_avaliadores": pair_n,
        "concordancia_percentual": percent_agreement(a,b),
        "concordancia_IC95_inf": wilson_ci(agree,pair_n)[0],
        "concordancia_IC95_sup": wilson_ci(agree,pair_n)[1],
        "kappa_cohen": kap,
        "kappa_cohen_bootstrap_IC95_inf": k_lo,
        "kappa_cohen_bootstrap_IC95_sup": k_hi,
        "kappa_ponderado_quadratico": wkap,
        "kappa_ponderado_bootstrap_IC95_inf": wk_lo,
        "kappa_ponderado_bootstrap_IC95_sup": wk_hi,
        "fleiss_kappa": fleiss_kappa(multi),
        "krippendorff_alpha_nominal": krippendorff_alpha_nominal(multi),
        "alpha_cronbach": cronbach_alpha(alpha_matrix),
        "tempo_medio_s": mean(times),
        "tempo_mediano_s": median(times),
        "tempo_dp_amostral_s": sample_sd(times),
        "n_testes_com_resultado": tested,
        "proporcao_aprovados": passed/tested if tested else None,
        "aprovados_IC95_Wilson_inf": p_lo,
        "aprovados_IC95_Wilson_sup": p_hi
    })

@app.route("/api/pdf", methods=["POST"])
def pdf():
    d=request.get_json(force=True)
    buf=BytesIO()
    doc=SimpleDocTemplate(buf,pagesize=A4,rightMargin=30,leftMargin=30,topMargin=28,bottomMargin=28)
    styles=getSampleStyleSheet()
    styles.add(ParagraphStyle(name="TitleCenter",parent=styles["Title"],alignment=TA_CENTER))
    styles.add(ParagraphStyle(name="Small",parent=styles["BodyText"],fontSize=8,leading=10))
    story=[
        Paragraph("VERENA — Relatório de Validação Científica Prévia",styles["TitleCenter"]),
        Spacer(1,10),
        Paragraph("Documento determinístico: nenhum resultado ausente é criado ou inferido.",styles["BodyText"]),
        Spacer(1,10)
    ]
    meta=d.get("meta",{})
    for label,key in [("Projeto","project"),("Versão","version"),("Responsável","tester"),("Data","date"),("Modelo/API avaliado","model")]:
        story.append(Paragraph(f"<b>{label}:</b> {meta.get(key) or 'não informado'}",styles["BodyText"]))
    story += [Spacer(1,10),Paragraph("1. Métodos / roteiro científico",styles["Heading2"])]
    for p in d.get("scientific_script",[]):
        story.append(Paragraph(str(p),styles["BodyText"])); story.append(Spacer(1,4))
    story += [Spacer(1,8),Paragraph("2. Perguntas e testes executados",styles["Heading2"])]
    rows=[["ID","Categoria","Origem","Pergunta/Tarefa","Resultado","Tempo(s)"]]
    for r in d.get("records",[]):
        rows.append([str(r.get("id","")),str(r.get("category","")),str(r.get("origin","")),
                     str(r.get("prompt",""))[:58],str(r.get("result","")),str(r.get("time",""))])
    if len(rows)>1:
        t=Table(rows,repeatRows=1,colWidths=[34,72,48,190,58,48])
        t.setStyle(TableStyle([
            ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#dfe8ee")),
            ("GRID",(0,0),(-1,-1),.35,colors.grey),("VALIGN",(0,0),(-1,-1),"TOP"),
            ("FONTSIZE",(0,0),(-1,-1),7)
        ])); story.append(t)
    else:
        story.append(Paragraph("Nenhum teste registrado.",styles["BodyText"]))
    story += [Spacer(1,10),Paragraph("3. Estatísticas",styles["Heading2"])]
    labels={
        "concordancia_percentual":"Concordância percentual",
        "kappa_cohen":"Kappa de Cohen",
        "kappa_ponderado_quadratico":"Kappa ponderado quadrático",
        "fleiss_kappa":"Fleiss Kappa",
        "krippendorff_alpha_nominal":"Krippendorff Alpha nominal",
        "alpha_cronbach":"Alpha de Cronbach",
        "tempo_medio_s":"Tempo médio (s)",
        "tempo_mediano_s":"Tempo mediano (s)",
        "tempo_dp_amostral_s":"DP amostral do tempo (s)",
        "proporcao_aprovados":"Proporção de testes aprovados"
    }
    stats=d.get("stats",{})
    for key,label in labels.items():
        val=stats.get(key)
        txt="não calculado" if val is None else f"{val:.4f}"
        story.append(Paragraph(f"<b>{label}:</b> {txt}",styles["BodyText"]))
    story += [Spacer(1,8),Paragraph("4. Achados registrados",styles["Heading2"])]
    findings=d.get("findings",[])
    if findings:
        for f in findings:
            story.append(Paragraph("• "+str(f),styles["BodyText"]))
    else:
        story.append(Paragraph("Nenhum achado interpretativo foi registrado pela equipe.",styles["BodyText"]))
    story += [Spacer(1,10),Paragraph("5. Integridade e limitações",styles["Heading2"]),
              Paragraph("O relatório não substitui validação metodológica, análise por especialistas ou eventual estudo futuro com o público-alvo. A ferramenta não deve ser descrita como validada por pessoas idosas nesta fase.",styles["BodyText"])]
    doc.build(story); buf.seek(0)
    return send_file(buf,mimetype="application/pdf",as_attachment=True,download_name="VERENA_relatorio_validacao_previa.pdf")

if __name__=="__main__":
    app.run(host="0.0.0.0",port=5000,debug=True)
