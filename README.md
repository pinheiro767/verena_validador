
# VERENA — Validador Científico PWA

Aplicativo para **validação prévia** da Verena antes de eventual teste com pessoas idosas.

## O que já faz
- PWA responsivo (celular, tablet e computador)
- Registro estruturado de testes
- Checklist-base: funcional, compatibilidade, desempenho, conteúdo, segurança, alucinação/robustez, linguagem 60+ e acessibilidade
- Banco local no navegador (localStorage)
- Avaliação pareada por dois especialistas
- Concordância percentual
- Kappa de Cohen
- Kappa ponderado quadrático para escala ordinal
- Média e desvio-padrão amostral de escores
- Alpha de Cronbach para matriz adequada
- Exportação CSV e JSON
- PDF científico gerado pelo Flask/ReportLab
- Roteiro científico determinístico: não inventa resultados ausentes
- Estrutura pronta para Render

## Por que “não alucina” no relatório
O módulo de relatório **não usa IA generativa para criar resultados**. Ele apenas transforma em texto os campos e números realmente registrados. Se um campo estiver vazio, permanece “não informado”.

Isso não impede que a própria Verena, caso use um modelo generativo externo, produza respostas incorretas. Por isso o app inclui testes específicos de premissas falsas, termos fictícios, segurança e consistência.

## Estatística
Use cada medida conforme o desenho:
- Concordância percentual: complemento obrigatório da interpretação de concordância.
- Kappa de Cohen: dois avaliadores, categorias.
- Kappa ponderado: dois avaliadores, categorias ordinais.
- Alpha de Cronbach: consistência interna de itens que pretendem medir a mesma dimensão; não é estatística de concordância entre avaliadores.
- Média/DP: para escores em que essas medidas façam sentido.

Para mais de dois avaliadores, recomenda-se acrescentar Fleiss Kappa ou Krippendorff Alpha em versão futura, conforme escala e desenho.

## Executar localmente
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
python app.py
```
Abra: http://127.0.0.1:5000

## Publicar no Render
1. Suba a pasta para um repositório Git.
2. Crie um Web Service no Render.
3. Build: `pip install -r requirements.txt`
4. Start: `gunicorn app:app`
5. Ou use `render.yaml`.

## Próximos aprimoramentos recomendados
- Fleiss Kappa (>2 avaliadores)
- Krippendorff Alpha
- IC 95% por bootstrap
- gráficos de distribuição e concordância
- importação de CSV
- auditoria de versão/prompt/modelo da Verena
- hash dos registros e trilha de auditoria
- autenticação para equipes
