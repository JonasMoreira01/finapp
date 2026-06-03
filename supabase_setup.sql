-- ============================================================
-- FINAPP — Script de configuração do Supabase (com Auth + RLS)
-- Execute no SQL Editor do seu projeto Supabase
-- ============================================================

-- 1. CATEGORIAS
create table if not exists categorias (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  nome       text not null,
  icone      text not null default '📦',
  cor        text not null default '#888888',
  limite_mes numeric(12,2),
  padrao     boolean default false,
  criado_em  timestamptz default now()
);

-- 2. CARTÕES
create table if not exists cartoes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete cascade,
  nome           text not null,
  limite         numeric(12,2),
  dia_fechamento int check (dia_fechamento between 1 and 31),
  dia_vencimento int check (dia_vencimento between 1 and 31),
  ativo          boolean default true,
  criado_em      timestamptz default now()
);

-- 3. TRANSAÇÕES
create table if not exists transacoes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete cascade,
  data         date not null default current_date,
  descricao    text,
  valor        numeric(12,2) not null check (valor > 0),
  tipo         text not null check (tipo in ('saida','entrada')),
  meio         text not null check (meio in ('dinheiro','debito','credito','pix')),
  categoria_id uuid references categorias(id) on delete set null,
  cartao_id    uuid references cartoes(id) on delete set null,
  criado_em    timestamptz default now()
);

-- 4. CONFIGURAÇÕES
create table if not exists configuracoes (
  user_id uuid references auth.users(id) on delete cascade,
  chave   text not null,
  valor   text not null,
  primary key (user_id, chave)
);

-- 5. ÍNDICES
create index if not exists idx_transacoes_user_data      on transacoes(user_id, data);
create index if not exists idx_transacoes_categoria      on transacoes(categoria_id);
create index if not exists idx_categorias_user           on categorias(user_id);
create index if not exists idx_cartoes_user              on cartoes(user_id);

-- ============================================================
-- 6. ROW LEVEL SECURITY — cada usuário vê apenas seus dados
-- ============================================================

alter table categorias    enable row level security;
alter table cartoes        enable row level security;
alter table transacoes     enable row level security;
alter table configuracoes  enable row level security;

-- Categorias
create policy "categorias: usuário vê as suas"
  on categorias for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Cartões
create policy "cartoes: usuário vê os seus"
  on cartoes for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Transações
create policy "transacoes: usuário vê as suas"
  on transacoes for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Configurações
create policy "configuracoes: usuário vê as suas"
  on configuracoes for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- 7. FUNÇÃO: popula dados iniciais para novo usuário
--    Chamada automaticamente no primeiro login
-- ============================================================

create or replace function criar_dados_iniciais()
returns trigger language plpgsql security definer as $$
begin
  -- Categorias padrão
  insert into categorias (user_id, nome, icone, cor, padrao) values
    (new.id, 'Moradia',     '🏠', '#3B6D11', true),
    (new.id, 'Alimentação', '🍽', '#BA7517', true),
    (new.id, 'Transporte',  '🚗', '#185FA5', true),
    (new.id, 'Saúde',       '💊', '#E24B4A', true),
    (new.id, 'Lazer',       '🎉', '#993556', true),
    (new.id, 'Educação',    '📚', '#534AB7', true),
    (new.id, 'Vestuário',   '👕', '#0F6E56', true),
    (new.id, 'Assinaturas', '📱', '#5F5E5A', true),
    (new.id, 'Outros',      '📦', '#888888', true);

  -- Cartão padrão
  insert into cartoes (user_id, nome, limite, dia_fechamento, dia_vencimento)
    values (new.id, 'Cartão Principal', 5000.00, 20, 27);

  -- Configurações padrão
  insert into configuracoes (user_id, chave, valor) values
    (new.id, 'orcamento_mensal',     '5000'),
    (new.id, 'alerta_orcamento_pct', '80'),
    (new.id, 'alerta_cartao_pct',    '75');

  return new;
end;
$$;

-- Trigger: dispara após o primeiro login / criação do usuário
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure criar_dados_iniciais();

-- ============================================================
-- Pronto! Siga o README para o próximo passo.
-- ============================================================
