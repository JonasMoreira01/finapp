// ── Estado global ─────────────────────────────────────────────────────────
const APP = {
  tela: 'dashboard',
  mes: new Date().getMonth() + 1,
  ano: new Date().getFullYear(),
  categorias: [],
  cartoes: [],
  configs: {},
  transacoes: [],
  editandoId: null,
  usuario: null,
};

// ── Inicialização ─────────────────────────────────────────────────────────
async function init() {
  if (SUPABASE_URL === 'COLE_SUA_URL_AQUI') {
    mostrarTelaConfig();
    return;
  }

  // Troca o token da URL por uma sessão antes de qualquer outra coisa
  if (window.location.hash.includes('access_token')) {
    try {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const access_token  = hashParams.get('access_token');
      const refresh_token = hashParams.get('refresh_token');
      if (access_token && refresh_token) {
        await db.auth.setSession({ access_token, refresh_token });
      }
    } catch(e) {
      console.error('Erro ao processar token:', e);
    }
    history.replaceState(null, '', window.location.pathname);
  }

  db.auth.onAuthStateChange(async (event, session) => {
    APP.usuario = session?.user ?? null;
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      await entrarNoApp();
    }
    if (event === 'SIGNED_OUT') {
      mostrarTelaLogin();
    }
  });

  showLoading(true);
  const usuario = await getUsuarioAtual();
  showLoading(false);

  if (usuario) {
    APP.usuario = usuario;
    await entrarNoApp();
  } else {
    mostrarTelaLogin();
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
}

// ── Fluxo de autenticação ─────────────────────────────────────────────────
function mostrarTelaLogin() {
  document.getElementById('tela-auth').style.display    = 'flex';
  document.getElementById('app-shell').style.display    = 'none';
  document.getElementById('login-email').value          = '';
  document.getElementById('login-status').textContent   = '';
  document.getElementById('login-status').className     = 'login-status';
}

function mostrarTelaConfig() {
  document.getElementById('tela-auth').style.display    = 'flex';
  document.getElementById('app-shell').style.display    = 'none';
  document.getElementById('login-status').textContent   = '⚙️ Configure SUPABASE_URL e SUPABASE_KEY em js/db.js';
  document.getElementById('login-status').className     = 'login-status erro';
  document.getElementById('login-form').style.display   = 'none';
}

async function entrarNoApp() {
  try {
    showLoading(true);
    document.getElementById('tela-auth').style.display = 'none';
    document.getElementById('app-shell').style.display = 'flex';
    [APP.categorias, APP.cartoes, APP.configs] = await Promise.all([
      buscarCategorias(), buscarCartoes(), buscarTodasConfigs()
    ]);
    await carregarDashboard();
    renderNavegacao();
  } catch(e) {
    console.error(e);
    mostrarTelaLogin();
  } finally {
    showLoading(false);
  }
}

async function fazerLogin() {
  const email = document.getElementById('login-email').value.trim();
  if (!email || !email.includes('@')) {
    setLoginStatus('Informe um e-mail válido.', 'erro');
    return;
  }
  const btn = document.getElementById('login-btn');
  btn.disabled    = true;
  btn.textContent = 'Enviando...';
  try {
    await enviarMagicLink(email);
    setLoginStatus('✉️ Link enviado! Verifique seu e-mail e clique no link para entrar.', 'ok');
    document.getElementById('login-email').value = '';
  } catch(e) {
    setLoginStatus('Erro ao enviar: ' + e.message, 'erro');
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Enviar link de acesso';
  }
}

function setLoginStatus(msg, tipo) {
  const el = document.getElementById('login-status');
  el.textContent = msg;
  el.className   = 'login-status ' + tipo;
}

async function fazerLogout() {
  if (!confirm('Sair da conta?')) return;
  try {
    await logout();
    // onAuthStateChange cuida do redirecionamento
  } catch(e) {
    mostrarToast('Erro ao sair', 'erro');
  }
}

// ── Navegação ─────────────────────────────────────────────────────────────
function navegar(tela) {
  APP.tela = tela;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tela === tela));
  document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === 'tela-' + tela));
  if (tela === 'dashboard') carregarDashboard();
  if (tela === 'historico') carregarHistorico();
  if (tela === 'config')    carregarConfig();
}

function renderNavegacao() {
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.addEventListener('click', () => navegar(b.dataset.tela));
  });
}

// ── Dashboard ─────────────────────────────────────────────────────────────
async function carregarDashboard() {
  try {
    showLoading(true);
    const res = await calcularResumeMes(APP.mes, APP.ano);
    APP.transacoes = res.transacoes;
    renderDashboard(res);
  } finally {
    showLoading(false);
  }
}

// ── Lançamento ────────────────────────────────────────────────────────────
function abrirLancamento(id = null) {
  APP.editandoId = id;
  let dados = null;
  if (id) dados = APP.transacoes.find(t => t.id === id);
  renderModalLancamento(dados);
  document.getElementById('modal-lancamento').classList.add('aberto');
}

function fecharLancamento() {
  document.getElementById('modal-lancamento').classList.remove('aberto');
  APP.editandoId = null;
}

async function salvarLancamento(form) {
  const valor = parseFloat(form.valor.replace(',','.'));
  if (!valor || valor <= 0) { mostrarToast('Informe um valor válido', 'erro'); return; }

  const payload = {
    data:         form.data,
    descricao:    form.descricao || null,
    valor,
    tipo:         form.tipo,
    meio:         form.meio,
    categoria_id: form.categoria_id || null,
    cartao_id:    form.meio === 'credito' ? (form.cartao_id || null) : null,
  };

  try {
    showLoading(true);
    if (APP.editandoId) {
      await atualizarTransacao(APP.editandoId, payload);
      mostrarToast('Lançamento atualizado ✓');
    } else {
      await inserirTransacao(payload);
      mostrarToast('Lançamento salvo ✓');
    }
    fecharLancamento();
    await carregarDashboard();
    if (APP.tela === 'historico') await carregarHistorico();
  } catch(e) {
    mostrarToast('Erro ao salvar: ' + e.message, 'erro');
  } finally {
    showLoading(false);
  }
}

async function excluirTransacao(id) {
  if (!confirm('Excluir este lançamento?')) return;
  try {
    await deletarTransacao(id);
    mostrarToast('Excluído ✓');
    APP.transacoes = APP.transacoes.filter(t => t.id !== id);
    await carregarDashboard();
    if (APP.tela === 'historico') await carregarHistorico();
  } catch(e) {
    mostrarToast('Erro ao excluir', 'erro');
  }
}

// ── Histórico ─────────────────────────────────────────────────────────────
async function carregarHistorico() {
  try {
    showLoading(true);
    const t = await buscarTransacoes(APP.mes, APP.ano);
    APP.transacoes = t;
    renderHistorico(t);
  } finally {
    showLoading(false);
  }
}

// ── Configurações ─────────────────────────────────────────────────────────
async function carregarConfig() {
  const [cats, cartoes, configs] = await Promise.all([
    buscarCategorias(), buscarCartoes(), buscarTodasConfigs()
  ]);
  APP.categorias = cats;
  APP.cartoes    = cartoes;
  APP.configs    = configs;
  renderConfig();
}

async function salvarConfigGeral(form) {
  try {
    await Promise.all([
      salvarConfig('orcamento_mensal',     form.orcamento),
      salvarConfig('alerta_orcamento_pct', form.alerta_orcamento),
      salvarConfig('alerta_cartao_pct',    form.alerta_cartao),
    ]);
    APP.configs.orcamento_mensal     = form.orcamento;
    APP.configs.alerta_orcamento_pct = form.alerta_orcamento;
    APP.configs.alerta_cartao_pct    = form.alerta_cartao;
    mostrarToast('Configurações salvas ✓');
  } catch(e) {
    mostrarToast('Erro ao salvar', 'erro');
  }
}

async function salvarLimiteCategoria(id, limite) {
  await atualizarLimiteCategoria(id, limite || null);
  APP.categorias = await buscarCategorias();
  mostrarToast('Limite salvo ✓');
}

async function adicionarCategoria(nome, icone, cor) {
  if (!nome) return;
  await inserirCategoria({ nome, icone: icone || '📦', cor: cor || '#888888' });
  APP.categorias = await buscarCategorias();
  renderConfig();
  mostrarToast('Categoria criada ✓');
}

async function removerCategoria(id) {
  if (!confirm('Remover esta categoria?')) return;
  await deletarCategoria(id);
  APP.categorias = await buscarCategorias();
  renderConfig();
  mostrarToast('Categoria removida ✓');
}

// ── Exportação XLSX ───────────────────────────────────────────────────────
async function exportarXLSX() {
  try {
    showLoading(true);
    const t = await buscarTransacoes(APP.mes, APP.ano);
    const rows = [['Data','Descrição','Categoria','Valor','Tipo','Meio']];
    t.forEach(tx => rows.push([
      tx.data, tx.descricao || '', tx.categorias?.nome || '',
      Number(tx.valor), tx.tipo === 'entrada' ? 'Entrada' : 'Saída', tx.meio,
    ]));
    const ws  = XLSX.utils.aoa_to_sheet(rows);
    const wb  = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, nomeMes(APP.mes) + ' ' + APP.ano);
    XLSX.writeFile(wb, `finapp_${APP.ano}_${String(APP.mes).padStart(2,'0')}.xlsx`);
    mostrarToast('Arquivo exportado ✓');
  } finally {
    showLoading(false);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────
function mudarMes(delta) {
  APP.mes += delta;
  if (APP.mes > 12) { APP.mes = 1;  APP.ano++; }
  if (APP.mes < 1)  { APP.mes = 12; APP.ano--; }
  if (APP.tela === 'dashboard') carregarDashboard();
  if (APP.tela === 'historico') carregarHistorico();
}

function nomeMes(m) {
  return ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][m-1];
}

function fmtBRL(v) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function mostrarToast(msg, tipo = 'ok') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className   = 'toast ' + tipo + ' visivel';
  setTimeout(() => el.classList.remove('visivel'), 2800);
}

function showLoading(on) {
  document.getElementById('loading').style.display = on ? 'flex' : 'none';
}

document.addEventListener('DOMContentLoaded', init);
