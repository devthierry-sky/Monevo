# Proposta de evolução do modelo de investimentos (frontend)

## Contexto

O modelo atual em `localStorage` (`monevo_investments`) guarda apenas:

```js
{
  id,
  name,
  type,        // "Renda Fixa", "Fundos", ...
  amount,      // valor aportado/registrado
  institution,
  date,
  notes
}
```

As movimentações do tipo `investment` guardam `amount`, `date`, `categoryId` e `notes`, mas não têm vínculo com uma posição de investimento.

Com esses campos é possível calcular **quanto foi aportado**, **a evolução dos aportes** e **a alocação por classe**. Não é possível calcular, de forma honesta:

- valor atual da carteira;
- lucro/prejuízo acumulado;
- rentabilidade acumulada;
- dividendos/proventos.

Por isso o dashboard desta rodada mostra esses indicadores como **dados indisponíveis**, em vez de inventar valores.

## Evolução proposta (compatível com o modelo atual)

### 1. Posição de investimento

Adicionar campos opcionais a `monevo_investments`:

```js
{
  ...atual,
  assetClass: 'renda-fixa' | 'renda-variavel' | 'fundos' | 'cripto' | 'outros',
  ticker: 'TESOURO-SELIC-2029',
  quantity: 2.5,
  averagePrice: 2000,
  currentPrice: 2100,
  currentValue: 5250,
  investedAmount: 5000,
  institution: 'XP Investimentos',
  liquidity: 'D+1',
  maturity: '2029-03-01',
  updatedAt: '2026-12-14T12:00:00.000Z'
}
```

Regras de cálculo:

- `currentValue` só é exibido quando `currentValue` existe ou quando `quantity * currentPrice` é calculável.
- `profitLoss = currentValue - investedAmount`.
- `returnPct = profitLoss / investedAmount * 100`.
- Sem `currentValue`/`currentPrice`, os três campos continuam como **dados indisponíveis**.

### 2. Operações (ledger)

Em vez de mutar `amount` a cada aporte, registrar operações:

```js
{
  id,
  investmentId,
  type: 'buy' | 'sell' | 'dividend' | 'contribution',
  quantity,
  price,
  amount,
  date,
  notes
}
```

No frontend atual, a primeira etapa é usar as movimentações existentes:

```js
// monevo_transactions
{
  ...atual,
  type: 'investment',
  investmentId: 'inv-1' // vínculo opcional, retrocompatível
}
```

Assim:

- registrar um aporte cria **somente** uma movimentação com `investmentId`;
- a posição em `monevo_investments` não é duplicada;
- o histórico de aportes é auditável e aparece em Movimentações;
- registros antigos sem `investmentId` continuam válidos e são tratados como aportes avulsos.

### 3. Proventos

Para dividendos, a evolução recomendada é:

- opção A: `type: 'dividend'` nas movimentações, com `investmentId`;
- opção B: lista `dividends: [{ date, amount, type }]` na posição.

O dashboard só exibirá o card de dividendos quando houver registros reais. Nesta rodada não há dados de proventos, então o card informa “Sem proventos registrados”.

### 4. Backend/API futura

Quando o backend entrar, os mesmos conceitos podem virar tabelas:

- `investments` (posição e metadados);
- `investment_operations` (compra, venda, aporte, provento);
- `investment_quotes` (preço atual por data, se houver integração de cotações).

A integração de cotações externas fica fora desta rodada e exige análise prévia de fonte, limites e tratamento de falhas.

## O que esta rodada implementa

- Cards de patrimônio investido, total aportado, resultado, rentabilidade, aportes do período e dividendos (com estado vazio).
- Gráfico de evolução do patrimônio **por aportes acumulados**, com seletor de período, legenda e tooltips.
- Gráfico de aportes mensais com período, total, comparação e tooltips.
- Donut de alocação por classe, com legenda, valores e percentuais.
- Lista “Meus investimentos” com valor aportado, participação, detalhes expansíveis e ação de aporte.
- Registro de novo investimento (posição) e de aporte vinculado a uma posição existente, sem duplicar registros.
- Estado explícito de “dados indisponíveis” para valor atual, lucro/prejuízo e rentabilidade.
