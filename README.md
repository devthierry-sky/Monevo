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

O frontend utiliza atualmente o `localStorage` para persistência local dos dados no navegador.

O backend já possui uma estrutura inicial desenvolvida com Node.js, Express, Prisma e PostgreSQL. Entretanto, a integração completa entre frontend e backend ainda está pendente.

A próxima etapa do projeto consiste em conectar as aplicações e estabelecer a persistência centralizada no PostgreSQL.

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

- [Node.js](https://nodejs.org/)
- npm
- [Git](https://git-scm.com/)
- PostgreSQL (necessário para trabalhar com o backend)

### 1. Clonar o repositório

```bash
git clone <URL_DO_REPOSITORIO>
cd Monevo
```

### 2. Executar o Front-End

Entre na pasta do frontend:

```bash
cd frontend
```

Instale as dependências:

```bash
npm install
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Por padrão, o Vite disponibiliza a aplicação em:

```text
http://localhost:5173
```

### 3. Executar o Back-End

Em outro terminal, na raiz do projeto:

```bash
cd backend
```

Instale as dependências:

```bash
npm install
```

Configure as variáveis de ambiente necessárias no arquivo `.env`, incluindo a conexão com o PostgreSQL.

Inicie o servidor:

```bash
npm run dev
```

A API utiliza a porta configurada no projeto, atualmente `3001`.

> A execução independente do frontend e do backend não significa que a integração entre eles esteja concluída.

## Testes e qualidade

O projeto utiliza verificações para reduzir erros e preservar o funcionamento das funcionalidades durante o desenvolvimento.

No frontend, os comandos disponíveis incluem:

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

- **Testes:** verificam comportamentos e regras da aplicação.
- **Lint:** identifica problemas e inconsistências no código.
- **Build:** verifica a compilação da aplicação para produção.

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
- [ ] Integração entre Front-End e Back-End.
- [ ] Persistência centralizada no PostgreSQL.
- [ ] Implementação de autenticação.
- [ ] Validação e tratamento de dados na API.
- [ ] Testes de integração.
- [ ] Melhorias contínuas de segurança e desempenho.

## Status

**Em desenvolvimento ativo.**

O Monevo está evoluindo de uma aplicação inicialmente focada na interface para uma solução Full Stack, com separação de responsabilidades entre cliente, servidor e banco de dados.

Cada etapa é desenvolvida e validada gradualmente, buscando construir uma aplicação organizada, consistente e funcional.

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
