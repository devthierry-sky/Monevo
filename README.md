# Monevo

\<p align="center">   \<strong>Your Money. Your Control.\</strong> \</p>

\<p align="center">   Uma aplicação de gerenciamento financeiro pessoal desenvolvida para simplificar o controle das finanças, organizar movimentações e oferecer uma visão clara da vida financeira. \</p>

\<p align="center">   \<img src="[https://img.shields.io/badge/Status-Em%20desenvolvimento-1F6FEB?style=for-the-badge](https://img.shields.io/badge/Status-Em%20desenvolvimento-1F6FEB?style=for-the-badge)" alt="Status: Em desenvolvimento">   \<img src="[https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge&logo=react&logoColor=black](https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge\&logo=react\&logoColor=black)" alt="React">   \<img src="[https://img.shields.io/badge/Backend-Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white](https://img.shields.io/badge/Backend-Node.js-339933?style=for-the-badge\&logo=nodedotjs\&logoColor=white)" alt="Node.js">   \<img src="[https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white](https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=for-the-badge\&logo=postgresql\&logoColor=white)" alt="PostgreSQL"> \</p>

---

## Sobre o projeto

O **Monevo** é uma aplicação web de gerenciamento financeiro pessoal, criada para centralizar e facilitar o acompanhamento das finanças em um único ambiente.

A proposta é oferecer uma plataforma intuitiva na qual seja possível acompanhar receitas, despesas, investimentos, contas recorrentes, orçamentos e metas financeiras, além de visualizar indicadores que ajudam a compreender melhor a situação financeira.

O projeto também representa uma etapa importante da minha jornada como desenvolvedor Full Stack, permitindo aplicar conhecimentos de desenvolvimento Front-End, Back-End, bancos de dados, APIs REST, integração de serviços e arquitetura de software.

O desenvolvimento é realizado de forma incremental, priorizando organização, experiência do usuário, integridade dos dados e facilidade de manutenção.

## Funcionalidades

### Dashboard

- Painel com visão geral da situação financeira.
- Indicadores de saldo, receitas, despesas e investimentos.
- Comparação financeira entre períodos.
- Acompanhamento de limites e orçamentos.
- Visualização de informações relevantes do mês selecionado.

### Movimentações financeiras

- Cadastro e gerenciamento de movimentações.
- Separação entre receitas, despesas e investimentos.
- Pesquisa por descrição, observações e categoria.
- Filtros por tipo, categoria, período e valor.
- Ordenação dos registros.
- Histórico de movimentações.

### Categorias

- Criação, edição e gerenciamento de categorias.
- Separação de categorias por tipo de movimentação.
- Identificação visual por cores.
- Proteção da integridade dos registros associados.

### Contas recorrentes

- Cadastro de contas recorrentes.
- Diferentes frequências de recorrência.
- Acompanhamento de vencimentos.
- Registro de pagamentos.
- Histórico de ocorrências.
- Gerenciamento de contas futuras.

### Investimentos

- Dashboard dedicado aos investimentos.
- Acompanhamento de ativos.
- Registro de aportes.
- Indicadores de desempenho.
- Gráficos de evolução patrimonial e alocação.
- Consulta de dados de mercado, quando disponíveis.

### Orçamentos

- Definição de limites por categoria.
- Acompanhamento de gastos.
- Indicadores de utilização dos limites.
- Identificação de situações normais, próximas do limite e excedidas.
- Histórico de acompanhamento.

### Metas financeiras

- Criação e gerenciamento de metas.
- Acompanhamento do progresso.
- Registro de contribuições.
- Visualização da evolução dos objetivos.

### Calendário financeiro

- Visualização de eventos financeiros.
- Acompanhamento de vencimentos.
- Identificação de movimentações previstas e realizadas.
- Organização dos compromissos financeiros.

### Recursos adicionais

- Central de notificações.
- Ocultação de valores financeiros.
- Atalhos de teclado.
- Estados vazios e indicadores de carregamento.
- Mensagens de confirmação e feedback.
- Exportação de dados e relatórios financeiros.

> Algumas funcionalidades ainda estão em evolução e podem passar por ajustes durante o desenvolvimento.

## Tecnologias

O Monevo utiliza tecnologias modernas do ecossistema JavaScript para construir uma aplicação Full Stack.

### Front-End

| Tecnologia | Utilização                          |
| ---------- | ----------------------------------- |
| HTML5      | Estrutura da aplicação              |
| CSS3       | Estilização e responsividade        |
| JavaScript | Lógica da aplicação                 |
| React      | Construção da interface             |
| Vite       | Ambiente de desenvolvimento e build |

### Back-End

| Tecnologia | Utilização                           |
| ---------- | ------------------------------------ |
| Node.js    | Ambiente de execução                 |
| Express.js | Construção da API REST               |
| Prisma ORM | Modelagem e acesso ao banco de dados |

### Banco de dados

| Tecnologia | Utilização                |
| ---------- | ------------------------- |
| PostgreSQL | Banco de dados relacional |

### Ferramentas e serviços

- Git e GitHub — versionamento e gerenciamento do código.
- REST API — comunicação entre cliente e servidor.
- brapi.dev — consulta de dados de mercado para ativos compatíveis.
- Banco Central do Brasil (SGS) — consulta de indicadores econômicos.

## Arquitetura

O projeto está organizado em duas aplicações independentes:

```text
Monevo/
│
├── frontend/
│   └── Aplicação React + Vite
│
├── backend/
│   └── API Node.js + Express
│
└── README.md
```

O Front-End é responsável pela interface e pela experiência do usuário.

O Back-End concentra a lógica de servidor, endpoints da API, regras de negócio e acesso aos dados por meio do Prisma ORM.

A arquitetura foi planejada para manter as responsabilidades separadas e permitir a evolução independente das aplicações.

**Estado atual da persistência:** o frontend utiliza `localStorage` para armazenar os dados localmente no navegador. O backend já possui uma estrutura inicial com Express, Prisma e PostgreSQL, mas a integração completa entre as aplicações ainda está em desenvolvimento.

## Identidade visual

O Monevo utiliza uma interface baseada em tema escuro, com foco em legibilidade, organização e simplicidade.

A identidade visual utiliza:

- Fundo escuro para reduzir distrações.
- Superfícies e bordas discretas para separar componentes.
- Azul para ações e elementos de destaque.
- Verde para indicadores positivos.
- Vermelho para despesas e alertas.
- Cinza para informações secundárias.

A interface também considera responsividade e acessibilidade, buscando manter uma experiência consistente em diferentes tamanhos de tela.

## Como executar o projeto

### Pré-requisitos

Antes de executar o projeto, é necessário ter instalado:

- Node.js
- npm
- Git
- PostgreSQL (para trabalhar com o backend)

### 1. Clonar o repositório

```bash
git clone <URL_DO_REPOSITORIO>
cd Monevo
```

### 2. Executar o Front-End

```bash
cd frontend
npm install
npm run dev
```

O Vite disponibilizará o endereço local da aplicação no terminal, geralmente:

```text
http://localhost:5173
```

### 3. Executar o Back-End

Em outro terminal:

```bash
cd backend
npm install
npm run dev
```

A API estará disponível na porta configurada no projeto.

Para utilizar o backend com o PostgreSQL, configure as variáveis de ambiente necessárias no arquivo `.env`, conforme a configuração atual do projeto.

> A integração entre frontend e backend ainda está em desenvolvimento. Portanto, executar as duas aplicações não significa que os dados já estejam sendo compartilhados entre elas.

## Objetivos de desenvolvimento

O Monevo também funciona como um projeto prático de aprendizado e evolução técnica.

Entre os principais objetivos estão:

- Aprofundar conhecimentos em React e JavaScript.
- Desenvolver interfaces organizadas e responsivas.
- Aplicar boas práticas de arquitetura Front-End.
- Construir APIs REST com Node.js e Express.
- Trabalhar com PostgreSQL e modelagem relacional.
- Utilizar Prisma ORM para gerenciamento de dados.
- Implementar autenticação e controle de acesso.
- Desenvolver regras de negócio para operações financeiras.
- Trabalhar com integração de APIs externas.
- Aplicar versionamento e boas práticas de desenvolvimento.

## Próximas etapas

O desenvolvimento segue um planejamento incremental.

Entre as próximas etapas estão:

- [ ] Finalização das funcionalidades do Front-End.
- [ ] Conclusão das categorias personalizadas.
- [ ] Finalização da exportação de relatórios em Excel.
- [ ] Integração completa entre Front-End e Back-End.
- [ ] Persistência dos dados no PostgreSQL.
- [ ] Implementação de autenticação.
- [ ] Validação e tratamento de dados na API.
- [ ] Testes automatizados.
- [ ] Melhorias contínuas de segurança e desempenho.

## Status do projeto

**Em desenvolvimento ativo.**

O Monevo está evoluindo de uma aplicação inicialmente focada na interface para uma solução Full Stack, com separação entre cliente, servidor e banco de dados.

As funcionalidades são desenvolvidas, testadas e aprimoradas gradualmente.

---

\<p align="center">
&#x20; \<strong>Desenvolvido por Thierry Barreto\</strong>
\</p>

\<p align="center">
&#x20; Estudante de Análise e Desenvolvimento de Sistemas\<br>
&#x20; Desenvolvedor Full Stack em formação
\</p>

\<p align="center">
&#x20; \<sub>Monevo — Your Money. Your Control.\</sub>
\</p>
