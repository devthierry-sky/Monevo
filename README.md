# Monevo

<p align="center">
  <strong>Your Money. Your Control.</strong>
</p>

<p align="center">
  Um gerenciador financeiro pessoal desenvolvido para centralizar receitas, despesas e investimentos, proporcionando uma visão organizada e clara da vida financeira.
</p>

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="45" alt="React" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg" width="45" alt="JavaScript" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitejs/vitejs-original.svg" width="45" alt="Vite" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="45" alt="Node.js" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/express/express-original.svg" width="45" alt="Express" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="45" alt="PostgreSQL" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/prisma/prisma-original.svg" width="45" alt="Prisma" />
</p>

<p align="center">
  <sub>React · JavaScript · Vite · Node.js · Express · PostgreSQL · Prisma</sub>
</p>

---

## Sobre o projeto

O **Monevo** é uma aplicação web de gerenciamento financeiro pessoal, desenvolvida com o propósito de simplificar a organização e o acompanhamento das finanças em um único ambiente.

A plataforma reúne recursos para gerenciamento de receitas, despesas, investimentos, contas recorrentes, orçamentos e metas financeiras. Por meio de indicadores, gráficos e relatórios, busca proporcionar uma visão mais clara sobre a movimentação e a utilização dos recursos financeiros.

Além de ser uma ferramenta de organização pessoal, o Monevo também representa um projeto prático de desenvolvimento Full Stack, permitindo aplicar conhecimentos de arquitetura de software, desenvolvimento de interfaces, APIs REST, bancos de dados relacionais e integração de serviços externos.

O projeto é desenvolvido de forma incremental, priorizando organização, consistência dos dados, usabilidade e facilidade de manutenção.

## Funcionalidades

### Dashboard financeiro
- Visão geral da situação financeira.
- Indicadores de receitas, despesas, saldo e investimentos.
- Comparação entre períodos.
- Acompanhamento de orçamentos.
- Visualização de movimentações recentes.
- Seleção de períodos para análise financeira.

### Movimentações
- Cadastro e gerenciamento de receitas e despesas.
- Registro de investimentos.
- Histórico de movimentações.
- Pesquisa por descrição, observações e categoria.
- Filtros por tipo, categoria, período e valor.
- Ordenação dos registros.
- Exportação de relatórios financeiros em Excel.

### Categorias
- Criação e edição de categorias personalizadas.
- Separação por tipo de movimentação.
- Identificação visual por cores.
- Exclusão de categorias com gerenciamento dos registros associados.
- Preservação do histórico financeiro durante alterações.

### Contas recorrentes
- Cadastro e gerenciamento de contas.
- Diferentes frequências de recorrência.
- Acompanhamento de vencimentos.
- Registro e controle de pagamentos.
- Histórico de ocorrências.
- Suporte a valores fixos e variáveis por ocorrência.

### Investimentos
- Dashboard dedicado à carteira de investimentos.
- Cadastro e acompanhamento de ativos.
- Registro de aportes.
- Indicadores de desempenho.
- Gráficos de evolução patrimonial e alocação.
- Consulta de cotações e indicadores econômicos, quando disponíveis.

### Orçamentos
- Definição de limites por categoria.
- Acompanhamento de despesas.
- Indicadores de utilização dos limites.
- Alertas de aproximação ou ultrapassagem do orçamento.
- Histórico de acompanhamento.

### Metas financeiras
- Criação e gerenciamento de metas.
- Acompanhamento do progresso.
- Registro de contribuições.
- Visualização da evolução dos objetivos.

### Calendário e notificações
- Visualização de eventos financeiros.
- Acompanhamento de vencimentos.
- Identificação de movimentações previstas e realizadas.
- Notificações relacionadas a contas, orçamentos, metas e investimentos.

### Recursos adicionais
- Ocultação de valores financeiros.
- Atalhos de teclado.
- Estados vazios e indicadores de carregamento.
- Confirmações de ações e mensagens de feedback.
- Interface responsiva.
- Exportação de relatórios com indicadores, tabelas e gráficos.

> As funcionalidades são desenvolvidas gradualmente e podem passar por melhorias durante a evolução do projeto.

## Tecnologias utilizadas

O Monevo utiliza tecnologias do ecossistema JavaScript para estruturar suas aplicações Front-End e Back-End.

### Front-End

| Tecnologia | Aplicação |
|---|---|
| HTML5 | Estrutura da aplicação |
| CSS3 | Estilização e responsividade |
| JavaScript | Lógica e funcionalidades |
| React | Construção da interface |
| Vite | Desenvolvimento e build |
| Lucide React | Ícones da interface |

### Back-End

| Tecnologia | Aplicação |
|---|---|
| Node.js | Ambiente de execução |
| Express.js | Construção da API REST |
| Prisma ORM | Modelagem e acesso aos dados |

### Banco de dados

| Tecnologia | Aplicação |
|---|---|
| PostgreSQL | Banco de dados relacional |

### Integrações e ferramentas

- **Git e GitHub:** versionamento e gerenciamento do código.
- **REST API:** comunicação entre cliente e servidor.
- **brapi.dev:** consulta de dados de mercado para ativos compatíveis.
- **Banco Central do Brasil (SGS):** consulta de indicadores econômicos.
- **Excel (XLSX):** geração de relatórios financeiros.

## Arquitetura do projeto

O Monevo está organizado em aplicações independentes, separando as responsabilidades de interface, servidor e persistência.

```text
Monevo/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   └── package.json
│
├── backend/
│   ├── prisma/
│   ├── src/
│   └── package.json
│
├── docs/
│
└── README.md
```

**Front-End:** responsável pela interface, interação com o usuário, visualização dos dados e experiência de utilização.

**Back-End:** responsável pela API, processamento das requisições, regras de negócio e comunicação com o banco de dados.

**Banco de dados:** responsável pelo armazenamento persistente das informações financeiras.

### Estado atual da arquitetura

O frontend consome a API REST do backend, e o PostgreSQL é a fonte autoritativa dos dados financeiros (movimentações, categorias, orçamentos, metas, investimentos e contas recorrentes).

O `localStorage` é usado apenas para:

- preferências de interface (limite mensal padrão, ocultar valores);
- cache de cotações/CDI de serviços externos;
- a cópia legada dos dados financeiros, mantida até que o usuário conclua e reconcilie a migração em Configurações.

A migração dos dados locais é explícita, idempotente e não apaga a cópia local antes da reconciliação. Backup, importação, restauração e reset operam no servidor por meio das rotas `/api/maintenance`.

A API roda por padrão em `127.0.0.1:3001` (configurável por `HOST`/`PORT`). As rotas administrativas exigem o header `X-Monevo-Admin: true` e origem loopback. A documentação técnica completa (arquitetura, fluxos de migração/backup, endpoints administrativos, riscos de segurança e comandos) está em [`docs/arquitetura-e-operacoes.md`](docs/arquitetura-e-operacoes.md).

## Interface e identidade visual

O Monevo utiliza uma identidade visual baseada em tema escuro, priorizando legibilidade, organização e consistência entre as diferentes áreas da aplicação.

Principais características:

- Interface com tema escuro.
- Componentes organizados em cards e painéis.
- Azul para ações e elementos de destaque.
- Verde para indicadores positivos e receitas.
- Vermelho para despesas e alertas.
- Cinza para informações secundárias.
- Layout responsivo para diferentes tamanhos de tela.

## Como executar o projeto

### Pré-requisitos

- Node.js (o projeto foi validado com Node 24)
- npm
- Git
- PostgreSQL em execução

### 1. Clonar e instalar

```bash
git clone <URL_DO_REPOSITORIO>
cd Monevo
npm run install:all
```

### 2. Configurar o ambiente

- `backend/.env`: defina `DATABASE_URL` (obrigatório). Opcionais: `PORT`, `HOST`, `CORS_ORIGINS`, `MAINTENANCE_ALLOW_REMOTE`.
- `frontend/.env`: opcional, `VITE_API_URL=http://localhost:3001/api`.

Arquivos `.env` não devem ser versionados.

### 3. Preparar o banco

```bash
npm run db:migrate
```

### 4. Iniciar

Na raiz:

```bash
npm run dev
```

No Windows (PowerShell), o mesmo comando:

```powershell
npm run dev
```

O comando inicia backend e frontend juntos, exibe os endereços (`http://localhost:5173` e `http://127.0.0.1:3001/api`), avisa se o PostgreSQL estiver indisponível e encerra ambos com `Ctrl+C`.

Alternativa manual (dois terminais):

```bash
cd backend && npm run dev
cd frontend && npm run dev
```

### Backup e restauração

Em Configurações:

- **Exportar dados:** baixa um JSON com todas as entidades do servidor e as preferências locais.
- **Importar dados:** mescla um backup ao servidor (idempotente).
- **Restaurar:** substitui todos os dados; exige digitar `SUBSTITUIR` e permite baixar o backup atual antes.
- **Apagar tudo:** reset explícito do servidor, com confirmação.

A cópia legada no `localStorage` nunca é apagada automaticamente.

## Testes e qualidade

Na raiz:

```bash
npm test   # frontend + backend
npm run lint
npm run build
```

Ou individualmente:

```bash
cd frontend
npm test
npm run lint
npm run build

cd ../backend
npm test
```

- **Testes:** verificam comportamentos e regras da aplicação.
- **Lint:** identifica problemas e inconsistências no código.
- **Build:** verifica a compilação da aplicação para produção.
- **Testes de integração do backend:** exercitam as regras de domínio e a importação contra o PostgreSQL configurado, criando e removendo apenas registros descartáveis. Os fluxos destrutivos de `replace`/`reset` são testados dentro de transações revertidas.

O smoke test opcional frontend → backend (requer a API em execução) fica em `frontend/tests/integration/backend-smoke.mjs` e roda a partir de `frontend/`:

```bash
node tests/integration/backend-smoke.mjs
```

## Objetivos de desenvolvimento

O Monevo também funciona como um ambiente prático para aprofundar conhecimentos em desenvolvimento Full Stack.

Entre os principais objetivos estão:

- Aprimorar conhecimentos em React e JavaScript.
- Desenvolver interfaces responsivas e acessíveis.
- Aplicar boas práticas de arquitetura Front-End.
- Construir APIs REST com Node.js e Express.
- Trabalhar com PostgreSQL e modelagem relacional.
- Utilizar Prisma ORM para acesso aos dados.
- Implementar autenticação e controle de acesso.
- Desenvolver regras de negócio para operações financeiras.
- Integrar serviços e APIs externas.
- Aplicar boas práticas de versionamento, testes e manutenção.

## Próximas etapas

O desenvolvimento segue uma evolução incremental, com foco na conclusão da arquitetura Full Stack.

- [x] Estrutura inicial do Front-End.
- [x] Dashboard e gerenciamento financeiro.
- [x] Gerenciamento de categorias personalizadas.
- [x] Contas recorrentes com valores variáveis.
- [x] Exportação de relatórios em Excel.
- [x] Estrutura inicial do Back-End.
- [x] Integração entre Front-End e Back-End.
- [x] Persistência centralizada no PostgreSQL.
- [ ] Implementação de autenticação.
- [x] Validação e tratamento de dados na API.
- [x] Testes de integração.
- [ ] Melhorias contínuas de segurança e desempenho.

## Status

**Versão estável para uso pessoal local.**

O frontend e o backend estão integrados, o PostgreSQL é a fonte dos dados financeiros e os fluxos principais estão implementados e testados. A autenticação multiusuário permanece como evolução futura; por padrão a API escuta apenas em `127.0.0.1`.

---

<p align="center">
  <strong>Desenvolvido por Thierry Barreto</strong>
</p>

<p align="center">
  Estudante de Análise e Desenvolvimento de Sistemas<br>
  Desenvolvedor Full Stack em formação
</p>

<p align="center">
  <sub>Monevo — Your Money. Your Control.</sub>
</p>
