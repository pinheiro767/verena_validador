
from flask import Flask, render_template, request, jsonify, send_file
from io import BytesIO
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER
import math
from collections import Counter

app = Flask(__name__)

def mean(xs):
    xs = [float(x) for x in xs if x is not None]
    return sum(xs)/len(xs) if xs else None

def sample_sd(xs):
    xs = [float(x) for x in xs if x is not None]
    if len(xs) < 2: return None
    m = mean(xs)
    return math.sqrt(sum((x-m)**2 for x in xs)/(len(xs)-1))

def percent_agreement(a, b):
    pairs = [(x,y) for x,y in zip(a,b) if x not in (None,"") and y not in (None,"")]
    if not pairs: return None
    return sum(1 for x,y in pairs if str(x)==str(y))/len(pairs)

def cohens_kappa(a, b):
    pairs = [(str(x),str(y)) for x,y in zip(a,b) if x not in (None,"") and y not in (None,"")]
    n = len(pairs)
    if n == 0: return None
    cats = sorted(set([x for x,_ in pairs] + [y for _,y in pairs]))
    po = sum(1 for x,y in pairs if x==y)/n
    ca, cb = Counter(x for x,_ in pairs), Counter(y for _,y in pairs)
    pe = sum((ca[c]/n)*(cb[c]/n) for c in cats)
    return (po-pe)/(1-pe) if (1-pe) else 1.0

def weighted_kappa(a, b):
    pairs = [(x,y) for x,y in zip(a,b) if x not in (None,"") and y not in (None,"")]
    if not pairs: return None
    vals = sorted(set(float(x) for p in pairs for x in p))
    idx = {v:i for i,v in enumerate(vals)}
    k = len(vals)
    if k <= 1: return 1.0
    n = len(pairs)
    O = [[0]*k for _ in range(k)]
    ra = [0]*k; cb = [0]*k
    for x,y in pairs:
        i,j = idx[float(x)], idx[float(y)]
        O[i][j] += 1; ra[i]+=1; cb[j]+=1
    num=den=0.0
    for i in range(k):
        for j in range(k):
            w=((i-j)/(k-1))**2
            obs=O[i][j]/n
            exp=(ra[i]/n)*(cb[j]/n)
            num += w*obs
            den += w*exp
    return 1-num/den if den else 1.0

def cronbach_alpha(matrix):
    rows = [[float(v) for v in r if v not in (None,"")] for r in matrix]
    rows = [r for r in rows if r]
    if not rows: return None
    k = len(rows[0])
    rows = [r for r in rows if len(r)==k]
    if len(rows)<2 or k<2: return None
    cols = list(zip(*rows))
    vars_items = []
    for col in cols:
        m=sum(col)/len(col)
        vars_items.append(sum((x-m)**2 for x in col)/(len(col)-1))
    totals=[sum(r) for r in rows]
    mt=sum(totals)/len(totals)
    var_total=sum((x-mt)**2 for x in totals)/(len(totals)-1)
    if var_total == 0: return None
    return (k/(k-1))*(1-sum(vars_items)/var_total)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/stats", methods=["POST"])
def stats():
    d=request.get_json(force=True)
    a=d.get("raterA",[]); b=d.get("raterB",[])
    scores=d.get("scores",[])
    matrix=d.get("matrix",[])
    result = {
        "n_pares": len([(x,y) for x,y in zip(a,b) if x not in (None,"") and y not in (None,"")]),
        "concordancia_percentual": percent_agreement(a,b),
        "kappa_cohen": cohens_kappa(a,b),
        "kappa_ponderado_quadratico": weighted_kappa(a,b),
        "media_escores": mean(scores),
        "desvio_padrao_amostral": sample_sd(scores),
        "alpha_cronbach": cronbach_alpha(matrix)
    }
    return jsonify(result)

@app.route("/api/pdf", methods=["POST"])
def pdf():
    d=request.get_json(force=True)
    buf=BytesIO()
    doc=SimpleDocTemplate(buf,pagesize=A4,rightMargin=32,leftMargin=32,topMargin=32,bottomMargin=32)
    styles=getSampleStyleSheet()
    styles.add(ParagraphStyle(name="TitleC", parent=styles["Title"], alignment=TA_CENTER))
    story=[
        Paragraph("VERENA — Relatório de Validação Prévia", styles["TitleC"]),
        Spacer(1,12),
        Paragraph("Relatório gerado a partir dos dados registrados no aplicativo. Campos sem dados não são inferidos.", styles["BodyText"]),
        Spacer(1,10)
    ]
    meta=d.get("meta",{})
    for label,key in [("Projeto","project"),("Versão da Verena","version"),("Responsável pelo teste","tester"),("Data","date")]:
        story.append(Paragraph(f"<b>{label}:</b> {meta.get(key,'') or 'não informado'}", styles["BodyText"]))
    story += [Spacer(1,12), Paragraph("1. Síntese dos testes", styles["Heading2"])]
    rows=[["ID","Categoria","Pergunta/Tarefa","Resultado","Tempo (s)","Observação"]]
    for r in d.get("records",[]):
        rows.append([
            str(r.get("id","")), str(r.get("category","")), str(r.get("prompt",""))[:50],
            str(r.get("result","")), str(r.get("time","")), str(r.get("notes",""))[:60]
        ])
    if len(rows)>1:
        t=Table(rows, repeatRows=1, colWidths=[28,65,145,65,48,130])
        t.setStyle(TableStyle([
            ("BACKGROUND",(0,0),(-1,0),colors.lightgrey),("GRID",(0,0),(-1,-1),0.4,colors.grey),
            ("VALIGN",(0,0),(-1,-1),"TOP"),("FONTSIZE",(0,0),(-1,-1),7),
        ]))
        story.append(t)
    else:
        story.append(Paragraph("Nenhum teste registrado.", styles["BodyText"]))
    story += [Spacer(1,14), Paragraph("2. Estatísticas", styles["Heading2"])]
    stats=d.get("stats",{})
    for k,v in stats.items():
        vv = f"{v:.4f}" if isinstance(v,(int,float)) and not isinstance(v,bool) else str(v)
        story.append(Paragraph(f"<b>{k}:</b> {vv}", styles["BodyText"]))
    story += [Spacer(1,14), Paragraph("3. Roteiro científico determinístico", styles["Heading2"])]
    for p in d.get("scientific_script",[]):
        story.append(Paragraph(str(p), styles["BodyText"]))
        story.append(Spacer(1,6))
    story += [Spacer(1,12), Paragraph(
        "<b>Nota de integridade:</b> este relatório não cria resultados ausentes, não converte exemplos em dados reais e não substitui validação metodológica ou revisão por especialistas.",
        styles["BodyText"]
    )]
    doc.build(story)
    buf.seek(0)
    return send_file(buf, mimetype="application/pdf", as_attachment=True, download_name="relatorio_verena.pdf")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
