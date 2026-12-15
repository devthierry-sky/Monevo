# Relatório de correções do frontend — Monevo

**Data:** 13/12/2026  
**Escopo:** frontend React + Vite. Nenhuma alteração em backend, API, autenticação, Prisma ou PostgreSQL.  
**Regra seguida:** sem redesign geral, sem novas funcionalidades fora do pedido, sem commits (alterações mantidas na árvore de trabalho).

---

## Resumo executivo

Foram corrigidos os sete pontos solicitados:

1. Modal de categoria (tooltips, espaçamento do "Tipo" e distribuição das opções).
2. Espaçamento e alinhamento da sidebar.
3. Campo de busca de Movimentações (label, ícone, largura e telas pequenas).
4. Auditoria completa de contas recorrentes (CRUD, ocorrências, 6 frequências, vencimentos, pagamento e persistência).
5. Validação de formulários (mensagens inline passaram a aparecer de fato).
6. Modal de transação (espaçamento e perda de foco durante a digitação).
7. Este relatório final.

Além disso, foi corrigido o crash de tela branca (`ReferenceError: generateOccurrences is not defined`), o deslocamento de data por fuso horário e pequenos problemas de acessibilidade e layout mobile.

**A causa exata da perda de foco:** o componente `frontend/src/components/common/Modal.jsx` tinha um `useEffect` que dependia de `onClose`. As páginas passavam `onClose` como função inline, recriada a cada render. Cada tecla digitada re-renderizava a página, o efeito era limpo e executado novamente e `modalRef.current?.focus()` roubava o foco do input, jogando-o para o container do modal. A correção foi separar o callback em `onCloseRef` e fazer o efeito de abrir/fechar/focar depender apenas de `[isOpen]`.

---

## 1. Tela branca / erro de runtime

### Problema
O Dashboard não renderizava; a aplicação ficava em tela branca.

### Causa
`ReferenceError: generateOccurrences is not defined` em `frontend/src/services/dataService.js`, disparado por `getUpcoming()` chamado pelo `Dashboard.jsx`. A função não existia no escopo do módulo.

### Correção
- Helpers de recorrência movidos para o nível do módulo: `parseDateOnly`, `toDateOnlyString`, `dateWithClampedDay`, `addDays`, `addRecurringPeriod`, `normalizeRecurringBill` e `generateBillOccurrences`.
- `getUpcoming`, `getNextOccurrence` e `getOccurrences` reescritos sobre esses helpers.
- Mantido um wrapper de compatibilidade `generateOccurrences` no serviço.
- Datas `YYYY-MM-DD` passaram a ser interpretadas como data local (`new Date(ano, mês, dia)`), não UTC.

### Resultado
Aplicação carrega normalmente, com zero erros no console nas 8 páginas.

---

## 2. Contas recorrentes (prioridade máxima)

### Problemas encontrados
- Geração de ocorrências ausente/quebrada.
- Registros antigos só com `dueDay`, sem `startDate`/`endDate`.
- Status de pago no nível da conta (`status: "paid"`), sem controlar qual ocorrência foi paga.
- Datas deslocando um dia por conversão UTC.
- Vencimento no dia 31 estourando para o mês seguinte.
- Nenhuma ocorrência atrasada aparecia (a consulta começava em "hoje" e pulava o mês).
- Dashboard exibia a lista sem refletir ocorrências reais.
- Edição de conta alterava a frequência, mas não recalculava corretamente os vencimentos.
- Contas encerradas continuavam aparecendo em "próximos vencimentos".

### Correções aplicadas
- **Normalização e migração** de contas legadas em `normalizeRecurringBill()`:
  - preenche `startDate` a partir de `startDate`, `dueDate` ou `dueDay`;
  - normaliza `endDate`, `frequency` e `dueDay`;
  - migra `status: "paid"` para `paidOccurrences` uma única vez (`legacyStatusMigrated`);
  - preserva os dados já gravados no `localStorage`.
- **6 frequências** suportadas: `weekly` (7 dias), `biweekly` (14 dias), `monthly` (1 mês), `quarterly` (3 meses), `semiannual` (6 meses) e `yearly` (12 meses).
- **Matemática de vencimento**:
  - dia ajustado ao último dia do mês (31 → 28/29/30);
  - ano bissexto tratado (29/02);
  - salto direto para a janela consultada, sem varrer anos de histórico;
  - respeita `startDate` e `endDate`;
  - retorna lista vazia quando a conta ainda não começou ou já terminou.
- **Pagamento por ocorrência** em `paidOccurrences`, usando a data como chave estável. O toggle é idempotente e não cria duplicatas.
- **`getUpcoming(days, referenceDate)`** e **`getNextOccurrence(billId, referenceDate)`** com data de referência explícita.
- **Página de contas recorrentes reescrita**:
  - cards com valor, próximo vencimento, frequência, categoria, início e dia;
  - badge de pago/pendente/atrasada/encerrada;
  - tabela "Próximos vencimentos (60 dias)" com ocorrências reais;
  - marcar/desmarcar pagamento na ocorrência;
  - criar, editar e excluir com confirmação;
  - data final opcional e validação de intervalo.
- **Dashboard** passou a consumir ocorrências reais de `getUpcoming`, com guarda para data inválida e texto de vazio correto.
- **Início da consulta no primeiro dia do mês**, para que ocorrências atrasadas do mês corrente fiquem visíveis.

### Testes de recorrência (resultados reais)

| Cenário | Resultado |
|---|---|
| Mensal dia 31, jan–mai/2026 | `31/01, 28/02, 31/03, 30/04, 31/05` |
| Trimestral iniciando 30/11/2026 | `30/11/2026, 28/02/2027, 31/05/2027, 31/08/2027, 30/11/2027` |
| Semestral iniciando 30/11/2026 | `30/11/2026, 31/05/2027, 30/11/2027, 31/05/2028, 30/11/2028` |
| Anual em 29/02/2024 | `29/02/2024, 28/02/2025, 28/02/2026, 28/02/2027, 29/02/2028` |
| Semanal | `13/12, 20/12, 27/12/2026, 03/01, 10/01/2027` |
| Quinzenal | `13/12, 27/12/2026, 10/01, 24/01/2027` |
| Conta encerrada em 15/03/2026 | `31/01/2026, 28/02/2026` (nenhuma após o fim) |
| Conta com início futuro | `[]` no período anterior ao início |

### Testes de CRUD e persistência
- Criação de conta semanal pela interface: salva com `startDate`, `dueDate`, `dueDay`, `frequency` e `paidOccurrences`.
- Edição de semanal para mensal: campos recarregados corretamente e ocorrências recalculadas.
- Exclusão com confirmação: conta removida da tela e do `localStorage`.
- Marcar como pago: `paidOccurrences` passou de `[]` para `["2026-12-20"]`; card e tabela atualizados.
- Desmarcar: voltou para `[]`.
- Persistência após recarregar a página: pagamento e dados da conta mantidos.
- Conta encerrada: badge "ENCERRADA", "Sem próximo vencimento" e ausência na tabela de próximos vencimentos.
- Conta de teste criada durante a auditoria foi excluída ao final; os dados originais do usuário foram preservados.

### Observação sobre a conta "Aluguel"
A conta padrão "Aluguel" já vinha com `status: "paid"` no armazenamento antigo. A migração converteu esse estado para a ocorrência do mês corrente em `paidOccurrences`. Isso é intencional e preserva a informação existente; não é dado de teste.

---

## 3. Modal de transação — perda de foco (prioridade alta)

### Causa exata
Em `frontend/src/components/common/Modal.jsx`:

```jsx
useEffect(() => {
  if (!isOpen) return
  previousActiveElement.current = document.activeElement
  document.body.style.overflow = 'hidden'
  modalRef.current?.focus() // <-- roubava o foco a cada re-execução
  // ...
  return () => { /* ... */ }
}, [isOpen, onClose]) // <-- onClose instável
```

As páginas fazem `onClose={() => setIsModalOpen(false)}`. A cada tecla, o estado do formulário mudava, a página re-renderizava, uma nova função `onClose` era criada, o efeito era limpo e executado de novo, e `modalRef.current?.focus()` movia o foco do input para o container do modal. Por isso a digitação parava após o primeiro caractere.

### Correção
- `onCloseRef` mantém o callback atualizado em um efeito separado.
- O efeito principal agora depende apenas de `[isOpen]`.
- O handler de `Escape` usa `onCloseRef.current?.()`.
- O foco inicial no container (`tabIndex="-1"`), o focus trap e a restauração do foco ao fechar foram preservados.

### Espaçamento do modal
- `.form-group` com `gap` consistente entre label, input e mensagem de erro.
- `.form-grid-2` para Valor/Data lado a lado no desktop e empilhados em telas pequenas.
- Rodapé (`card-footer`) com margem superior e alinhamento à direita.
- `Observações` passou a usar `<textarea>` real, com altura e padding corretos.

### Testes
- Digitação caractere por caractere em **Descrição**: foco permaneceu no campo; valor final `Teste foco modal 123`.
- Digitação em **Valor**: foco permaneceu; valor final `250.7500`.
- Digitação em **Observações**: foco permaneceu no `TEXTAREA`; valor final `OK`.
- Data, Tipo e Categoria selecionados sem perda de foco.
- Salvar: transação persistida no `localStorage` e linha exibida na tabela.
- Cancelar: modal fecha e o foco volta ao botão "Nova movimentação".
- Reabrir: formulário limpo, data local correta (`2026-12-13`).
- Excluir a transação de teste: removida da tabela e do armazenamento.

---

## 4. Modal de categoria

### Problemas
- Tooltips dos ícones apareciam apenas no hover do mouse, não no foco por teclado.
- Label "Tipo" e seletor sem espaçamento consistente.
- Três opções de tipo apertadas em uma única linha.
- Picker de ícones semgrade responsiva.
- Ícones antigos em emoji, inconsistentes com os ícones Lucide.

### Correções
- `Tooltip.jsx` reescrito com portal, posicionamento por coordenadas da viewport, hover e foco por teclado, `aria-describedby` e seta corrigida.
- Seletor de tipo em grid `repeat(3, minmax(0, 1fr))`, com `gap`; em telas ≤ 520 px vira uma coluna e os itens ficam alinhados à esquerda.
- Picker de ícones com `repeat(auto-fit, minmax(48px, 1fr))` e tooltips em cada ícone.
- Ícones Lucide com mapeamento dos emojis legados das categorias existentes.
- Removido `<style jsx>` inválido.

### Testes
- Hover no ícone "Dinheiro": tooltip visível com o texto correto.
- Foco por teclado no mesmo ícone: tooltip visível e `aria-describedby` apontando para o elemento.
- Desktop: três opções de tipo com ~164,7 px cada e 8 px de espaçamento.
- Mobile (320 px): opções empilhadas, sem overflow.
- Seleção de tipo, cor e ícone preservada; cancelar fecha o modal sem erros.

---

## 5. Sidebar

### Problemas
- Espaço entre o logo "Monevo" e o primeiro item era pequeno demais.
- Ícones de navegação em SVG inline com atributos inválidos (`strokewidth`).
- Itens de menu não eram botões nativos, prejudicando teclado e leitores de tela.
- Ao navegar no mobile, o drawer não fechava.
- Alinhamento dos ícones no estado recolhido não era consistente.

### Correções
- `margin-bottom` do cabeçalho trocado de `--space-9` (inexistente) para `--space-10` (40 px).
- Ícones substituídos por componentes Lucide React.
- Itens de menu convertidos em `<button type="button">` dentro de `<li>`, com `aria-label` e `aria-current="page"`.
- Botão de recolher/expandir usa apenas `ChevronLeft`/`ChevronRight` (sem rotação por CSS).
- `MainLayout` fecha o drawer mobile ao navegar.
- Conteúdo principal no mobile recebe padding superior para não ficar sob o botão fixo de menu.

### Testes
- Distância entre cabeçalho e primeiro item: 40 px.
- Expandida: 250 px de largura; ícones e textos alinhados.
- Recolhida: 72 px de largura, nav com 47 px, itens com 47 px; centro do ícone = centro do botão (35,5 px); toggle centralizado.
- Os 8 itens expõem nomes acessíveis corretos (`Dashboard`, `Movimentações`, ..., `Configurações`).
- Navegação por teclado e `aria-current` funcionando.
- Sem overflow horizontal em 320 px.

---

## 6. Campo de busca em Movimentações

### Causa
A classe `.search-input` estava aplicada ao grupo inteiro (label + input). O ícone de lupa, posicionado de forma absoluta, era relativo ao grupo e cobria o label "Buscar".

### Correção
- `.search-input` passou a envolver apenas o input e o ícone.
- Label "Buscar" fora do wrapper posicionado.
- Input com `padding-left: 40px` para não ficar sob a lupa.
- Regras de flex para ocupar a linha no desktop e 100% da largura no mobile.
- `min-width: 0` em telas pequenas para eliminar overflow.

### Testes
- Desktop: label em cima, input abaixo, 8 px entre eles; ícone dentro do input; sem sobreposição.
- Mobile (320 px): grupo com 254 px, input com 254 px, padding esquerdo de 40 px, sem overflow horizontal.
- Busca por "Aluguel" em novembro/2026: exatamente 1 linha correta (Aluguel, Moradia).
- Busca por texto inexistente: estado vazio "Nenhuma movimentação encontrada" com orientação e botão de adicionar.
- Limpar a busca: lista completa restaurada.

---

## 7. Validação de formulários

### Problema
Os formulários tinham validação customizada, mas os campos com `required` faziam a validação nativa do navegador bloquear o `onSubmit` antes de o React executar `validateForm()`. Resultado: as mensagens inline nunca apareciam; o usuário via apenas o balão nativo do navegador.

### Correção
- Adicionado `noValidate` aos formulários de:
  - `Transactions.jsx`
  - `recurring-bills/RecurringBillsPage.jsx`
  - `categories/Categories.jsx`
  - `budgets/Budgets.jsx`
  - `goals/Goals.jsx`
- A validação customizada passou a exibir mensagens inline com `role="alert"`, `aria-invalid` e `aria-describedby` (já suportados pelo componente `Input`).

### Testes
- Conta recorrente vazia: "Informe a descrição", "Informe um valor válido", "Dia deve ser entre 1 e 31".
- Data final anterior à inicial: mensagem adicional "A data final deve ser posterior à data de início".
- Movimentação vazia: "Informe a descrição", "Informe um valor válido", "Selecione uma categoria".
- Nenhum erro no console durante as validações.

---

## 8. Outros ajustes relevantes

- **Data padrão da transação:** `new Date().toISOString().split('T')[0]` gerava `2026-12-14` às 23h13 em America/Sao_Paulo. Substituído por `getTodayString()` com ano/mês/dia locais.
- **SVGs inválidos:** atributos `strokewidth` substituídos por ícones Lucide em Transactions, Categories, Budgets, Goals, ExpenseChart, BudgetProgress e Sidebar.
- **Menu mobile:** fecha automaticamente ao selecionar uma página.
- **Padding mobile:** conteúdo principal não fica mais sob o botão fixo de abrir menu.
- **Página de teste temporária:** `public/layout-test.html` foi criada apenas para medições de layout e removida ao final.

---

## 9. Arquivos modificados/criados

### Núcleo das correções
| Arquivo | Alteração |
|---|---|
| `frontend/src/services/dataService.js` | Helpers de recorrência, normalização/migração, 6 frequências, `paidOccurrences`, `getUpcoming`, `getNextOccurrence`, `getOccurrences`, defaults com `startDate`/`endDate`. |
| `frontend/src/components/common/Modal.jsx` | Correção da perda de foco com `onCloseRef` e efeito `[isOpen]`; ícone Lucide `X`. |
| `frontend/src/components/common/Tooltip.jsx` | Portal, hover + foco, posicionamento, `aria-describedby`. |
| `frontend/src/pages/recurring-bills/RecurringBillsPage.jsx` | Página reescrita, CRUD, ocorrências, pagamento, validação, `noValidate`. |
| `frontend/src/components/recurring-bills/RecurringBills.jsx` | Lista do Dashboard com guarda de data inválida e texto vazio correto. |
| `frontend/src/pages/Dashboard.jsx` | Uso de ocorrências reais, filtro do mês corrente, integração com `getUpcoming`. |
| `frontend/src/pages/Transactions.jsx` | Busca, formulário, textarea, validação, `noValidate`, data local. |
| `frontend/src/pages/categories/Categories.jsx` | Modal, tooltips, seletor de tipo, picker de ícones, `noValidate`. |
| `frontend/src/components/layout/Sidebar.jsx` | Lucide, botões acessíveis, espaçamento, estado recolhido. |
| `frontend/src/components/layout/MainLayout.jsx` | Fecha drawer mobile ao navegar. |
| `frontend/src/App.css` | Sidebar, busca, modal, tipo/ícones, contas recorrentes, responsividade e padding mobile. |
| `frontend/src/pages/budgets/Budgets.jsx` | `noValidate` e ajustes de formulário. |
| `frontend/src/pages/goals/Goals.jsx` | `noValidate` e ajustes de formulário. |
| `frontend/src/pages/settings/Settings.jsx` | Ajustes de formulário e layout. |

### Componentes e estilos de apoio
- `frontend/src/components/common/`: `Button.jsx`, `Card.jsx`, `Badge.jsx`, `Input.jsx`, `index.js`.
- `frontend/src/components/dashboard/`: `StatCard.jsx`, `ExpenseChart.jsx`, `BudgetProgress.jsx`, `index.js`.
- `frontend/src/components/investments/InvestmentCharts.jsx`.
- `frontend/src/components/layout/index.js`, `frontend/src/components/recurring-bills/index.js`.
- `frontend/src/pages/budgets/`, `goals/`, `settings/`, `investments/` (páginas).
- `frontend/src/styles/design-tokens.css`, `frontend/src/index.css`, `frontend/src/App.jsx`, `frontend/src/pages/PageContent.jsx`.
- `frontend/src/utils/formatters.js`.
- `frontend/src/components/RecurringBills.jsx` e `frontend/src/components/Sidebar.jsx` permanecem no repositório, mas não são importados pelas páginas novas (candidatos a limpeza futura).
- `frontend/package.json` / `frontend/package-lock.json`: dependência `lucide-react`.
- `frontend/public/icons.svg`: sprite atualizado.

**Nenhum arquivo de backend, API, autenticação, Prisma ou banco foi alterado.**

---

## 10. Verificação final

### Build
Comando executado em `frontend/`:

```bash
npm run build
```

Resultado:

```text
✓ 2240 modules transformed.
dist/index.html                   0.45 kB │ gzip:  0.29 kB
dist/assets/index-1KLrVrAU.css   43.05 kB │ gzip:  6.95 kB
dist/assets/index-CsJsufaR.js   318.07 kB │ gzip: 92.78 kB
✓ built in 903ms
```

Saída: **exit 0**.

### Lint
Comando executado em `frontend/`:

```bash
npm run lint
```

Resultado: **0 erros, 21 avisos** (detalhados na seção de pendências). O lint não bloqueia o build.

### Navegador
Testes realizados no app em `http://localhost:5173/`:

- Dashboard, Movimentações, Orçamentos, Metas, Investimentos, Categorias, Contas recorrentes e Configurações carregam sem erros no console.
- Todos os 8 itens da sidebar expõem nomes acessíveis e `aria-current`.
- Nenhum erro de runtime após o crash inicial.
- Testes de digitação contínua, CRUD, pagamento, busca, validação, tooltips e colapso da sidebar concluídos.

---

## 11. Pendências e observações

1. **Avisos de lint (não bloqueantes):** 21 avisos, principalmente:
   - `Date` chamado durante render em componentes de recorrência, orçamentos, metas e transações;
   - `setState` dentro de efeito no `Tooltip.jsx`;
   - avisos de imutabilidade/`exhaustive-deps` em `loadData`/`loadSettings` recursivos;
   - parâmetros e variáveis não utilizados em `InvestmentCharts.jsx`.
   Nenhum afeta o comportamento atual; são candidatos a limpeza técnica.
2. **Página de Investimentos:** continua sendo placeholder ("Página em desenvolvimento"), fora do escopo solicitado.
3. **Dados de exemplo:** as transações padrão estão em novembro/2026. Como a data atual é 13/12/2026, o Dashboard em dezembro mostra zero transações até que o período seja alterado ou novas movimentações sejam criadas. Não é bug de código.
4. **Componentes legados duplicados:** `frontend/src/components/Sidebar.jsx` e `frontend/src/components/RecurringBills.jsx` não são mais importados, mas permanecem no repositório. Podem ser removidos em uma limpeza futura.
5. **Commits:** nenhum commit foi criado. Todas as alterações estão na árvore de trabalho para revisão.
6. **Dados de teste:** a conta "Aluguel teste", a transação "Teste foco modal 123" e a conta "Conta encerrada teste" foram removidas; os registros originais foram preservados.

---

## 12. Como executar

```bash
cd frontend
npm install
npm run dev
```

Aplicação: `http://localhost:5173/`

Verificações:

```bash
npm run build
npm run lint
```
