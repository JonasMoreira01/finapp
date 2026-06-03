// ── Dashboard ─────────────────────────────────────────────────────────────
function renderDashboard(res) {
  const orcamento  = parseFloat(APP.configs.orcamento_mensal     || 5000);
  const alertOrcPct = parseFloat(APP.configs.alerta_orcamento_pct || 80) / 100;
  const alertCardPct = parseFloat(APP.configs.alerta_cartao_pct  || 75) / 100;

  const pctOrc  = orcamento > 0 ? Math.min(res.saidas / orcamento, 1) : 0;
  const saldo   = res.entradas - res.saidas;

  // ── Alertas ───────────────────────────────────────────────────────────
  const alertas = [];
  if (pctOrc >= alertOrcPct) {
    const emoji = pctOrc >= 1 ? '🔴' : '🟡';
    alertas.push(`${emoji} Gastos mensais em ${Math.round(pctOrc*100)}% do orçamento`);
  }
  APP.cartoes.forEach(c => {
    if (!c.limite) return;
    const pctCard = res.credito / c.limite;
    if (pctCard >= alertCardPct) {
      const emoji = pctCard >= 1 ? '🔴' : '🟠';
      alertas.push(`${emoji} Fatura de "${c.nome}" em ${Math.round(pctCard*100)}% do limite`);
    }
  });
  res.categorias.forEach(cat => {
    if (!cat.limite_mes) return;
    const gasto = res.porCategoria[cat.id] || 0;
    const pct   = gasto / cat.limite_mes;
    if (pct >= 0.9) {
      const emoji = pct >= 1 ? '🔴' : '🟡';
      alertas.push(`${emoji} ${cat.icone} ${cat.nome}: ${fmtBRL(gasto)} de ${fmtBRL(cat.limite_mes)}`);
    }
  });

  // ── Últimas transações ────────────────────────────────────────────────
  const ultimas = res.transacoes.slice(0, 5);

  // ── Gastos por categoria (top 5) ──────────────────────────────────────
  const topCats = res.categorias
    .map(c => ({ ...c, gasto: res.porCategoria[c.id] || 0 }))
    .filter(c => c.gasto > 0)
    .sort((a,b) => b.gasto - a.gasto)
    .slice(0, 5);

  const barColor = pctOrc >= 1 ? '#E24B4A' : pctOrc >= alertOrcPct ? '#EF9F27' : '#1D9E75';

  document.getElementById('tela-dashboard').innerHTML = `
    <div class="dash-header">
      <div class="mes-nav">
        <button class="mes-btn" onclick="mudarMes(-1)">‹</button>
        <span class="mes-label">${nomeMes(APP.mes)} ${APP.ano}</span>
        <button class="mes-btn" onclick="mudarMes(1)">›</button>
      </div>
    </div>

    <div class="cards-topo">
      <div class="card-metrica verde">
        <span class="metrica-label">Entradas</span>
        <span class="metrica-val">${fmtBRL(res.entradas)}</span>
      </div>
      <div class="card-metrica vermelho">
        <span class="metrica-label">Saídas</span>
        <span class="metrica-val">${fmtBRL(res.saidas)}</span>
      </div>
      <div class="card-metrica ${saldo >= 0 ? 'azul' : 'vermelho'}">
        <span class="metrica-label">Saldo</span>
        <span class="metrica-val">${fmtBRL(saldo)}</span>
      </div>
      <div class="card-metrica roxo">
        <span class="metrica-label">Crédito</span>
        <span class="metrica-val">${fmtBRL(res.credito)}</span>
      </div>
    </div>

    <div class="secao-card">
      <div class="secao-titulo-row">
        <span>Orçamento mensal</span>
        <span class="secao-subtitulo">${fmtBRL(res.saidas)} de ${fmtBRL(orcamento)}</span>
      </div>
      <div class="barra-bg">
        <div class="barra-fill" style="width:${Math.round(pctOrc*100)}%;background:${barColor}"></div>
      </div>
      <div class="barra-pct">${Math.round(pctOrc*100)}%</div>
    </div>

    ${alertas.length ? `
    <div class="secao-card alertas">
      <div class="secao-titulo">⚠️ Alertas</div>
      ${alertas.map(a => `<div class="alerta-item">${a}</div>`).join('')}
    </div>` : ''}

    ${topCats.length ? `
    <div class="secao-card">
      <div class="secao-titulo">Gastos por categoria</div>
      ${topCats.map(c => {
        const pct = res.saidas > 0 ? Math.round((c.gasto / res.saidas) * 100) : 0;
        const pctLim = c.limite_mes ? Math.min(c.gasto / c.limite_mes, 1) : null;
        return `
          <div class="cat-row" onclick="navegar('historico')">
            <span class="cat-icone">${c.icone}</span>
            <div class="cat-info">
              <div class="cat-nome-row">
                <span class="cat-nome">${c.nome}</span>
                <span class="cat-valor">${fmtBRL(c.gasto)}</span>
              </div>
              <div class="barra-bg" style="margin-top:4px">
                <div class="barra-fill" style="width:${pct}%;background:${c.cor || '#888'}"></div>
              </div>
              ${pctLim !== null ? `<div class="cat-limite-txt">Limite: ${Math.round(pctLim*100)}%</div>` : ''}
            </div>
          </div>`;
      }).join('')}
    </div>` : ''}

    ${ultimas.length ? `
    <div class="secao-card">
      <div class="secao-titulo-row">
        <span>Últimos lançamentos</span>
        <button class="link-btn" onclick="navegar('historico')">Ver todos</button>
      </div>
      ${ultimas.map(t => itemTransacao(t)).join('')}
    </div>` : `
    <div class="secao-card empty-state">
      <span style="font-size:2.5rem">💸</span>
      <p>Nenhum lançamento neste mês</p>
      <p style="font-size:0.85rem;opacity:.6">Toque no + para adicionar</p>
    </div>`}
  `;
}

// ── Histórico ─────────────────────────────────────────────────────────────
function renderHistorico(transacoes) {
  const entradas = transacoes.filter(t => t.tipo==='entrada').reduce((s,t)=>s+Number(t.valor),0);
  const saidas   = transacoes.filter(t => t.tipo==='saida').reduce((s,t)=>s+Number(t.valor),0);

  document.getElementById('tela-historico').innerHTML = `
    <div class="dash-header">
      <div class="mes-nav">
        <button class="mes-btn" onclick="mudarMes(-1)">‹</button>
        <span class="mes-label">${nomeMes(APP.mes)} ${APP.ano}</span>
        <button class="mes-btn" onclick="mudarMes(1)">›</button>
      </div>
    </div>
    <div class="hist-resumo">
      <span class="hist-entrada">↑ ${fmtBRL(entradas)}</span>
      <span class="hist-saida">↓ ${fmtBRL(saidas)}</span>
      <button class="export-btn" onclick="exportarXLSX()" title="Exportar Excel">⬇ .xlsx</button>
    </div>
    <div class="filtro-cats">
      <button class="filtro-btn active" onclick="filtrarCat(null, this)">Tudo</button>
      ${APP.categorias.map(c => `
        <button class="filtro-btn" onclick="filtrarCat('${c.id}', this)">${c.icone} ${c.nome}</button>
      `).join('')}
    </div>
    <div id="lista-transacoes">
      ${transacoes.length
        ? transacoes.map(t => itemTransacao(t, true)).join('')
        : '<div class="empty-state"><span style="font-size:2rem">📭</span><p>Nenhum lançamento</p></div>'
      }
    </div>
  `;
}

function filtrarCat(catId, btn) {
  document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const lista = catId
    ? APP.transacoes.filter(t => t.categoria_id === catId)
    : APP.transacoes;
  document.getElementById('lista-transacoes').innerHTML =
    lista.length
      ? lista.map(t => itemTransacao(t, true)).join('')
      : '<div class="empty-state"><p>Nenhum lançamento nesta categoria</p></div>';
}

function itemTransacao(t, editavel = false) {
  const cat   = t.categorias;
  const sinal = t.tipo === 'entrada' ? '+' : '−';
  const cor   = t.tipo === 'entrada' ? '#1D9E75' : '#E24B4A';
  const meioIcon = { dinheiro:'💵', debito:'💳', credito:'🟣', pix:'⚡' }[t.meio] || '';
  const dataFmt = new Date(t.data + 'T12:00:00').toLocaleDateString('pt-BR', {day:'2-digit',month:'short'});
  return `
    <div class="transacao-item" ${editavel ? `onclick="abrirLancamento('${t.id}')"` : ''}>
      <div class="tx-icone" style="background:${cat?.cor || '#888'}22;color:${cat?.cor || '#888'}">
        ${cat?.icone || '📦'}
      </div>
      <div class="tx-info">
        <div class="tx-desc">${t.descricao || cat?.nome || '—'}</div>
        <div class="tx-meta">${dataFmt} · ${meioIcon} ${t.meio}${cat ? ' · ' + cat.nome : ''}</div>
      </div>
      <div class="tx-valor" style="color:${cor}">${sinal} ${fmtBRL(t.valor)}</div>
    </div>`;
}

// ── Modal de lançamento ───────────────────────────────────────────────────
function renderModalLancamento(dados = null) {
  const hoje  = new Date().toISOString().split('T')[0];
  const val   = dados ? Number(dados.valor).toFixed(2).replace('.',',') : '';
  const tipo  = dados?.tipo  || 'saida';
  const meio  = dados?.meio  || 'pix';

  document.getElementById('modal-lancamento').innerHTML = `
    <div class="modal-inner">
      <div class="modal-header">
        <span class="modal-titulo">${dados ? 'Editar lançamento' : 'Novo lançamento'}</span>
        <button class="modal-close" onclick="fecharLancamento()">✕</button>
      </div>

      <div class="tipo-toggle">
        <button class="tipo-btn ${tipo==='saida'?'active-saida':''}"  id="btn-saida"   onclick="setTipo('saida')">Saída</button>
        <button class="tipo-btn ${tipo==='entrada'?'active-entrada':''}" id="btn-entrada" onclick="setTipo('entrada')">Entrada</button>
      </div>

      <div class="valor-grande-wrap">
        <span class="cifrao">R$</span>
        <input id="inp-valor" type="text" inputmode="decimal" class="valor-grande"
               placeholder="0,00" value="${val}"
               oninput="formatarValor(this)" />
      </div>

      <div class="form-campo">
        <label>Descrição <span class="opcional">(opcional)</span></label>
        <input id="inp-desc" type="text" placeholder="Ex: Almoço, Gasolina..." value="${dados?.descricao || ''}" />
      </div>

      <div class="form-campo">
        <label>Data</label>
        <input id="inp-data" type="date" value="${dados?.data || hoje}" />
      </div>

      <div class="form-campo">
        <label>Categoria</label>
        <select id="inp-cat">
          <option value="">— sem categoria —</option>
          ${APP.categorias.map(c =>
            `<option value="${c.id}" ${dados?.categoria_id===c.id?'selected':''}>${c.icone} ${c.nome}</option>`
          ).join('')}
        </select>
      </div>

      <div class="form-campo">
        <label>Meio de pagamento</label>
        <div class="meio-btns">
          ${[['pix','⚡ Pix'],['debito','💳 Débito'],['dinheiro','💵 Dinheiro'],['credito','🟣 Crédito']].map(([v,l]) =>
            `<button class="meio-btn ${meio===v?'active':''}" onclick="setMeio('${v}', this)">${l}</button>`
          ).join('')}
        </div>
      </div>

      <div id="cartao-wrap" class="form-campo" style="display:${meio==='credito'?'block':'none'}">
        <label>Cartão</label>
        <select id="inp-cartao">
          ${APP.cartoes.map(c =>
            `<option value="${c.id}" ${dados?.cartao_id===c.id?'selected':''}>${c.nome}</option>`
          ).join('')}
        </select>
      </div>

      <div class="modal-actions">
        ${dados ? `<button class="btn-excluir" onclick="excluirTransacao('${dados.id}')">🗑 Excluir</button>` : ''}
        <button class="btn-salvar" onclick="confirmarLancamento()">
          ${dados ? 'Salvar alterações' : '✓ Lançar'}
        </button>
      </div>
    </div>
  `;
  document.getElementById('inp-valor').focus();
}

let _tipoAtual = 'saida';
let _meioAtual = 'pix';

function setTipo(t) {
  _tipoAtual = t;
  document.getElementById('btn-saida').className   = 'tipo-btn ' + (t==='saida'   ? 'active-saida' : '');
  document.getElementById('btn-entrada').className = 'tipo-btn ' + (t==='entrada' ? 'active-entrada' : '');
}

function setMeio(m, btn) {
  _meioAtual = m;
  document.querySelectorAll('.meio-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('cartao-wrap').style.display = m === 'credito' ? 'block' : 'none';
}

function formatarValor(inp) {
  let v = inp.value.replace(/[^\d,]/g,'');
  inp.value = v;
}

function confirmarLancamento() {
  const form = {
    valor:       document.getElementById('inp-valor').value,
    descricao:   document.getElementById('inp-desc').value.trim(),
    data:        document.getElementById('inp-data').value,
    categoria_id: document.getElementById('inp-cat').value || null,
    tipo:        _tipoAtual,
    meio:        _meioAtual,
    cartao_id:   document.getElementById('inp-cartao')?.value || null,
  };
  salvarLancamento(form);
}

// ── Configurações ─────────────────────────────────────────────────────────
function renderConfig() {
  const cfg = APP.configs;
  document.getElementById('tela-config').innerHTML = renderUserHeader() + `
    <div class="config-secao">
      <div class="config-titulo">Orçamento e alertas</div>
      <div class="form-campo">
        <label>Orçamento mensal (R$)</label>
        <input id="cfg-orcamento" type="number" value="${cfg.orcamento_mensal || 5000}" />
      </div>
      <div class="form-campo">
        <label>Alertar quando gastos atingirem (%)</label>
        <input id="cfg-alert-orc" type="number" min="1" max="100" value="${cfg.alerta_orcamento_pct || 80}" />
      </div>
      <div class="form-campo">
        <label>Alertar fatura do cartão quando atingir (%)</label>
        <input id="cfg-alert-card" type="number" min="1" max="100" value="${cfg.alerta_cartao_pct || 75}" />
      </div>
      <button class="btn-salvar" onclick="salvarConfigGeral({
        orcamento: document.getElementById('cfg-orcamento').value,
        alerta_orcamento: document.getElementById('cfg-alert-orc').value,
        alerta_cartao: document.getElementById('cfg-alert-card').value
      })">Salvar configurações</button>
    </div>

    <div class="config-secao">
      <div class="config-titulo">Cartões de crédito</div>
      ${APP.cartoes.map(c => `
        <div class="config-item">
          <div class="config-item-header">
            <span>🟣 ${c.nome}</span>
          </div>
          <div class="form-campo-row">
            <div class="form-campo">
              <label>Limite (R$)</label>
              <input type="number" value="${c.limite || ''}" id="cartao-lim-${c.id}" />
            </div>
            <div class="form-campo">
              <label>Dia fechamento</label>
              <input type="number" min="1" max="31" value="${c.dia_fechamento || ''}" id="cartao-fech-${c.id}" />
            </div>
            <div class="form-campo">
              <label>Dia vencimento</label>
              <input type="number" min="1" max="31" value="${c.dia_vencimento || ''}" id="cartao-venc-${c.id}" />
            </div>
          </div>
          <button class="btn-salvar-sm" onclick="salvarCartao('${c.id}')">Salvar</button>
        </div>
      `).join('')}
    </div>

    <div class="config-secao">
      <div class="config-titulo">Categorias</div>
      ${APP.categorias.map(c => `
        <div class="config-cat-item">
          <span class="config-cat-icone">${c.icone}</span>
          <span class="config-cat-nome">${c.nome}</span>
          <div class="config-cat-limite">
            <label>Limite R$</label>
            <input type="number" placeholder="sem limite" value="${c.limite_mes || ''}"
              id="lim-${c.id}"
              onchange="salvarLimiteCategoria('${c.id}', this.value)" />
          </div>
          ${!c.padrao ? `<button class="btn-del-cat" onclick="removerCategoria('${c.id}')">✕</button>` : ''}
        </div>
      `).join('')}
      <div class="nova-cat-form">
        <input id="nova-cat-nome"  type="text"  placeholder="Nome da categoria" />
        <input id="nova-cat-icone" type="text"  placeholder="Emoji" maxlength="2" style="width:60px" />
        <input id="nova-cat-cor"   type="color" value="#D4537E" style="width:44px;height:36px;padding:2px" />
        <button class="btn-salvar-sm" onclick="adicionarCategoria(
          document.getElementById('nova-cat-nome').value,
          document.getElementById('nova-cat-icone').value,
          document.getElementById('nova-cat-cor').value
        )">+ Adicionar</button>
      </div>
    </div>
  `;
}

async function salvarCartao(id) {
  await atualizarCartao(id, {
    limite:          parseFloat(document.getElementById(`cartao-lim-${id}`).value)  || null,
    dia_fechamento:  parseInt(document.getElementById(`cartao-fech-${id}`).value)   || null,
    dia_vencimento:  parseInt(document.getElementById(`cartao-venc-${id}`).value)   || null,
  });
  mostrarToast('Cartão salvo ✓');
}

// ── Header com info do usuário (inserido na config) ───────────────────────
function renderUserHeader() {
  const email = APP.usuario?.email || '';
  return `
    <div class="config-secao user-header">
      <div class="user-info">
        <span class="user-avatar">${email.charAt(0).toUpperCase()}</span>
        <div>
          <div class="user-email">${email}</div>
          <div class="user-label">conta ativa</div>
        </div>
      </div>
      <button class="btn-logout" onclick="fazerLogout()">Sair</button>
    </div>
  `;
}
