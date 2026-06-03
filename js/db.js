// ── Configuração do Supabase ──────────────────────────────────────────────
const SUPABASE_URL = 'https://nicjtssgpprrguzwksnz.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5pY2p0c3NncHBycmd1endrc256Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0NDE1NzgsImV4cCI6MjA5NjAxNzU3OH0.RwHcnNj7H9RjWeX6GCPQ4sXxx70UjEo5n-2PsMCJ7u0';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// ── AUTH ──────────────────────────────────────────────────────────────────
async function getUsuarioAtual() {
  const { data: { user } } = await db.auth.getUser();
  return user;
}

async function enviarMagicLink(email) {
  const { error } = await db.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.href }
  });
  if (error) throw error;
}

async function logout() {
  const { error } = await db.auth.signOut();
  if (error) throw error;
}

// ── TRANSAÇÕES ────────────────────────────────────────────────────────────
async function buscarTransacoes(mes, ano) {
  const inicio = `${ano}-${String(mes).padStart(2,'0')}-01`;
  const fim    = new Date(ano, mes, 0).toISOString().split('T')[0];
  const { data, error } = await db
    .from('transacoes')
    .select('*, categorias(nome, icone, cor)')
    .gte('data', inicio)
    .lte('data', fim)
    .order('data', { ascending: false });
  if (error) throw error;
  return data;
}

async function inserirTransacao(t) {
  const user = await getUsuarioAtual();
  const { data, error } = await db.from('transacoes').insert([{ ...t, user_id: user.id }]).select();
  if (error) throw error;
  return data[0];
}

async function atualizarTransacao(id, campos) {
  const { data, error } = await db.from('transacoes').update(campos).eq('id', id).select();
  if (error) throw error;
  return data[0];
}

async function deletarTransacao(id) {
  const { error } = await db.from('transacoes').delete().eq('id', id);
  if (error) throw error;
}

// ── CATEGORIAS ────────────────────────────────────────────────────────────
async function buscarCategorias() {
  const { data, error } = await db.from('categorias').select('*').order('nome');
  if (error) throw error;
  return data;
}

async function inserirCategoria(cat) {
  const user = await getUsuarioAtual();
  const { data, error } = await db.from('categorias').insert([{ ...cat, user_id: user.id }]).select();
  if (error) throw error;
  return data[0];
}

async function atualizarLimiteCategoria(id, limite) {
  const { error } = await db.from('categorias').update({ limite_mes: limite }).eq('id', id);
  if (error) throw error;
}

async function deletarCategoria(id) {
  const { error } = await db.from('categorias').delete().eq('id', id);
  if (error) throw error;
}

// ── CARTÕES ───────────────────────────────────────────────────────────────
async function buscarCartoes() {
  const { data, error } = await db.from('cartoes').select('*').eq('ativo', true);
  if (error) throw error;
  return data;
}

async function atualizarCartao(id, campos) {
  const { error } = await db.from('cartoes').update(campos).eq('id', id);
  if (error) throw error;
}

// ── CONFIGURAÇÕES ─────────────────────────────────────────────────────────
async function buscarConfig(chave) {
  const { data } = await db.from('configuracoes').select('valor').eq('chave', chave).single();
  return data?.valor ?? null;
}

async function salvarConfig(chave, valor) {
  const user = await getUsuarioAtual();
  const { error } = await db.from('configuracoes').upsert({ user_id: user.id, chave, valor: String(valor) });
  if (error) throw error;
}

async function buscarTodasConfigs() {
  const { data } = await db.from('configuracoes').select('*');
  const obj = {};
  (data || []).forEach(r => obj[r.chave] = r.valor);
  return obj;
}

// ── RESUMO DO MÊS ─────────────────────────────────────────────────────────
async function calcularResumeMes(mes, ano) {
  const transacoes = await buscarTransacoes(mes, ano);
  const categorias = await buscarCategorias();
  const entradas   = transacoes.filter(t => t.tipo === 'entrada').reduce((s,t) => s + Number(t.valor), 0);
  const saidas     = transacoes.filter(t => t.tipo === 'saida').reduce((s,t) => s + Number(t.valor), 0);
  const credito    = transacoes.filter(t => t.tipo === 'saida' && t.meio === 'credito').reduce((s,t) => s + Number(t.valor), 0);
  const porCategoria = {};
  transacoes.filter(t => t.tipo === 'saida').forEach(t => {
    const id = t.categoria_id;
    if (!porCategoria[id]) porCategoria[id] = 0;
    porCategoria[id] += Number(t.valor);
  });
  return { entradas, saidas, credito, porCategoria, transacoes, categorias };
}
