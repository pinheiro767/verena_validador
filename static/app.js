
const KEY="verenaProV2";
const categories=[...new Set(QUESTION_BANK.map(q=>q.category))];
let state=JSON.parse(localStorage.getItem(KEY)||'{"meta":{},"customQuestions":[],"records":[],"pairRatings":[],"stats":{},"script":[],"findings":[],"audit":[]}');
let selected=null;

function el(id){return document.getElementById(id)} function val(id){return el(id).value}
function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]))}
function now(){return new Date().toLocaleString("pt-BR")}
function audit(action,detail=""){state.audit.unshift({at:now(),action,detail});state.audit=state.audit.slice(0,300)}
function persist(){localStorage.setItem(KEY,JSON.stringify(state));renderAll()}
function fmt(x,percent=false){if(x===null||x===undefined||Number.isNaN(x))return "—"; return percent?(100*x).toFixed(1)+"%":(typeof x==="number"?x.toFixed(4):x)}
function parseMatrix(id){return val(id).split(/\n+/).map(r=>r.trim()).filter(Boolean).map(r=>r.split(";").map(x=>x.trim()).filter(Boolean))}

document.querySelectorAll(".sideNav button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".sideNav button,.tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");el(b.dataset.tab).classList.add("active");if(b.dataset.tab==="graficos")renderCharts()});

function initOptions(){
 el("bankFilter").innerHTML='<option value="">Todas</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join("");
 el("customCategory").innerHTML=categories.map(c=>`<option>${esc(c)}</option>`).join("")+'<option>Outra</option>';
}
function saveMeta(){state.meta={project:val("project"),version:val("version"),model:val("model"),tester:val("tester"),date:val("date")};audit("Identificação atualizada",state.meta.version||"sem versão");persist()}
function selectQuestion(q,origin){selected={...q,origin};el("selectedQuestion").innerHTML=`<b>${esc(q.category)} • ${esc(origin)}</b><br>${esc(q.prompt)}`;document.querySelector('[data-tab="registros"]').click()}
function addCustomQuestion(){
 const prompt=val("customPrompt").trim(); if(!prompt){alert("Escreva a pergunta ou tarefa.");return}
 const q={id:"C"+Date.now(),category:val("customCategory"),title:val("customTitle").trim()||"Pergunta personalizada",prompt};
 state.customQuestions.push(q);audit("Pergunta personalizada criada",q.title);el("customTitle").value="";el("customPrompt").value="";persist()
}
function deleteCustom(id){state.customQuestions=state.customQuestions.filter(q=>q.id!==id);audit("Pergunta personalizada excluída",id);persist()}
function saveExecution(){
 if(!selected){alert("Selecione uma pergunta sugerida ou personalizada primeiro.");return}
 const rec={id:Date.now(),questionId:selected.id||selected.title,category:selected.category,origin:selected.origin,prompt:selected.prompt,result:val("result"),time:val("time")===""?null:Number(val("time")),device:val("device"),session:val("session"),answer:val("answer"),notes:val("notes")};
 state.records.push(rec);audit("Teste registrado",`${rec.category} / ${rec.result}`);["time","device","session","answer","notes"].forEach(i=>el(i).value="");persist()
}
function deleteRecord(id){state.records=state.records.filter(r=>String(r.id)!==String(id));audit("Registro excluído",id);persist()}
function addPairRating(){
 if(!val("itemId")||val("raterA")===""||val("raterB")===""){alert("Preencha item e os dois avaliadores.");return}
 state.pairRatings.push({item:val("itemId"),a:val("raterA"),b:val("raterB"),score:val("score")===""?null:Number(val("score"))});
 audit("Avaliação pareada adicionada",val("itemId"));["itemId","raterA","raterB","score"].forEach(i=>el(i).value="");persist()
}
function deletePair(i){state.pairRatings.splice(i,1);audit("Avaliação pareada excluída",String(i));persist()}
async function calculateStats(){
 const payload={ratings:state.pairRatings,multi_rater_matrix:parseMatrix("multiMatrix"),alpha_matrix:parseMatrix("alphaMatrix").map(r=>r.map(Number)),times:state.records.map(r=>r.time).filter(x=>x!==null),results:state.records.map(r=>r.result)};
 const res=await fetch("/api/stats",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(!res.ok){alert("Falha no cálculo.");return}
 state.stats=await res.json();audit("Estatísticas recalculadas",`${state.records.length} registros`);persist()
}
function buildScript(){
 const obj=val("objective").trim(), n=val("plannedN"), criterion=val("approvalCriterion").trim(), refs=val("references").trim();
 state.script=[
  `<b>Desenho:</b> estudo metodológico de validação científica prévia da Verena, sem participação de pessoas idosas nesta etapa.`,
  `<b>Objetivo:</b> ${esc(obj||"não informado")}`,
  `<b>Unidades de teste planejadas:</b> ${esc(n||"não informado")}.`,
  `<b>Domínios avaliados:</b> funcionalidade, compatibilidade, desempenho, conteúdo científico, segurança, robustez/alucinação, linguagem destinada a 60+, acessibilidade e consistência.`,
  `<b>Seleção das perguntas:</b> banco padronizado de perguntas sugeridas e possibilidade de questões elaboradas pela equipe, sempre registrando a origem.`,
  `<b>Execução:</b> cada teste deve manter a pergunta/tarefa, resposta integral ou evidência, resultado, tempo de resposta quando aplicável, dispositivo/navegador e sessão.`,
  `<b>Critério de aprovação informado pela equipe:</b> ${esc(criterion||"não informado")}`,
  `<b>Concordância:</b> para dois avaliadores, calcular concordância percentual, Kappa de Cohen e Kappa ponderado quando a escala for ordinal. Para três ou mais avaliadores categóricos, considerar Fleiss Kappa e Krippendorff Alpha nominal.`,
  `<b>Precisão:</b> apresentar IC95% para concordância/proporções e IC bootstrap para Kappa quando calculável.`,
  `<b>Consistência interna:</b> Alpha de Cronbach somente quando os itens avaliam a mesma dimensão e a matriz é metodologicamente adequada.`,
  `<b>Referenciais informados pela equipe:</b> ${esc(refs||"não informado")}.`,
  `<b>Regra de integridade:</b> resultados ausentes não são preenchidos; exemplos não se tornam achados; o estudo não permite afirmar validação pela população idosa.`
 ];audit("Roteiro científico gerado","determinístico");persist()
}
function addFinding(){
 const t=val("findingText").trim();if(!t)return;state.findings.push(t);audit("Achado interpretativo adicionado",t.slice(0,80));el("findingText").value="";persist()
}
function deleteFinding(i){state.findings.splice(i,1);audit("Achado removido",String(i));persist()}
function renderBank(){
 const f=val("bankFilter"),s=val("bankSearch").toLowerCase().trim();
 const qs=QUESTION_BANK.filter(q=>(!f||q.category===f)&&(!s||(q.title+" "+q.prompt+" "+q.category).toLowerCase().includes(s)));
 el("questionBank").innerHTML=qs.map((q,i)=>`<article class="qcard"><span class="tag">${esc(q.category)}</span><h3>${esc(q.title)}</h3><p>${esc(q.prompt)}</p><button onclick='selectQuestion(${JSON.stringify(q).replaceAll("'","&#39;")},"Sugerida")'>Usar esta pergunta</button></article>`).join("");
 el("customBank").innerHTML=state.customQuestions.length?state.customQuestions.map(q=>`<article class="qcard"><span class="tag">${esc(q.category)}</span><h3>${esc(q.title)}</h3><p>${esc(q.prompt)}</p><div class="buttonrow"><button onclick='selectQuestion(${JSON.stringify(q).replaceAll("'","&#39;")},"Própria")'>Usar</button><button class="danger" onclick="deleteCustom('${q.id}')">Excluir</button></div></article>`).join(""):"<p>Nenhuma pergunta personalizada criada.</p>";
}

function renderCharts(){
 const byCat={}; categories.concat(state.customQuestions.map(q=>q.category)).forEach(c=>byCat[c]=0); state.records.forEach(r=>byCat[r.category]=(byCat[r.category]||0)+1);
 drawBars("categoryChart",byCat);
 const byRes={Aprovado:0,Parcial:0,Falhou:0,"Não aplicável":0};state.records.forEach(r=>byRes[r.result]=(byRes[r.result]||0)+1);drawBars("resultChart",byRes);
 drawTimeChart();
 drawApprovalChart();
 drawAgreementChart();
 drawKappaChart();
}
function chartBase(canvas,title){
 const c=el(canvas),ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);
 ctx.fillStyle="#091c29";ctx.fillRect(0,0,c.width,c.height);
 ctx.fillStyle="#dff6fb";ctx.font="700 22px system-ui";ctx.fillText(title,24,32);
 ctx.strokeStyle="#23495b";ctx.lineWidth=1;return [c,ctx];
}
function drawApprovalChart(){
 const [c,ctx]=chartBase("approvalCanvas","Aprovação dos testes");
 const counts={Aprovado:0,Parcial:0,Falhou:0};state.records.forEach(r=>{if(r.result in counts)counts[r.result]++});
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 if(!total){ctx.fillStyle="#9fb4c0";ctx.fillText("Sem dados suficientes.",24,75);return}
 const cx=220,cy=225,r=125,inner=74;let start=-Math.PI/2;
 const cols=["#2dd4bf","#f4b942","#f05c67"];Object.entries(counts).forEach(([k,v],i)=>{const ang=2*Math.PI*v/total;ctx.beginPath();ctx.arc(cx,cy,r,start,start+ang);ctx.arc(cx,cy,inner,start+ang,start,true);ctx.closePath();ctx.fillStyle=cols[i];ctx.fill();start+=ang});
 const pct=counts.Aprovado/total*100;ctx.fillStyle="#fff";ctx.font="800 38px system-ui";ctx.fillText(pct.toFixed(1)+"%",155,225);ctx.font="16px system-ui";ctx.fillStyle="#9fb4c0";ctx.fillText("aprovados",173,252);
 let y=110;Object.entries(counts).forEach(([k,v],i)=>{ctx.fillStyle=cols[i];ctx.fillRect(410,y-12,16,16);ctx.fillStyle="#dff6fb";ctx.font="16px system-ui";ctx.fillText(`${k}: ${v}`,438,y);y+=38});
}
function drawAgreementChart(){
 const [c,ctx]=chartBase("agreementCanvas","Concordância entre avaliadores");
 const vals=[
  ["Concordância",state.stats.concordancia_percentual],
  ["Kappa Cohen",state.stats.kappa_cohen],
  ["Kappa ponderado",state.stats.kappa_ponderado_quadratico],
  ["Fleiss Kappa",state.stats.fleiss_kappa],
  ["Krippendorff α",state.stats.krippendorff_alpha_nominal]
 ].filter(x=>x[1]!==null&&x[1]!==undefined);
 if(!vals.length){ctx.fillStyle="#9fb4c0";ctx.fillText("Calcule as estatísticas para gerar este gráfico.",24,75);return}
 const left=190,top=70,w=450,barH=38,gap=18;
 vals.forEach(([name,v],i)=>{const y=top+i*(barH+gap);ctx.fillStyle="#173546";ctx.fillRect(left,y,w,barH);ctx.fillStyle="#2dd4bf";ctx.fillRect(left,y,w*Math.max(0,Math.min(1,v)),barH);ctx.fillStyle="#dff6fb";ctx.font="15px system-ui";ctx.fillText(name,24,y+25);ctx.fillText((v*100).toFixed(1)+"%",left+w+12,y+25)});
}
function drawTimeChart(){
 const [c,ctx]=chartBase("timeCanvas","Tempo de resposta por execução");
 const vals=state.records.filter(r=>r.time!==null).map(r=>r.time);
 if(!vals.length){ctx.fillStyle="#9fb4c0";ctx.fillText("Sem tempos registrados.",24,75);return}
 const left=55,top=60,w=c.width-95,h=c.height-100,max=Math.max(...vals,1);
 ctx.strokeStyle="#365468";ctx.strokeRect(left,top,w,h);ctx.strokeStyle="#32c6d8";ctx.lineWidth=3;ctx.beginPath();
 vals.forEach((v,i)=>{const x=left+(i/(Math.max(vals.length-1,1)))*w;const y=top+h-(v/max)*h;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
 ctx.stroke();ctx.fillStyle="#dff6fb";ctx.font="14px system-ui";ctx.fillText(`n=${vals.length} | média=${(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2)} s`,left,top+h+28);
}
function drawKappaChart(){
 const [c,ctx]=chartBase("kappaCanvas","Resumo dos coeficientes de concordância");
 const vals=[
 ["Kappa Cohen",state.stats.kappa_cohen],
 ["Kappa ponderado",state.stats.kappa_ponderado_quadratico],
 ["Fleiss Kappa",state.stats.fleiss_kappa],
 ["Krippendorff Alpha",state.stats.krippendorff_alpha_nominal],
 ["Alpha de Cronbach",state.stats.alpha_cronbach]
 ].filter(x=>x[1]!==null&&x[1]!==undefined);
 if(!vals.length){ctx.fillStyle="#9fb4c0";ctx.fillText("Sem coeficientes calculados.",24,75);return}
 const left=80,baseY=350,barW=110,gap=70,maxH=240;ctx.strokeStyle="#365468";ctx.beginPath();ctx.moveTo(55,baseY);ctx.lineTo(c.width-40,baseY);ctx.stroke();
 vals.forEach(([name,v],i)=>{const x=left+i*(barW+gap);const vv=Math.max(-1,Math.min(1,v));const h=Math.abs(vv)*maxH;ctx.fillStyle=vv>=0?"#2dd4bf":"#f05c67";ctx.fillRect(x,baseY-h,barW,h);ctx.fillStyle="#dff6fb";ctx.font="14px system-ui";ctx.fillText(v.toFixed(2),x+32,baseY-h-10);ctx.save();ctx.translate(x+barW/2,baseY+22);ctx.rotate(-0.35);ctx.fillStyle="#9fb4c0";ctx.fillText(name,-45,0);ctx.restore()});
}
function drawBars(id,obj){const max=Math.max(...Object.values(obj),1);el(id).innerHTML=Object.entries(obj).map(([k,v])=>`<div class="barrow"><span>${esc(k)}</span><div class="bartrack"><div class="barfill" style="width:${100*v/max}%"></div></div><b>${v}</b></div>`).join("")}
function exportCSV(){
 const h=["id","categoria","origem","pergunta_tarefa","resultado","tempo_s","dispositivo","sessao","resposta_evidencia","observacoes"];
 const rows=state.records.map(r=>[r.id,r.category,r.origin,r.prompt,r.result,r.time??"",r.device,r.session,r.answer,r.notes]);
 const csv=[h,...rows].map(row=>row.map(x=>`"${String(x??"").replaceAll('"','""')}"`).join(",")).join("\n");
 download(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),"VERENA_registros.csv")
}
function exportJSON(){download(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),"VERENA_projeto_completo.json")}
function download(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function generatePDF(){
 saveMeta(); if(!state.script.length)buildScript();
 const res=await fetch("/api/pdf",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({meta:state.meta,records:state.records,stats:state.stats,scientific_script:state.script.map(x=>x.replace(/<[^>]*>/g,"")),findings:state.findings})});
 if(!res.ok){alert("Falha ao gerar PDF.");return}download(await res.blob(),"VERENA_relatorio_validacao_previa.pdf");audit("PDF gerado","");persist()
}
function clearAll(){if(confirm("Apagar permanentemente todos os dados locais deste projeto?")){state={meta:{},customQuestions:[],records:[],pairRatings:[],stats:{},script:[],findings:[],audit:[]};localStorage.removeItem(KEY);selected=null;renderAll()}}
el("bankFilter").addEventListener("change",renderBank);el("bankSearch").addEventListener("input",renderBank);
el("csvImport").addEventListener("change",async e=>{
 const file=e.target.files[0];if(!file)return;const text=await file.text();const lines=text.split(/\r?\n/).filter(Boolean);if(lines.length<2)return;
 const parse=line=>{const out=[];let s="",q=false;for(let i=0;i<line.length;i++){const ch=line[i];if(ch=='"'){if(q&&line[i+1]=='"'){s+='"';i++}else q=!q}else if(ch==","&&!q){out.push(s);s=""}else s+=ch}out.push(s);return out};
 const head=parse(lines[0]);const ix=n=>head.indexOf(n);let added=0;
 lines.slice(1).forEach(line=>{const a=parse(line);if(a.length<head.length)return;state.records.push({id:Number(a[ix("id")])||Date.now()+Math.random(),category:a[ix("categoria")]||"",origin:a[ix("origem")]||"Importado",prompt:a[ix("pergunta_tarefa")]||"",result:a[ix("resultado")]||"",time:a[ix("tempo_s")]?Number(a[ix("tempo_s")]):null,device:a[ix("dispositivo")]||"",session:a[ix("sessao")]||"",answer:a[ix("resposta_evidencia")]||"",notes:a[ix("observacoes")]||""});added++});
 audit("CSV importado",`${added} registros`);persist();e.target.value=""
});
function renderAll(){

 const totalQuestions=QUESTION_BANK.length+state.customQuestions.length;
 el("kpiQuestions").textContent=totalQuestions;
 el("kpiTests").textContent=state.records.length;
 el("kpiRaters").textContent=state.pairRatings.length;
 const approved=state.records.filter(r=>r.result==="Aprovado").length;
 const tested=state.records.filter(r=>["Aprovado","Parcial","Falhou"].includes(r.result)).length;
 el("kpiApproval").textContent=tested?((approved/tested)*100).toFixed(1)+"%":"—";
 const m=state.meta||{};["project","version","model","tester","date"].forEach(id=>{if(m[id]!==undefined&&document.activeElement!==el(id))el(id).value=m[id]||""});
 el("summary").textContent=`${state.records.length} testes • ${state.pairRatings.length} pares de avaliação • ${state.customQuestions.length} perguntas próprias`;
 renderBank();
 el("recordsTable").querySelector("tbody").innerHTML=state.records.map(r=>`<tr><td>${esc(r.id)}</td><td>${esc(r.category)}</td><td>${esc(r.origin)}</td><td>${esc(r.prompt)}</td><td>${esc(r.result)}</td><td>${r.time??""}</td><td>${esc(r.session)}</td><td><button class="danger" onclick="deleteRecord('${r.id}')">Excluir</button></td></tr>`).join("");
 el("pairTable").querySelector("tbody").innerHTML=state.pairRatings.map((r,i)=>`<tr><td>${esc(r.item)}</td><td>${esc(r.a)}</td><td>${esc(r.b)}</td><td>${r.score??""}</td><td><button class="danger" onclick="deletePair(${i})">Excluir</button></td></tr>`).join("");
 const percentKeys=new Set(["concordancia_percentual","concordancia_IC95_inf","concordancia_IC95_sup","proporcao_aprovados","aprovados_IC95_Wilson_inf","aprovados_IC95_Wilson_sup"]);
 el("statsBox").innerHTML=Object.entries(state.stats||{}).map(([k,v])=>`<div class="metric"><span>${esc(k.replaceAll("_"," "))}</span><b>${fmt(v,percentKeys.has(k))}</b></div>`).join("");
 el("scriptBox").innerHTML=state.script.length?state.script.map(p=>`<p>${p}</p>`).join(""):"<p>Roteiro ainda não gerado.</p>";
 el("findingsBox").innerHTML=state.findings.map((f,i)=>`<p>${esc(f)} <button class="danger" onclick="deleteFinding(${i})">Excluir</button></p>`).join("");
 el("auditTable").querySelector("tbody").innerHTML=state.audit.map(a=>`<tr><td>${esc(a.at)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join("");
}
if("serviceWorker"in navigator)navigator.serviceWorker.register("/static/sw.js");
let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;el("installBtn").style.display="inline-flex"});
el("installBtn").onclick=async()=>{
 if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null}
 else{alert("Se o botão nativo de instalação não aparecer, abra o menu do navegador e escolha “Instalar app” ou “Adicionar à tela inicial”. No iPhone/iPad, use Compartilhar → Adicionar à Tela de Início.");}
};
initOptions();if(!state.meta.date)state.meta.date=new Date().toISOString().slice(0,10);renderAll();
