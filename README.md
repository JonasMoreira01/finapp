# FinApp — Controle Financeiro Pessoal

PWA mobile-first para lançar e acompanhar gastos, integrado ao Supabase.

---

## Funcionalidades

- ✅ Lançamento rápido de entradas e saídas (3–4 toques)
- ✅ Suporte a débito, crédito, Pix e dinheiro
- ✅ Dashboard com resumo mensal, saldo e gastos por categoria
- ✅ Alertas de orçamento mensal, fatura do cartão e limite por categoria
- ✅ Histórico com filtro por categoria
- ✅ Exportação para `.xlsx` (Google Sheets)
- ✅ PWA instalável na tela inicial do celular

---

## Configuração (≈10 minutos)

### 1. Criar conta no Supabase (gratuito)

1. Acesse [supabase.com](https://supabase.com) e crie uma conta
2. Clique em **New project**
3. Escolha nome e senha (guarde a senha)
4. Aguarde o projeto inicializar (~2 min)

### 2. Criar as tabelas

1. No painel do Supabase, vá em **SQL Editor**
2. Clique em **New query**
3. Cole o conteúdo do arquivo `supabase_setup.sql`
4. Clique em **Run**

Você verá as tabelas criadas em **Table Editor**.

### 3. Pegar as credenciais

1. No painel do Supabase, vá em **Project Settings → API**
2. Copie:
   - **Project URL** (parece com `https://abcxyz.supabase.co`)
   - **anon public key** (chave longa)

### 4. Configurar o app

Abra o arquivo `js/db.js` e substitua as duas primeiras linhas:

```javascript
const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';   // ← sua URL
const SUPABASE_KEY = 'eyJ...SUA_CHAVE_ANON...';           // ← sua chave
```

### 5. Hospedar no GitHub Pages

1. Crie um repositório no GitHub (pode ser privado)
2. Suba todos os arquivos da pasta `finapp/`
3. Vá em **Settings → Pages**
4. Em **Source**, selecione `main` / `root`
5. Aguarde ~1 minuto — o app estará em `https://SEU-USUARIO.github.io/REPO/`

### 6. Instalar no celular

**Android (Chrome):**  
Abra o link → menu ⋮ → *Adicionar à tela inicial*

**iPhone (Safari):**  
Abra o link → botão compartilhar ↑ → *Adicionar à Tela de Início*

---

## Estrutura do projeto

```
finapp/
├── index.html          # Shell do PWA
├── manifest.json       # Configurações do app (nome, ícones)
├── sw.js               # Service Worker (modo offline)
├── supabase_setup.sql  # Script SQL para criar as tabelas
├── css/
│   └── style.css       # Tema escuro mobile-first
└── js/
    ├── db.js           # Toda a comunicação com o Supabase
    ├── ui.js           # Renderização das telas
    └── app.js          # Lógica principal e navegação
```

---

## Personalizar

### Adicionar categoria
Na aba **Config** do app, role até Categorias e use o formulário no final.

### Ajustar orçamento
Na aba **Config**, seção *Orçamento e alertas*.

### Limite por categoria
Na aba **Config**, seção *Categorias* — campo "Limite R$" ao lado de cada categoria.

### Múltiplos cartões
No banco de dados (Supabase → Table Editor → cartoes), adicione novas linhas com nome, limite, dia de fechamento e dia de vencimento.

---

## Segurança

A `anon key` do Supabase é segura para uso em apps frontend — ela só permite o que as políticas do banco autorizam. Como o banco está sem RLS ativo por padrão, **qualquer um com a URL + chave pode ler/escrever**. Para uso pessoal com URL privada isso é aceitável. Se quiser proteger, descomente as linhas de RLS no final do `supabase_setup.sql` e configure as políticas no painel.

---

## Exportar para Google Sheets

No **Histórico**, clique no botão **⬇ .xlsx** para baixar os lançamentos do mês. No Google Drive: *Novo → Fazer upload* — o Sheets abre e mantém todos os dados.

---

## Autenticação (Magic Link)

O app usa **magic link** do Supabase Auth — sem senha. Quando você acessa o app:

1. Informa seu e-mail
2. Recebe um link no e-mail
3. Clica no link → entra automaticamente

A sessão persiste no celular (não precisa fazer login a cada uso). O botão **Sair** fica na aba Config.

### Como o RLS protege seus dados

Com Row Level Security ativo, mesmo que alguém descubra sua `anon key`, **não consegue ler nem gravar nada** — o banco exige um token de sessão válido e retorna apenas os dados do usuário autenticado. Cada registro no banco tem um `user_id` que é validado automaticamente pelo Supabase em toda operação.

### Primeiro acesso

Na primeira vez que você fizer login, o banco cria automaticamente:
- As categorias padrão (Moradia, Alimentação, Transporte, etc.)
- Um cartão de crédito de exemplo
- As configurações padrão de orçamento

Isso acontece via trigger no Supabase — você não precisa fazer nada.

### Configurar URL de redirecionamento no Supabase

Para o magic link funcionar corretamente, adicione a URL do seu app:

1. Supabase → **Authentication → URL Configuration**
2. Em **Redirect URLs**, adicione: `https://SEU-USUARIO.github.io/SEU-REPO/`
3. Salve
# finapp
