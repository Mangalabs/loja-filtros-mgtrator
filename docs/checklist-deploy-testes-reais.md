# Checklist de Deploy e Testes Reais

Ultima revisao: 2026-07-17.

Objetivo: preparar o sistema para deploy, importacao inicial de estoque via CSV/script e uso real assistido.

## Validacao local executada

- `backend npm run typecheck`: passou.
- `backend npm run build`: passou.
- `backend npm run check:production`: passou.
- `backend npm run db:migrate`: passou apos subir o Postgres local.
- `backend npm test`: passou com 80 testes.
- `frontend npm run typecheck`: passou.
- `frontend npm run build`: passou.

Observacao: a primeira tentativa de testes backend falhou porque o Postgres local nao estava ativo. Apos `docker compose up -d postgres`, migrations e testes passaram.

## Antes do deploy

1. Rodar migrations no banco de producao antes de subir o backend novo.
2. Confirmar backup do banco atual de producao antes da importacao de estoque.
3. Conferir variaveis do backend em producao:
   - `NODE_ENV=production`;
   - `DATABASE_URL` com senha forte e banco correto;
   - `JWT_SECRET` forte, sem placeholder;
   - `CORS_ORIGIN` apontando para o frontend publicado;
   - `AUTH_COOKIE_SECURE=true` quando estiver usando HTTPS;
   - `AUTH_COOKIE_SAME_SITE` coerente com o dominio do frontend/backend;
   - `PUPPETEER_EXECUTABLE_PATH` apontando para Chromium/Chrome existente;
   - `PUPPETEER_NO_SANDBOX=true` quando necessario no container;
   - `FISCAL_PROVIDER=focus`;
   - `FISCAL_ENVIRONMENT=production` somente quando a emissao real for liberada;
   - `FOCUS_NFE_PRODUCTION_TOKEN` preenchido como fallback, quando aplicavel;
   - `FOCUS_NFE_PRODUCTION_TOKEN_12345678000190` preenchido para cada CNPJ cadastrado na Focus, usando somente os numeros do CNPJ no nome da variavel;
   - `FOCUS_NFE_COMPANY_CNPJ` preenchido como fallback fiscal, sem substituir o CNPJ da filial ativa.
4. Conferir no sistema a tela de configuracao fiscal:
   - provedor Focus;
   - ambiente Producao;
   - CNPJ da filial ativa;
   - producao liberada somente com confirmacao `EMITIR EM PRODUCAO`.
5. Confirmar que cada CNPJ emissor da filial existe no painel Focus e possui token proprio, quando a Focus fornecer tokens por empresa.
6. Confirmar que o plano pago da Focus esta ativo antes da primeira emissao real.
7. Confirmar serie/proximo numero da NF-e no painel Focus antes da primeira nota real de cada CNPJ.
8. Confirmar que as notas de teste em homologacao nao serao confundidas com producao.

## Anexos de contratos e recebimentos — 2026-12-30

- A migration `20261230110000_expand_service_contract_attachments.cjs` permite varios PDFs por contrato e eleva o limite para 50 MB por arquivo, sem apagar anexos existentes.
- Coordenar a migration com a troca do backend: a versao antiga usa uma restricao de unicidade que sera removida. Suspender uploads durante essa janela, executar `npm run db:migrate` com a nova versao e iniciar o backend atualizado antes de liberar o frontend novo.
- Conferir o limite do proxy da VPS. Em Nginx, a rota de upload precisa aceitar `client_max_body_size 50m;` ou maior. Validar a configuracao antes de recarregar o servico. Esta configuracao nao e alterada pelo codigo da aplicacao.
- O formulario envia cada PDF separadamente. Se um envio falhar, os arquivos ja salvos permanecem; reenviar apenas os que falharam.
- A reversao da migration e bloqueada se houver multiplos anexos ou arquivos acima de 10 MB, para evitar perda de documentos.
- Recebimentos continuam aceitando PDF/XML de ate 10 MB por arquivo. O acesso fica visivel em **Notas fiscais e anexos** e no botao **Salvar e anexar notas**.
- Apos publicar, conferir um contrato com anexo antigo, adicionar dois PDFs (incluindo um acima de 10 MB), visualizar/baixar ambos e anexar uma nota a um recebimento.

## Importacao inicial de estoque

1. Validar o CSV recebido do sistema antigo antes de rodar o script:
   - nome do produto;
   - codigo interno;
   - unidade;
   - custo;
   - preco de venda;
   - NCM.
2. Nao assumir que `internal_code` e unico.
3. Gerar relatorio de itens rejeitados pelo script.
4. Rodar primeiro em ambiente local ou banco clonado.
5. Conferir amostra manual de produtos importados:
   - produto com codigo repetido e fabricante diferente;
   - produto sem codigo interno;
   - produto com custo e preco;
   - produto com NCM.

Comandos do importador:

```bash
cd backend
npm run stock:import-csv -- --file ../caminho/estoque.csv --report ../tmp/importacao-estoque-dry-run.json
npm run stock:import-csv -- --file ../caminho/estoque.csv --created-by-email admin@empresa.com --report ../tmp/importacao-estoque-final.json --commit
```

O primeiro comando apenas simula e gera relatorio. O segundo grava no banco.
Nao execute `--commit` antes de revisar rejeicoes e duplicidades.

No CSV exportado pelo sistema atual, o importador:

- ignora a linha inicial de titulo/metadados do relatorio;
- ignora o rodape de totais;
- aceita `Cód. interno`, `Nome`, `Unidade`, `Custo unit.`, `Valor venda` e `NCM`;
- trata `------` como valor vazio;
- normaliza unidades antigas para o padrao do sistema novo:
  - `BD` -> `UN`;
  - `PC` -> `UN`;
  - `JG` -> `KIT`;
  - `PAR` -> `CJ`.

## Testes manuais apos deploy

Executar com usuario administrador:

1. Login, logout e recarregamento de tela mantendo sessao.
2. Criar funcionario, trocar senha no primeiro acesso e validar permissao negada em tela sensivel.
3. Cadastro de fabricante, fornecedor, cliente e produto.
4. Lista de produtos com busca por nome, codigo, fabricante e locacao.
5. Entrada manual de estoque.
6. Ajuste manual com motivo.
7. Historico de estoque.
8. Venda de balcao com multiplos itens e desconto.
9. Venda sem estoque usando confirmacao extra.
10. Orcamento com desconto percentual, forma de pagamento e PDF.
11. Pedido para envio originado de orcamento.
12. Reserva para retirada.
13. Historico de vendas e comprovante sem valor fiscal.
14. Caixa: abertura, sangria, suprimento, fechamento e divergencia.
15. Relatorios principais: vendas, estoque, compras e caixa.
16. NF-e em producao:
    - emitir uma nota controlada de baixo valor;
    - sincronizar;
    - baixar XML;
    - baixar DANFE;
    - conferir chave, numero, serie, cliente, itens, totais e vencimento;
    - conferir se o CNPJ, a razao social e o endereco do emitente pertencem a filial ativa.

## Pontos de atencao para uso real

- A partir de `FISCAL_ENVIRONMENT=production`, qualquer NF-e autorizada tem validade fiscal.
- Evitar cancelar notas reais durante testes sem alinhamento com a contabilidade.
- Manter uma janela assistida no primeiro dia de uso real.
- Registrar qualquer erro operacional em `docs/pontos-atencao-revisao.md` antes de corrigir.
- Se o frontend e o backend estiverem em dominios diferentes com HTTPS, revisar cookies/CORS antes de liberar para os usuarios.
