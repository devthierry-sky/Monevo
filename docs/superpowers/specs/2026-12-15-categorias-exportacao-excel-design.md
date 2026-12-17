# Monevo — Categorias personalizáveis e exportação financeira em Excel

**Data:** 2026-12-15  
**Emenda:** 2026-12-16 (exclusão livre, limpeza total do perfil e valores variáveis em contas recorrentes)  
**Status:** aprovado com emenda  
**Escopo:** frontend React/Vite. Backend, autenticação e PostgreSQL não serão alterados.

## 1. Contexto e intenção

O Monevo hoje semeia 17 categorias padrão em `dataService.initializeStorage()` e a página de categorias bloqueia a exclusão das que têm ID `cat-1`…`cat-17`. O usuário quer controle total: começar sem categorias, criar, editar e excluir qualquer uma, inclusive as antigas padrão, sem perder histórico. A exclusão deve ser livre: reatribuir os vínculos é opcional e, sem destino, as referências de categoria são anuladas sem apagar nenhum registro financeiro. O perfil atual deve ser limpo de todas as categorias existentes e permanecer sem categorias após recarregar.

Também quer exportar as receitas e despesas de um mês para um `.xlsx` real, com uma única aba, indicadores, dois gráficos nativos editáveis, tabela filtrável e resumo por categoria. Investimentos ficam fora. Contas recorrentes continuam funcionando e, quando um pagamento é marcado, a despesa correspondente deve existir nas movimentações e aparecer na exportação. Contas recorrentes podem ter valor fixo ou variável por ocorrência; cada ocorrência variável tem seu próprio valor, e o histórico preserva o valor efetivamente pago.

## 2. Objetivos

### Categorias
- Não criar categorias automaticamente em nenhum serviço, contexto, hook ou componente.
- Uma instalação nova começa com `monevo_categories` ausente/equivalente a `[]`.
- Categorias existentes em navegadores que já usaram o Monevo são preservadas e passam a ser editáveis/excluíveis como qualquer outra.
- Criar/editar com nome, tipo, ícone e cor automática por tipo (padrão visual atual: verde para receita, vermelho para despesa, azul para investimento).
- Validar duplicidade por nome + tipo, ignorando caixa e espaços repetidos.
- Impedir tipo incoerente com vínculos existentes.
- Excluir qualquer categoria, com ou sem vínculos, sem apagar histórico.
- Reatribuição opcional para outra categoria do mesmo tipo. Sem destino, os vínculos (`transactions`, `budgets`, `goals`, `recurringBills`) têm `categoryId` definido como `null`; nenhum registro financeiro é apagado.
- Excluir todas as categorias atualmente cadastradas no perfil, deixando `monevo_categories` como `[]` após recarregar, sem recriação automática.
- Nenhuma categoria é protegida ou “padrão”.
- Preservar IDs em edições.
- Tratar referências órfãs antigas de forma segura nas telas (já exibem “Sem categoria”, “Categoria desconhecida” ou “—”).
- Não usar `localStorage.clear()`.

### Contas recorrentes
- Marcar uma ocorrência como paga cria **uma única** despesa vinculada à ocorrência.
- A operação é idempotente: cliques repetidos ou chamadas repetidas não duplicam.
- Desmarcar remove somente a movimentação automática daquela ocorrência.
- Movimentações manuais nunca são tocadas.
- Editar a movimentação automática preserva o vínculo.
- Excluir a conta recorrente não apaga movimentações históricas.
- A despesa usa o valor efetivo da ocorrência, a data e a categoria da ocorrência.
- A conta pode ser cadastrada como **valor fixo** (padrão, compatível com contas existentes) ou **valor variável**.
- Em contas variáveis, cada ocorrência pode ter um valor próprio, editável individualmente; alterar uma ocorrência não afeta as demais nem as anteriores.
- Editar o valor de uma ocorrência já paga exige confirmação e atualiza a movimentação vinculada, sem duplicá-la.
- Desmarcar mantém a integridade: remove a despesa vinculada, preserva o valor da ocorrência e permite remarcar com o mesmo valor.
- O histórico preserva os valores efetivamente pagos mesmo que o valor padrão da conta mude depois.
- A exportação Excel inclui essas despesas normalmente, usando o valor efetivo da movimentação, sem duplicar definições de conta.

### Excel
- Botão **Exportar Excel** na página de Movimentações, junto aos controles de filtros.
- Modal com mês e ano, iniciando no período selecionado na página.
- Exportar **todas** as receitas e despesas do mês, independentemente de busca, tipo, categoria, ordenação ou página visível.
- Um único arquivo `.xlsx`, uma única aba `Relatório Financeiro`.
- Nome `Monevo_Relatorio_Financeiro_YYYY-MM.xlsx`.
- Seções: cabeçalho, indicadores, dois gráficos nativos, movimentações detalhadas e resumo por categoria.
- Investimentos completamente ausentes de indicadores, tabela, gráficos e resumo.
- Mês sem dados gera arquivo válido com totais zerados e mensagens no lugar dos gráficos, sem valores inventados.
- Formatação brasileira de data e moeda, acentos preservados, filtros e larguras adequadas.

## 3. Não objetivos

- Não conectar ao PostgreSQL, não criar API, não implementar autenticação.
- Não reformular Dashboard, Investimentos, Metas, Orçamentos ou Contas recorrentes.
- Não adicionar exportação CSV/PDF, calendário, notificações ou outras features.
- Não usar biblioteca que gere gráficos como imagem.
- Não criar dados fictícios.
- Não apagar movimentações, orçamentos, metas, investimentos ou contas recorrentes. Categorias podem ser excluídas; os registros vinculados permanecem e apenas perdem a referência de categoria quando não houver destino.
- Não commitar nem fazer push.

## 4. Abordagens consideradas

### 4.1 Geração do Excel

**A — Gerador OOXML próprio + `fflate` (escolhida).** Monta workbook, styles, worksheet, drawing, chart XML e relations diretamente; usa `fflate` apenas para zipar. Vantagens: gráficos nativos editáveis de verdade, bundle pequeno, controle total de layout, formatos e filtros, sem dependência grande ou licença comercial. Desvantagens: mais código de baixo nível e necessidade de validar o arquivo em leitor real (openpyxl e download no navegador).

**B — ExcelJS + injeção de chart/drawing XML.** ExcelJS cuidaria de cells/styles/filters, e o ZIP seria reaberto para adicionar charts. Vantagens: menos XML de worksheet. Desvantagens: ExcelJS não suporta charts (confirmado na documentação), bundle grande, ainda seria necessário escrever chart/drawing XML e manipular o pacote; complexidade maior sem ganho real.

**C — Biblioteca pronta com charts (SpreadJS/Excel I/O, xlsx-chart etc.).** Descartada: SpreadJS é comercial/licenciado; `xlsx-chart` é antigo, focado em Node e gera um workbook só de gráfico, não o relatório completo. Não atende à confiabilidade nem ao escopo.

### 4.2 Exclusão de categoria

**A — Exclusão livre com reatribuição opcional (escolhida).** Um modal mostra os vínculos e oferece uma categoria de destino do mesmo tipo ou a opção “Sem reatribuir”. Com destino, transações, orçamentos, metas e contas recorrentes são reatribuídos antes da exclusão; orçamentos do mesmo mês são somados para não duplicar. Sem destino, o `categoryId` desses registros vira `null`, preservando todos os registros. Vantagens: controle total, nenhum histórico apagado e nenhuma referência inválida.

**B — Reatribuição obrigatória.** Bloqueia a exclusão quando não existe outra categoria do mesmo tipo, contrariando o requisito de exclusão livre.

**C — Excluir e deixar referências órfãs.** Deixaria IDs apontando para categorias inexistentes; a opção A anula a referência de forma explícita e segura.

### 4.3 Valores de contas recorrentes

**A — Modo fixo ou variável com valores por ocorrência (escolhida).** A conta guarda `amountMode` (`fixed`/`variable`), um valor padrão em `amount` e um mapa `occurrenceAmounts` por data. Ocorrências usam o valor do mapa quando existir; pagamentos capturam o valor efetivo no mapa, preservando o histórico. Vantagens: compatível com contas antigas, sem migração destrutiva e com edição individual simples.

**B — Uma conta separada por valor.** Poluiria o cadastro e quebraria a ideia de recorrência.

**C — Valor apenas na movimentação, sem vínculo com a ocorrência.** A lista de ocorrências mostraria valores errados e desmarcar/remarcar perderia o valor escolhido.

## 5. Desenho técnico

### 5.1 Persistência e seeding

- Remover `defaultCategories`, `initializeStorage()` e sua chamada de `dataService.js`.
- `categories.getAll()` retorna `[]` quando a chave não existe.
- Nenhum outro ponto do código cria categorias automaticamente.
- As 17 categorias antigas continuam armazenadas até o usuário editá-las/excluí-las. Nesta entrega, o perfil atual será limpo: todas as categorias existentes serão excluídas, sem recriação, preservando movimentações, orçamentos, metas, investimentos e contas recorrentes (com `categoryId` anulado quando não houver destino).
- O reset em Configurações continua removendo apenas as chaves conhecidas, sem `clear()`. O texto “dados padrão” passa a “estado inicial, sem categorias”.
- Chaves atuais: `monevo_transactions`, `monevo_categories`, `monevo_budgets`, `monevo_goals`, `monevo_investments`, `monevo_recurring_bills`. Chaves auxiliares existentes permanecem intocadas.

### 5.2 Modelo de categoria

```js
{
  id: string,          // preservado em edição
  name: string,        // trim + espaços internos normalizados
  type: 'income' | 'expense' | 'investment',
  color: string,       // derivada do tipo
  icon: string         // nome de ícone lucide já suportado
}
```

Cores automáticas: `income → #3fb950`, `expense → #f85149`, `investment → #1f6feb`. O seletor de ícones existente é mantido. Não será adicionado seletor de cor nesta etapa; a cor acompanha o tipo para preservar o padrão visual e a semântica atual.

### 5.3 Validações de categoria

- Nome obrigatório após normalização.
- Nome único por tipo, comparando `name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')`.
- Tipo obrigatório e restrito aos três valores.
- ID imutável.
- Em edição, se o tipo mudar e houver qualquer vínculo, a operação é bloqueada com mensagem.
- Validações existem na UI e no `dataService` (defesa em profundidade).

### 5.4 Uso e exclusão livre

`dataService.categories.getUsage(id)` retorna contagens de:
- transações (`transactions.categoryId`)
- orçamentos (`budgets.categoryId`)
- metas (`goals.categoryId`)
- contas recorrentes (`recurringBills.categoryId`)

Fluxo:
1. `dataService.categories.delete(id)` exclui a categoria e, sem destino, define `categoryId: null` em todas as transações, orçamentos, metas e contas recorrentes que apontavam para ela. Nenhum desses registros é removido. Retorna `true` quando a categoria existia.
2. `dataService.categories.reassignAndDelete(sourceId, targetId)` continua disponível para reatribuição opcional:
   - Valida existência, tipos iguais e IDs diferentes.
   - Reatribui todas as transações, metas e contas recorrentes.
   - Reatribui orçamentos; se o destino já tiver orçamento no mesmo `monthYear`, soma os limites e remove o orçamento de origem (preserva o total orçado e evita duplicidade).
   - Remove a categoria de origem.
   - Retorna um resumo para a UI.
   - As escritas são feitas por chave, sem `clear()`.
3. UI de Categorias:
   - Sem vínculos: confirmação simples e exclusão.
   - Com vínculos: modal “Excluir categoria” com o resumo dos vínculos, select opcional de destino do mesmo tipo e a opção explícita “Sem reatribuir (manter sem categoria)”.
   - Se não houver outra categoria do mesmo tipo, o modal continua permitindo excluir sem reatribuir.
   - Aviso de que nenhum histórico será apagado; o botão muda o texto entre “Excluir categoria” e “Reatribuir e excluir” conforme o destino.
   - Cancelar mantém tudo.
4. Após sucesso, recarrega dados e notifica.

Referências anuladas são seguras: transações aparecem como “Sem categoria”, orçamentos como “Categoria desconhecida”, contas como “—”, metas sem badge. A exportação agrupa despesas sem categoria como “Sem categoria”.

### 5.5 Contas recorrentes → movimentações e valores variáveis

Campos novos na transação automática:

```js
{
  ...transacaoNormal,
  recurringBillId: bill.id,
  recurringOccurrenceDate: 'YYYY-MM-DD'
}
```

Modelo da conta recorrente:

```js
{
  id, description, amount, frequency, startDate, dueDay, endDate, categoryId,
  amountMode: 'fixed' | 'variable', // ausente em contas antigas → 'fixed'
  occurrenceAmounts: { 'YYYY-MM-DD': number }, // override + histórico capturado
  paidOccurrences: ['YYYY-MM-DD']
}
```

- `normalizeRecurringBill` garante `amountMode` válido (padrão `fixed`), sanitiza `occurrenceAmounts` (data `YYYY-MM-DD` válida e valor finito > 0) e mantém `paidOccurrences` como está hoje.
- `generateBillOccurrences` usa `occurrenceAmounts[dateString] ?? bill.amount` como valor efetivo. Contas antigas continuam usando `bill.amount`.
- Ocorrências pagas refletem o valor da movimentação vinculada quando ela existe (o histórico efetivo prevalece sobre o padrão).
- `dataService.recurringBills.setOccurrenceAmount(billId, occurrenceDate, amount)`:
  - Só é permitido em contas `variable`; contas `fixed` lançam erro com `field: 'amountMode'`.
  - Valida data e valor finito > 0; lança erro com `field: 'amount'` quando inválido.
  - Grava o override em `occurrenceAmounts` sem tocar em outras ocorrências.
  - Se a ocorrência já estiver paga e houver movimentação vinculada, atualiza `transaction.amount` para o novo valor, sem criar outra movimentação.
  - Retorna `{ bill, transaction, transactionUpdated }` para a UI informar o que aconteceu.
- `toggleOccurrencePaid(billId, occurrenceDate, paid)`:
  - Normaliza a data e localiza a conta.
  - **Marcar como paga:**
    - Adiciona a data ao `paidOccurrences` (Set, idempotente).
    - Procura transação com o mesmo `recurringBillId` + `recurringOccurrenceDate`.
    - Se não existir, cria despesa com descrição, **valor efetivo da ocorrência**, categoria, data da ocorrência e os dois campos de vínculo.
    - Captura o valor efetivo em `occurrenceAmounts` para preservar o histórico.
    - Se já existir, não cria outra e captura o valor da transação existente.
    - Grava a transação antes da conta; se a conta falhar, a próxima tentativa reutiliza a transação existente.
  - **Desmarcar:**
    - Remove a data do `paidOccurrences`.
    - Remove somente transações com o vínculo exato daquela ocorrência.
    - Nunca filtra por descrição/valor/data para não tocar em lançamentos manuais.
    - Mantém `occurrenceAmounts` da ocorrência para permitir remarcar com o mesmo valor.
  - Retorna `{ bill, transaction, created, removed }` para a UI informar o que aconteceu.
- Editar a transação pelo formulário normal preserva os campos de vínculo porque o update faz merge e o formulário não os remove.
- Excluir a conta recorrente remove apenas o registro da conta; transações já geradas permanecem.
- Editar valor/categoria/data da conta não altera transações históricas já geradas; ocorrências futuras usam a configuração nova. O valor padrão novo não reescreve ocorrências pagas, que mantêm o valor capturado.
- Ao mudar `amountMode` de `variable` para `fixed`, overrides de ocorrências **não pagas** são removidos; overrides de ocorrências pagas permanecem para preservar o histórico. Ao mudar de `fixed` para `variable`, o valor atual vira o valor padrão e nenhum override é criado automaticamente.
- **Backfill:** não haverá criação retroativa automática para `paidOccurrences` antigos, para não duplicar despesas que o usuário possa ter lançado manualmente. Ao desmarcar/marcar uma ocorrência antiga, o fluxo novo passa a valer. Essa limitação será documentada.

UI:
- Cadastro/edição da conta: seletor “Tipo de valor” com “Fixo” e “Variável”. O campo de valor é rotulado “Valor” no modo fixo e “Valor padrão” no variável, com dica de que cada ocorrência pode ser ajustada individualmente.
- Card da conta: badge “Valor variável” quando aplicável; o valor exibido é o padrão.
- Lista de próximos vencimentos: em contas variáveis, ação “Editar valor” abre um modal com data, descrição, valor atual e campo de valor.
- Se a ocorrência estiver paga, o modal avisa que a despesa vinculada será atualizada e pede confirmação antes de salvar; nenhuma nova despesa é criada.
- A lista sempre mostra o valor efetivo da ocorrência (override ou padrão).

### 5.6 Exportação — preparação de dados

Serviço `frontend/src/services/excelExport.js`, independente dos componentes:

- `buildFinancialReportData(monthYear, transactions, categories)`
  - Valida `YYYY-MM`.
  - Filtra `date.startsWith(monthYear)` e `type === 'income' || type === 'expense'`.
  - Ignora `investment` e qualquer outro tipo.
  - Ordena por data crescente; empate por descrição.
  - Resolve nome da categoria; ausente → “Sem categoria”.
  - Converte valores para centavos inteiros (`Math.round(Number(amount) * 100)`) e calcula tudo em centavos.
  - Retorna `transactions`, `incomeCents`, `expenseCents`, `balanceCents`, `expenseGroups` (nome, quantidade, total, percentual, cor) e metadados do período.
- `buildFinancialWorkbook(reportData)` retorna `Uint8Array` (ou Blob) com o `.xlsx`.
- `exportFinancialExcel({ monthYear, transactions, categories })` monta, baixa e retorna `{ fileName, count, incomeCents, expenseCents, balanceCents }`.
- A exportação usa o valor efetivo da movimentação; em ocorrências variáveis, esse valor é o da ocorrência paga/ajustada, não o valor padrão da conta.
- Nenhum valor formatado é usado em soma.

### 5.7 Exportação — estrutura da aba

Aba única: `Relatório Financeiro`, colunas A–F. Larguras: A 18, B 34, C 14, D 24, E 16, F 40.

Ordem:
1. **Cabeçalho** (linhas 1–3): Monevo, Relatório Financeiro, período e data/hora de geração.
2. **Indicadores** (linhas 5–7): Total de receitas, Total de despesas, Saldo do período. Rótulos mesclados A:D, valores em E, formato `R$ #,##0.00`; saldo verde/vermelho.
3. **Gráficos** (linhas 9–45):
   - Título da seção na linha 9.
   - Gráfico 1 “Receitas x Despesas” (linhas 10–27): colunas, uma série com dois pontos, verde para receita e vermelho para despesa; data labels monetários. Base nos próprios indicadores (`A5:A6` e `E5:E6`), sem área oculta.
   - Gráfico 2 “Distribuição das despesas” (linhas 28–45): pizza, uma fatia por categoria de despesa do período, data labels percentuais, legenda à direita com nomes e cores categóricas próprias. Base no resumo por categoria (colunas A e E).
   - Se não houver receita nem despesa: mensagem mesclada no lugar dos dois gráficos.
   - Se houver receita/despesa mas nenhuma despesa: gráfico 1 presente; mensagem no lugar do gráfico 2.
   - Sem fatias para categorias sem despesa e sem investimentos.
   - Gráficos são chart parts nativos do OOXML (`xl/charts/chartN.xml` + drawing), não imagens.
4. **Movimentações detalhadas** (seção na linha 47, cabeçalho na 48, dados a partir da 49):
   - Colunas: Data, Descrição, Tipo, Categoria, Valor, Observações.
   - Data numérica com formato `dd/mm/yyyy`.
   - Tipo “Receita”/“Despesa” com destaque verde/vermelho legível.
   - Valor monetário, alinhado à direita.
   - Observações com wrap.
   - Ordenação crescente por data.
   - AutoFilter em `A48:F<última linha>`.
   - Larguras fixas e row heights suficientes para não truncar.
   - Mês sem lançamentos: cabeçalho + linha mesclada “Nenhuma receita ou despesa registrada neste período.”
5. **Resumo por categoria** (após a tabela):
   - Categoria (A:C mesclado), Quantidade (D), Total gasto (E), % das despesas (F).
   - Somente categorias com despesas no período; ordenado do maior para o menor total.
   - Percentual calculado sobre o total de despesas.
   - Sem despesas: mensagem mesclada “Nenhuma despesa no período.”

Estilos: header escuro `#0d1117` com texto branco; seções `#161b22` com borda azul `#1F6FEB`; células claras com texto `#24292F` e bordas `#D0D7DE`; verde `#3fb950`/`#DAFBE1`; vermelho `#f85149`/`#FFEBE9`; cinza `#8B949E`. Fonte Calibri. Gridlines desligadas, orientação paisagem, ajuste para 1 página de largura, área de impressão A:F.

**Freeze pane:** o requisito pede “quando possível”. Em uma única aba com cabeçalho, indicadores e gráficos acima da tabela, congelar a linha do cabeçalho da tabela imobilizaria todo o relatório e prejudicaria a navegação. Portanto não será aplicado freeze pane; o cabeçalho da tabela terá AutoFilter e destaque visual. Limitação registrada.

### 5.8 OOXML e dependência

- Dependência nova: `fflate` (zip pequeno, confiável, browser/Node).
- Partes geradas: `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`, `docProps/app.xml`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/worksheets/sheet1.xml`, `xl/worksheets/_rels/sheet1.xml.rels` (quando houver drawing), `xl/drawings/drawing1.xml`, `xl/drawings/_rels/drawing1.xml.rels`, `xl/charts/chart1.xml`, `xl/charts/chart2.xml`.
- Strings inline (`t="inlineStr"`) para preservar acentos sem sharedStrings.
- Datas como serial Excel (sistema 1900), formato `dd/mm/yyyy`.
- Números monetários como decimais com formato `R$ #,##0.00`; somas em centavos.
- `fullCalcOnLoad` presente por segurança; indicadores e resumo são valores numéricos estáticos calculados pelo serviço.
- Chart XML segue a ordem de elementos do schema DrawingML; referências usam o nome da aba entre aspas. O arquivo será validado abrindo com openpyxl (charts reconhecidos) e baixando pelo navegador.

### 5.9 UI de exportação

- Botão secundário `Exportar Excel` com ícone `FileSpreadsheet` no final da barra de filtros de Movimentações, com `aria-haspopup="dialog"`.
- Modal acessível reutilizando `Modal`:
  - Título “Exportar Excel”.
  - Select de mês (janeiro…dezembro) e select de ano (dados existentes + janela atual −5…+5).
  - Valores iniciais derivados de `filters.monthYear`.
  - Prévia: quantidade de lançamentos e totais de receitas/despesas do período; se zero, aviso de que o arquivo será gerado sem gráficos.
  - Botões Cancelar e Exportar Excel; estado de carregamento “Gerando arquivo…”.
  - Sucesso: toast com nome do arquivo e quantidade; fecha o modal.
  - Erro: toast de erro, modal permanece aberto.
- Usa `transactions` e `categories` já carregados na página, que contêm todos os registros (não a lista filtrada).
- Não altera filtros da página após exportar.

### 5.10 Primeiro uso sem categorias

- Categorias: empty state existente (“Nenhuma categoria cadastrada” + CTA) já cobre.
- Movimentações: quando `categories.length === 0`, o empty state passa a orientar a criar a primeira categoria e o CTA navega para Categorias. Se houver lançamentos mas nenhuma categoria, o formulário exibe aviso “Nenhuma categoria de <tipo> cadastrada. Crie uma em Categorias.” e bloqueia o submit.
- Orçamentos: quando não houver categorias de despesa, o empty state orienta a criar uma categoria de despesa antes de orçamentos; o modal também mostra aviso e bloqueia o submit se não houver opção.
- Metas/Contas recorrentes: categoria é opcional, sem bloqueio.
- Investimentos: o fluxo de aporte já orienta criar categoria de investimento.

## 6. Arquivos previstos

**Modificados**
- `frontend/package.json` / `package-lock.json` — `fflate`.
- `frontend/src/services/dataService.js` — remover seed; validações; uso; exclusão livre com anulação de referências; reatribuição opcional; transação automática de conta recorrente; valores fixos/variáveis por ocorrência.
- `frontend/src/pages/categories/Categories.jsx` — sem bloqueio de padrão; exclusão com destino opcional; validações.
- `frontend/src/pages/recurring-bills/RecurringBillsPage.jsx` — feedback de criação/remoção de despesa; modo fixo/variável; edição de valor por ocorrência; confirmação de ocorrência paga; textos de exclusão.
- `frontend/src/pages/Transactions.jsx` — botão/modal de exportação; estado vazio sem categorias.
- `frontend/src/pages/PageContent.jsx` — passar `onNavigate` para Movimentações.
- `frontend/src/components/transactions/TransactionFormModal.jsx` — aviso/bloqueio sem categorias.
- `frontend/src/pages/budgets/Budgets.jsx` — estado vazio sem categorias de despesa.
- `frontend/src/pages/settings/Settings.jsx` — texto do reset sem “dados padrão”.
- `frontend/src/App.css` — apenas estilos auxiliares necessários (prévia e modal de reatribuição), reaproveitando tokens existentes.

**Criados**
- `frontend/src/services/excelExport.js`
- `frontend/src/components/transactions/ExcelExportModal.jsx`
- `frontend/tests/` (`memoryStorage.js`, `categories.test.js`, `recurringPayments.test.js`, `recurringAmounts.test.js`, `excelReport.test.js`, `excelWorkbook.test.js`)
- `docs/superpowers/specs/2026-12-15-categorias-exportacao-excel-design.md`

## 7. Testes obrigatórios

### Categorias
1. Estado inicial sem `monevo_categories`: página vazia e recarregar não recria categorias.
2. Criar receita, despesa e investimento; recarregar e confirmar persistência.
3. Editar nome/ícone; confirmar reflexo em movimentações, orçamentos e exportação.
4. Duplicidade: “  Alimentação  ” vs “alimentação” no mesmo tipo bloqueada; tipos diferentes permitidos.
5. Excluir categoria sem vínculos.
6. Excluir categoria com transações, orçamentos, metas e contas recorrentes **sem destino**: todos os registros permanecem e `categoryId` vira `null`.
7. Excluir categoria com vínculos **com destino**: registros apontam para o destino; nenhum registro é apagado; orçamentos do mesmo mês são somados.
8. Categoria com vínculos e sem destino do mesmo tipo: exclusão continua permitida (sem reatribuição).
9. Cancelar o modal mantém categoria e vínculos.
10. Tipo bloqueado quando há vínculos; editável quando não há.
11. Categorias antigas (`cat-*`) agora podem ser editadas/excluídas.
12. Nenhuma categoria reaparece após reload/restart.
13. Perfil atual: excluir todas as categorias e confirmar `monevo_categories = []` após reload, sem recriação.
14. Nenhum `localStorage.clear()` no código.

### Contas recorrentes
1. Marcar ocorrência paga cria exatamente uma despesa com data/valor/categoria corretos.
2. Clicar novamente/marcar de novo não duplica.
3. Editar a despesa e desmarcar remove a mesma despesa vinculada.
4. Transação manual parecida não é removida ao desmarcar.
5. Excluir a conta mantém as despesas históricas.
6. Exportar o mês inclui a despesa gerada uma única vez, com o valor efetivo.
7. Editar valor/categoria da conta não reescreve ocorrências passadas.
8. Conta existente sem `amountMode` é tratada como fixa e mantém o comportamento atual.
9. Conta variável: editar o valor de uma ocorrência não altera as demais nem as anteriores.
10. Conta variável: marcar ocorrência paga usa o valor específico e o histórico preserva esse valor.
11. Editar valor de ocorrência paga atualiza a movimentação vinculada sem duplicar; as demais movimentações não mudam.
12. Desmarcar mantém o valor da ocorrência e remarcar reutiliza o mesmo valor.
13. Conta fixa recusa edição de valor por ocorrência.
14. Mudar de variável para fixo remove overrides não pagos e preserva os pagos.

### Excel
1. Mês com receitas e despesas: arquivo abre, uma aba, indicadores, dois charts nativos, tabela e resumo.
2. Mês só com receitas: gráfico 2 ausente com mensagem; gráfico 1 e totais corretos.
3. Mês só com despesas: totais e gráficos corretos.
4. Mês sem movimentações: arquivo válido, zeros, mensagens, sem charts.
5. Investimentos fora de tudo.
6. Totais e saldo conferem (inclusive saldo negativo).
7. Resumo por categoria ordenado, quantidades e percentuais corretos.
8. Acentos/observações preservados.
9. Filtros na tabela; datas/moeda brasileiras.
10. Registros de outros meses fora.
11. Exportação inclui registros fora da página/filtros atuais.
12. Contas recorrentes sem duplicidade.
13. Nome do arquivo e aba corretos.
14. Gráficos editáveis (chart parts, não imagens) e abertos por openpyxl.

### Regressão
Dashboard, Movimentações, Categorias, Contas recorrentes, Orçamentos, Metas, Investimentos, busca/filtros, ocultar valores, atalhos, persistência e build/lint.

## 8. Riscos e limitações

- OOXML manual exige validação; será testado com openpyxl e download real no navegador. Se o Excel rejeitar algo, corrigir a parte específica.
- Sem backfill de pagamentos antigos: pode haver `paidOccurrences` antigos sem despesa. Documentado; o usuário pode desmarcar/marcar para gerar.
- Sem freeze pane da tabela por causa do layout de uma única aba com gráficos acima; AutoFilter e cabeçalho destacado cobrem a usabilidade.
- Cor de categoria automática por tipo; não há seletor de cor nesta etapa.
- Exclusão sem destino deixa referências nulas em orçamentos, metas e contas recorrentes; as telas já exibem rótulos seguros (“Categoria desconhecida”, “—”, “Sem categoria”).
- Contas antigas sem `amountMode` são tratadas como fixas; a edição por ocorrência só aparece em contas variáveis.
- O valor de uma ocorrência paga é preservado em `occurrenceAmounts`; se o usuário editar a despesa diretamente em Movimentações, o valor da movimentação continua sendo a fonte efetiva para a exportação.
- `fflate` é a única dependência nova; sem biblioteca de Excel pesada.

## 9. Critérios de aceite

- `npm run build` e `npm run lint` passam (lint sem novos erros; warnings preexistentes podem permanecer).
- Nenhuma categoria é criada automaticamente após limpar a chave e recarregar.
- Qualquer categoria pode ser excluída com ou sem vínculos; sem destino, os registros permanecem com `categoryId` nulo; nenhum histórico é apagado.
- O perfil atual termina com zero categorias e continua assim após reload.
- Pagamento de conta recorrente gera/remove exatamente uma despesa vinculada e idempotente.
- Conta variável permite editar o valor de cada ocorrência; a despesa gerada usa o valor efetivo; editar ocorrência paga atualiza a movimentação vinculada sem duplicar; o histórico preserva os valores pagos.
- A exportação gera `.xlsx` real com uma aba, dois gráficos nativos, dados corretos, investimentos fora e todos os lançamentos do mês.
- Backend e PostgreSQL intocados; sem commit/push.

## 10. Aprovação

Este desenho foi aprovado e emendado em 2026-12-16. Aprovar confirma:
- geração OOXML própria com `fflate`;
- cores automáticas por tipo;
- exclusão livre de categoria com reatribuição opcional e anulação segura de referências sem destino;
- exclusão de todas as categorias atuais do perfil, sem recriação;
- criação/remoção automática de despesa ao marcar/desmarcar conta recorrente;
- contas recorrentes com valor fixo ou variável por ocorrência, edição individual e histórico preservado;
- ausência de backfill retroativo;
- ausência de freeze pane na tabela.

## 11. Decisões complementares (revisão do desenho)

- **Testes:** usar `node:test` embutido no Node 24 para serviços (`dataService`, `excelExport`), com um stub de `localStorage`, e o browser tool para fluxos de UI. Nenhum Vitest/Playwright/RTL será adicionado; `openpyxl` é validador externo, não dependência do app.
- **Exclusão direta da despesa automática:** excluir em Movimentações uma transação com `recurringBillId` + `recurringOccurrenceDate` também remove aquele marcador de `paidOccurrences`, mantendo o invariante “ocorrência paga tem exatamente uma despesa”. A confirmação explica que a ocorrência voltará a pendente. Transações manuais não são afetadas.
- **Prévia da exportação:** respeita “Ocultar valores” com `maskValue`; o arquivo sempre recebe os valores reais.
- **Cores da pizza:** categorias de despesa compartilham a cor do tipo, então a pizza usa uma paleta categórica própria por fatia (`#1F6FEB`, `#3fb950`, `#f0883e`, `#a371f7`, `#39c5cf`, `#db6d28`, `#f85149`, `#8B949E`) via `c:dPt`, preservando legibilidade e edição nativa.
- **Exclusão livre (emenda):** `categories.delete(id)` nunca é bloqueado por vínculos; sem destino, anula `categoryId` em transações, orçamentos, metas e contas recorrentes. `reassignAndDelete` permanece para destino opcional. O modal de exclusão com vínculos oferece “Sem reatribuir” e não exige outra categoria do mesmo tipo.
- **Limpeza do perfil (emenda):** ao final da entrega, `monevo_categories` deve estar `[]` no navegador do usuário, sem recriação após reload; os demais registros financeiros permanecem.
- **Valores variáveis (emenda):** `amountMode` ausente equivale a `fixed`; overrides por ocorrência ficam em `occurrenceAmounts`; pagamentos capturam o valor efetivo; editar ocorrência paga exige confirmação e atualiza a transação vinculada sem duplicar; desmarcar mantém o override; mudar para fixo remove overrides não pagos e preserva os pagos; a exportação usa o valor da movimentação.
- **Valor padrão em conta variável:** continua obrigatório e > 0, usado em ocorrências sem override e em “Editar valor” como valor inicial; não há ocorrência com valor zero.
