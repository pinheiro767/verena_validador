
# VERENA PRO — Validador Científico PWA

Versão fortalecida para a fase de **validação prévia sem idosos**.

## Novidades principais
- Banco de perguntas sugeridas por domínio.
- Campo para criar perguntas próprias.
- Registro da origem: sugerida, própria ou importada.
- Registro de resposta/evidência, tempo, dispositivo e sessão.
- Importação e exportação CSV.
- Exportação JSON integral do projeto.
- PDF científico determinístico.
- Gráficos automáticos.
- Trilha de auditoria.
- Kappa de Cohen.
- Kappa ponderado quadrático.
- IC95% bootstrap para Kappa.
- Concordância percentual + IC95% de Wilson.
- Fleiss Kappa para múltiplos avaliadores.
- Krippendorff Alpha nominal.
- Alpha de Cronbach.
- Média, mediana e DP do tempo de resposta.
- Proporção de testes aprovados + IC95% de Wilson.
- Roteiro científico sem geração inventiva.

## Regra anti-alucinação
O relatório NÃO usa um modelo generativo para completar achados. Ele reproduz apenas:
1. dados registrados;
2. estatísticas calculadas;
3. roteiro baseado em campos preenchidos;
4. achados interpretativos escritos pela própria equipe.

A própria Verena, caso use um modelo generativo, ainda precisa ser testada contra respostas falsas, termos fictícios, premissas erradas e solicitações de risco.

## Executar
```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/macOS
# source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
Abrir `http://127.0.0.1:5000`.

## Render
O arquivo `render.yaml` já está incluído. Também é possível configurar:
- Build: `pip install -r requirements.txt`
- Start: `gunicorn app:app`

## Observação metodológica
Nenhuma estatística deve ser usada apenas porque está disponível:
- Kappa de Cohen: 2 avaliadores categóricos.
- Kappa ponderado: 2 avaliadores e categorias ordinais.
- Fleiss Kappa: múltiplos avaliadores categóricos.
- Krippendorff Alpha nominal: múltiplos avaliadores, inclusive com ausências.
- Alpha de Cronbach: consistência interna de itens de uma mesma dimensão.


## Versão 3
- Layout profissional em dashboard escuro.
- Ícones PWA 192x192, 512x512 e Apple Touch Icon.
- Botão de instalação persistente com orientação manual quando o navegador não dispara o evento nativo.
- Gráficos automáticos: aprovação, concordância, desempenho por categoria, distribuição de resultados, tempos de resposta e coeficientes de concordância.
- Tela explicativa dizendo para que serve cada estatística.
